// server.js
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { MongoClient, ObjectId } = require('mongodb');
const { GoogleGenerativeAI } = require('@google/generative-ai');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection
let db = null;
let mongoClient = null;

// Initialize Gemini AI
if (!process.env.GEMINI_API_KEY) {
  console.error('⚠️  WARNING: GEMINI_API_KEY is not set in .env file');
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');


let databaseSchema = {
  collections: {},
  totalDocuments: 0,
  lastAnalyzed: null
};

async function connectToMongoDB() {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
    const dbName = process.env.DATABASE_NAME || 'ecom';
    
    mongoClient = new MongoClient(mongoUri);
    await mongoClient.connect();
    db = mongoClient.db(dbName);
    
    console.log('✅ Connected to MongoDB');
    await analyzeDatabase();
    
  } catch (error) {
    console.error('❌ Failed to connect to MongoDB:', error);
  }
}

async function analyzeDatabase() {
  try {
    console.log('🔍 Analyzing database schema...');
    
    const collections = await db.listCollections().toArray();
    const schema = { collections: {}, totalDocuments: 0 };
    
    for (const collection of collections) {
      const collName = collection.name;
      const coll = db.collection(collName);
      
      const count = await coll.countDocuments();
      schema.totalDocuments += count;
      
      const sampleDocs = await coll.find({}).limit(3).toArray();
      
      const fields = new Set();
      const fieldTypes = {};
      const sampleValues = {};
      
      sampleDocs.forEach(doc => {
        Object.keys(doc).forEach(key => {
          fields.add(key);
          if (!fieldTypes[key]) {
            const value = doc[key];
            fieldTypes[key] = Array.isArray(value) ? 'array' : 
                             value instanceof Date ? 'date' :
                             typeof value === 'object' ? 'object' :
                             typeof value;
            sampleValues[key] = value;
          }
        });
      });
      
      const indexes = await coll.indexes();
      
      schema.collections[collName] = {
        documentCount: count,
        fields: Array.from(fields),
        fieldTypes,
        sampleValues,
        indexes: indexes.map(idx => idx.key),
        sampleDocuments: sampleDocs.slice(0, 2)
      };
    }
    
    databaseSchema = {
      ...schema,
      lastAnalyzed: new Date().toISOString()
    };
    
    console.log(`✅ Database analysis complete. Found ${collections.length} collections with ${schema.totalDocuments} total documents.`);
    
  } catch (error) {
    console.error('❌ Error analyzing database:', error);
  }
}

// ========================================
// AI PROMPT GENERATION
// ========================================

function createQueryPrompt(userQuestion, dbContext) {
  return `You are a MongoDB query expert. Analyze the user's question and generate the appropriate MongoDB query.

DATABASE SCHEMA:
${JSON.stringify(dbContext, null, 2)}

USER QUESTION: "${userQuestion}"

Based on the schema above, generate a MongoDB query to answer the question. You MUST respond with ONLY a JSON object in this EXACT format:

{
  "understanding": "Brief explanation of what user is asking",
  "collection": "exact collection name from schema",
  "operation": "find|aggregate|countDocuments|distinct",
  "query": {
    // For find: put filter here
    // For aggregate: put pipeline array here
    // For countDocuments: put filter here
    // For distinct: put field name as string here
  },
  "options": {
    // Optional: limit, sort, projection for find operation
  },
  "explanation": "What this query will return",
  "confidence": "high|medium|low"
}

OPERATION TYPES:
1. "find" - For retrieving documents
   Example: {"operation": "find", "query": {"status": "active"}, "options": {"limit": 10, "sort": {"createdAt": -1}}}

2. "aggregate" - For grouping, calculations, complex queries
   Example: {"operation": "aggregate", "query": [{"$group": {"_id": "$category", "count": {"$sum": 1}}}]}

3. "countDocuments" - For counting
   Example: {"operation": "countDocuments", "query": {"status": "active"}}

4. "distinct" - For unique values
   Example: {"operation": "distinct", "query": "category"}

IMPORTANT RULES:
- Use EXACT collection names from the schema
- Use EXACT field names from the schema
- For _id fields, use string format (will be converted automatically)
- For date comparisons, use ISO string format
- Always set confidence: "high" if you're sure, "medium" if unsure, "low" if cannot answer
- Return ONLY valid JSON, no markdown, no backticks, no explanations outside JSON

EXAMPLES:

Question: "How many users do we have?"
Response: {"understanding": "Count total users", "collection": "users", "operation": "countDocuments", "query": {}, "explanation": "Total count of all users", "confidence": "high"}

Question: "Show me the latest 5 orders"
Response: {"understanding": "Get recent orders", "collection": "orders", "operation": "find", "query": {}, "options": {"limit": 5, "sort": {"createdAt": -1}}, "explanation": "5 most recent orders sorted by creation date", "confidence": "high"}

Question: "Group products by category and count them"
Response: {"understanding": "Count products per category", "collection": "products", "operation": "aggregate", "query": [{"$group": {"_id": "$category", "count": {"$sum": 1}}}, {"$sort": {"count": -1}}], "explanation": "Number of products in each category", "confidence": "high"}

Question: "Find users from New York"
Response: {"understanding": "Users with city = New York", "collection": "users", "operation": "find", "query": {"city": "New York"}, "explanation": "All users whose city is New York", "confidence": "high"}

Question: "What are the unique product categories?"
Response: {"understanding": "Get distinct categories", "collection": "products", "operation": "distinct", "query": "category", "explanation": "List of unique category values", "confidence": "high"}

Now generate the query for the user's question.`;
}


async function executeMongoQuery(queryResponse) {
  try {
    const { collection: collectionName, operation, query, options = {} } = queryResponse;
    
    console.log(`🔧 Executing ${operation} on collection: ${collectionName}`);
    console.log(`📦 Query:`, JSON.stringify(query, null, 2));
    if (Object.keys(options).length > 0) {
      console.log(`⚙️  Options:`, JSON.stringify(options, null, 2));
    }
    
    // Validate collection exists
    if (!databaseSchema.collections[collectionName]) {
      throw new Error(`Collection '${collectionName}' not found in database`);
    }
    
    const collection = db.collection(collectionName);
    let result;
    let count;
    
    // Convert string _id to ObjectId in filter if present
    const processFilter = (filter) => {
      if (filter && filter._id && typeof filter._id === 'string') {
        try {
          filter._id = new ObjectId(filter._id);
        } catch (e) {
          // Keep as string if invalid ObjectId
        }
      }
      return filter;
    };
    
    switch (operation) {
      case 'find':
        const filter = processFilter(query || {});
        const { limit = 100, sort = {}, projection = {} } = options;
        
        result = await collection
          .find(filter, { projection })
          .sort(sort)
          .limit(limit)
          .toArray();
        
        count = result.length;
        break;
        
      case 'countDocuments':
        const countFilter = processFilter(query || {});
        result = await collection.countDocuments(countFilter);
        count = result;
        break;
        
      case 'aggregate':
        if (!Array.isArray(query)) {
          throw new Error('Aggregation pipeline must be an array');
        }
        result = await collection.aggregate(query).toArray();
        count = result.length;
        break;
        
      case 'distinct':
        if (typeof query !== 'string') {
          throw new Error('Distinct field must be a string');
        }
        const distinctFilter = options.filter ? processFilter(options.filter) : {};
        result = await collection.distinct(query, distinctFilter);
        count = result.length;
        break;
        
      default:
        throw new Error(`Unsupported operation: ${operation}`);
    }
    
    console.log(`✅ Query executed successfully. Results: ${count}`);
    
    return {
      success: true,
      operation,
      collection: collectionName,
      count,
      data: result
    };
    
  } catch (error) {
    console.error(`❌ Query execution error:`, error);
    return {
      success: false,
      error: error.message,
      operation: queryResponse.operation,
      collection: queryResponse.collection
    };
  }
}

// ========================================
// API ROUTES
// ========================================

app.get('/', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'MongoDB AI Query Assistant - Dynamic Query Execution',
    version: '2.0',
    endpoints: {
      health: '/api/health',
      chat: '/api/chat',
      schema: '/api/schema',
      collections: '/api/collections',
      refresh: '/api/refresh-schema'
    }
  });
});

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    mongoConnected: !!db,
    geminiConfigured: !!process.env.GEMINI_API_KEY,
    databaseAnalyzed: !!databaseSchema.lastAnalyzed,
    collectionsFound: Object.keys(databaseSchema.collections).length
  });
});

app.get('/api/schema', (req, res) => {
  res.json({
    success: true,
    schema: databaseSchema,
    summary: {
      totalCollections: Object.keys(databaseSchema.collections).length,
      totalDocuments: databaseSchema.totalDocuments,
      lastAnalyzed: databaseSchema.lastAnalyzed
    }
  });
});

app.get('/api/collections', (req, res) => {
  const collections = Object.entries(databaseSchema.collections).map(([name, info]) => ({
    name,
    documentCount: info.documentCount,
    fields: info.fields,
    fieldTypes: info.fieldTypes
  }));
  
  res.json({
    success: true,
    collections
  });
});

app.post('/api/refresh-schema', async (req, res) => {
  try {
    await analyzeDatabase();
    res.json({
      success: true,
      message: 'Database schema refreshed successfully',
      schema: databaseSchema
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to refresh schema',
      message: error.message
    });
  }
});

// Main chat endpoint
app.post('/api/chat', async (req, res) => {
  console.log('\n💬 ========== NEW CHAT REQUEST ==========');
  console.log('📝 User Question:', req.body.message);
  
  try {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        error: 'Message is required'
      });
    }

    if (!db) {
      return res.status(500).json({
        success: false,
        error: 'Database not connected',
        message: 'MongoDB connection not established'
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        success: false,
        error: 'Gemini API key not configured',
        message: 'Please add GEMINI_API_KEY to .env file'
      });
    }

    // Generate database context
    const dbContext = {
      collections: Object.entries(databaseSchema.collections).map(([name, info]) => ({
        name,
        documentCount: info.documentCount,
        fields: info.fields,
        fieldTypes: info.fieldTypes,
        sampleDocument: info.sampleDocuments[0] || {}
      }))
    };
    
    // Create prompt for Gemini
    const prompt = createQueryPrompt(message, dbContext);
    console.log('🤖 Calling Gemini AI to generate query...');

    // Call Gemini AI
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-exp',
      generationConfig: {
        temperature: 0.1, // Lower temperature for more consistent JSON
      }
    });
    
    const result = await model.generateContent(prompt);
    const response = await result.response;
    let aiResponse = response.text();

    // Clean up response - remove markdown code blocks if present
    aiResponse = aiResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    
    console.log('📄 AI Raw Response:', aiResponse);

   
    let queryResponse;
    try {

      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        queryResponse = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No valid JSON found in AI response');
      }
    } catch (parseError) {
      console.error('❌ Error parsing AI response:', parseError);
      console.error('Raw response was:', aiResponse);
      
      return res.json({
        success: false,
        error: 'Failed to parse AI response',
        message: 'Could not understand the query. Please try rephrasing your question.',
        rawResponse: aiResponse
      });
    }

    console.log('🎯 Parsed Query:', JSON.stringify(queryResponse, null, 2));

    // Validate required fields
    if (!queryResponse.collection || !queryResponse.operation) {
      return res.json({
        success: false,
        error: 'Invalid query response',
        message: 'AI did not generate a valid query. Please try rephrasing.',
        queryResponse
      });
    }

    // Execute the query if confidence is sufficient
    let queryResult = null;
    if (queryResponse.confidence === 'low') {
      console.log('⚠️  Low confidence, not executing query');
    } else {
      queryResult = await executeMongoQuery(queryResponse);
    }

    console.log('✅ Request completed successfully\n');

    // Send response
    res.json({
      success: true,
      understanding: queryResponse.understanding,
      explanation: queryResponse.explanation,
      confidence: queryResponse.confidence,
      query: {
        collection: queryResponse.collection,
        operation: queryResponse.operation,
        filter: queryResponse.query,
        options: queryResponse.options
      },
      result: queryResult
    });

  } catch (error) {
    console.error('❌ Error processing chat message:', error);
    
    res.status(500).json({
      success: false,
      error: 'Failed to process message',
      message: error.message || 'An unexpected error occurred'
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    error: 'Something went wrong!',
    message: err.message
  });
});

// ========================================
// SERVER STARTUP
// ========================================

async function startServer() {
  await connectToMongoDB();
  
  app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║     🤖 MongoDB AI Query Assistant - Dynamic Query Execution                 ║
║                                                                              ║
║     Server:     http://localhost:${PORT}                                    ║
║     Health:     http://localhost:${PORT}/api/health                         ║
║     Schema:     http://localhost:${PORT}/api/schema                         ║
║                                                                              ║
║     Gemini AI:  ${process.env.GEMINI_API_KEY ? '✅ Configured' : '❌ Not Configured'}                       ║
║     MongoDB:    ${db ? '✅ Connected' : '❌ Not Connected'}                 ║
║     Collections: ${Object.keys(databaseSchema.collections).length} found    ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
    `);
    
    console.log('📚 Available Collections:');
    Object.entries(databaseSchema.collections).forEach(([name, info]) => {
      console.log(`   • ${name} (${info.documentCount} documents)`);
      console.log(`     Fields: ${info.fields.slice(0, 5).join(', ')}${info.fields.length > 5 ? '...' : ''}`);
    });
    
    console.log('\n💡 Try asking questions like:');
    console.log('   • "How many users do we have?"');
    console.log('   • "Show me the latest 10 orders"');
    console.log('   • "Group products by category"');
    console.log('   • "Find users from New York"');
    console.log('   • "What are the unique product categories?"');
    console.log('   • "Calculate average order value"');
    console.log('');
  });
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM signal received: closing connections');
  if (mongoClient) {
    await mongoClient.close();
  }
  process.exit(0);
});

startServer();

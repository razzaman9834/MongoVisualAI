# 🤖 MongoDB AI Query Assistant

A powerful AI-powered chat interface that lets you query your MongoDB database using natural language. Simply ask questions in plain English, and the assistant will automatically generate and execute the appropriate MongoDB queries, presenting results with interactive visualizations.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D14.0.0-brightgreen.svg)
![MongoDB](https://img.shields.io/badge/MongoDB-4.4%2B-green.svg)

## ✨ Features

- **Natural Language Queries**: Ask questions in plain English instead of writing MongoDB queries
- **AI-Powered**: Uses Google Gemini AI to understand intent and generate accurate queries
- **Automatic Schema Analysis**: Automatically discovers and analyzes your database structure
- **Multiple Query Types**: Supports `find`, `aggregate`, `countDocuments`, and `distinct` operations
- **Visual Results**: Interactive charts (pie, bar) for aggregate data
- **Real-time Execution**: Executes queries dynamically and displays results instantly
- **Smart Formatting**: Results displayed as tables, charts, or JSON based on data type
- **Query Confidence**: Shows AI confidence level for generated queries
- **Collection Explorer**: View database schema and collection details

## 🛠️ Tech Stack

### Backend
- **Node.js** with Express.js
- **MongoDB** with native driver
- **Google Gemini AI** (gemini-2.0-flash-exp)
- **CORS** enabled for cross-origin requests

### Frontend
- **React** with hooks
- **Recharts** for data visualization
- **Lucide React** for icons
- **Tailwind CSS** for styling

## 📋 Prerequisites

Before you begin, ensure you have the following installed:
- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- Google Gemini API key ([Get one here](https://ai.google.dev/))

## 🚀 Installation

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/mongodb-ai-assistant.git
cd mongodb-ai-assistant
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

### 3. Install Frontend Dependencies

```bash
cd ../frontend
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the backend directory:

```env
# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017
DATABASE_NAME=your_database_name

# Google Gemini AI
GEMINI_API_KEY=your_gemini_api_key_here

# Server Configuration
PORT=5000
```

**Important**: Never commit your `.env` file to version control!

## 🏃 Running the Application

### Start Backend Server

```bash
cd backend
node server.js
```

The server will start on `http://localhost:5000` and automatically:
- Connect to MongoDB
- Analyze your database schema
- Display available collections

### Start Frontend Application

```bash
cd frontend
npm start
```

The React app will start on `http://localhost:3000`

## 💬 Usage Examples

Once running, you can ask questions like:

### Basic Queries
- "How many users do we have?"
- "Show me the latest 10 orders"
- "Find all active customers"

### Aggregations
- "Group products by category and count them"
- "Calculate average order value"
- "Show total sales by month"

### Filters
- "Find users from New York"
- "Show orders with status pending"
- "Get products priced above $100"

### Distinct Values
- "What are the unique product categories?"
- "List all cities in the customers collection"

## 🔌 API Endpoints

### Health Check
```
GET /api/health
```
Returns server status and configuration info

### Get Database Schema
```
GET /api/schema
```
Returns complete database schema with collections and fields

### Get Collections List
```
GET /api/collections
```
Returns list of collections with document counts

### Refresh Schema
```
POST /api/refresh-schema
```
Re-analyzes the database and updates schema cache

### Chat Query
```
POST /api/chat
Body: { "message": "your natural language query" }
```
Processes natural language query and returns results

## 📊 Query Response Format

```json
{
  "success": true,
  "understanding": "What user is asking",
  "explanation": "What the query returns",
  "confidence": "high",
  "query": {
    "collection": "products",
    "operation": "find",
    "filter": { "category": "electronics" },
    "options": { "limit": 10, "sort": { "price": -1 } }
  },
  "result": {
    "success": true,
    "operation": "find",
    "collection": "products",
    "count": 10,
    "data": [...]
  }
}
```

## 🎨 Features Showcase

### Automatic Schema Detection
The system automatically analyzes your database on startup:
- Discovers all collections
- Identifies field names and types
- Samples documents for context
- Tracks indexes

### Smart Query Generation
AI understands context and generates appropriate queries:
- **Simple counts**: Uses `countDocuments`
- **Data retrieval**: Uses `find` with sorting and limiting
- **Aggregations**: Uses `aggregate` pipeline for grouping
- **Unique values**: Uses `distinct` for unique field values

### Visual Data Presentation
- **Tables**: For document results
- **Pie Charts**: For distribution/grouping data
- **Bar Charts**: For numeric comparisons
- **Badges**: For distinct values
- **JSON View**: For complex nested data

## 🔒 Security Considerations

- Never expose your `.env` file
- Use environment variables for sensitive data
- Implement authentication for production use
- Validate and sanitize all user inputs
- Use MongoDB connection string with authentication
- Consider rate limiting for API endpoints

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🐛 Known Issues

- Large result sets (1000+ documents) may slow down the UI
- Complex nested aggregations might require query refinement
- Chart rendering limited to specific data formats

## 🗺️ Roadmap

- [ ] Add support for more MongoDB operations (update, delete)
- [ ] Implement query history and favorites
- [ ] Add export functionality (CSV, JSON)
- [ ] Multi-database support
- [ ] User authentication and authorization
- [ ] Query performance metrics
- [ ] Custom visualization options

## 📧 Support

If you encounter any issues or have questions:
- Open an issue on GitHub
- Check existing issues for solutions
- Review the documentation

## 🙏 Acknowledgments

- Google Gemini AI for natural language processing
- MongoDB for the powerful database
- Recharts for beautiful visualizations
- The open-source community

---

**Built with ❤️ using Node.js, React, MongoDB, and Google Gemini AI**
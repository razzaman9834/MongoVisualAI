import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, Database, Search, RefreshCw, Table, BarChart3, Send, TrendingUp, PieChart, AlertCircle } from 'lucide-react';
import { BarChart, Bar, PieChart as RePieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const MongoDB_AI_Assistant = () => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [serverStatus, setServerStatus] = useState(null);
  const [databaseSchema, setDatabaseSchema] = useState(null);
  const [showSchema, setShowSchema] = useState(false);
  const messagesEndRef = useRef(null);

  const API_BASE_URL = 'http://localhost:4000/api';
  
  const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#6366f1', '#f43f5e'];

  useEffect(() => {
    checkServerHealth();
    loadDatabaseSchema();
    setMessages([{
      id: 1,
      type: 'assistant',
      content: 'Hello! 👋 I\'m your MongoDB AI Assistant. Ask me anything about your database using natural language!',
      timestamp: new Date()
    }]);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const checkServerHealth = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      const data = await response.json();
      setServerStatus(data);
    } catch (error) {
      console.error('Failed to check server health:', error);
      setServerStatus({ status: 'ERROR', mongoConnected: false, geminiConfigured: false });
    }
  };

  const loadDatabaseSchema = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/schema`);
      const data = await response.json();
      if (data.success) {
        setDatabaseSchema(data.schema);
      }
    } catch (error) {
      console.error('Failed to load database schema:', error);
    }
  };

  const refreshSchema = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`${API_BASE_URL}/refresh-schema`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      if (data.success) {
        setDatabaseSchema(data.schema);
        addMessage('system', '✅ Database schema refreshed successfully!');
      }
    } catch (error) {
      addMessage('system', '❌ Failed to refresh database schema.');
    } finally {
      setIsLoading(false);
    }
  };

  const addMessage = (type, content, extra = {}) => {
    const newMessage = {
      id: Date.now(),
      type,
      content,
      timestamp: new Date(),
      ...extra
    };
    setMessages(prev => [...prev, newMessage]);
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage = inputMessage.trim();
    setInputMessage('');
    addMessage('user', userMessage);
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage })
      });

      const data = await response.json();

      if (data.success) {
        addMessage('assistant', data.understanding, {
          explanation: data.explanation,
          confidence: data.confidence,
          query: data.query,
          result: data.result
        });
      } else {
        addMessage('assistant', `❌ Error: ${data.message || 'Failed to process your request'}`);
      }
    } catch (error) {
      addMessage('assistant', '⚠️ Connection error. Please make sure the server is running on port 5000.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const detectChartType = (data, operation) => {
    if (!Array.isArray(data) || data.length === 0) return null;
    
    // Don't show charts for distinct or simple arrays
    if (operation === 'distinct') return null;
    
    // Don't show charts for arrays of primitives (strings, numbers)
    if (typeof data[0] !== 'object') return null;
    
    // Only show charts for aggregation results with _id and count
    if (data[0]._id !== undefined && data[0].count !== undefined) {
      return 'pie';
    }
    
    // Check if it has meaningful numeric values for visualization
    const numericFields = [];
    if (data[0] && typeof data[0] === 'object') {
      Object.keys(data[0]).forEach(key => {
        if (typeof data[0][key] === 'number' && key !== '_id') {
          numericFields.push(key);
        }
      });
    }
    
    // Only show bar chart if we have at least 2 data points and numeric fields
    if (numericFields.length > 0 && data.length >= 2 && data.length <= 20) {
      return 'bar';
    }
    
    return null;
  };

  const prepareChartData = (data, operation) => {
    if (!Array.isArray(data) || data.length === 0) return null;
    
    // For aggregation results with _id and count
    if (data[0]._id !== undefined && data[0].count !== undefined) {
      return data.map(item => ({
        name: String(item._id || 'Unknown'),
        value: item.count,
        count: item.count
      }));
    }
    
    // For general data with numeric fields
    const numericFields = [];
    if (data.length > 0) {
      Object.keys(data[0]).forEach(key => {
        if (typeof data[0][key] === 'number' && key !== '_id') {
          numericFields.push(key);
        }
      });
    }
    
    if (numericFields.length > 0) {
      return data.slice(0, 10).map((item, idx) => {
        const chartItem = { name: item.name || item.title || `Item ${idx + 1}` };
        numericFields.forEach(field => {
          chartItem[field] = item[field];
        });
        return chartItem;
      });
    }
    
    return null;
  };

  const renderChart = (data, operation) => {
    const chartType = detectChartType(data, operation);
    const chartData = prepareChartData(data, operation);
    
    if (!chartType || !chartData || chartData.length === 0) return null;

    if (chartType === 'pie') {
      return (
        <div className="mt-4 bg-white p-4 rounded-lg border">
          <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <PieChart className="w-4 h-4" />
            Distribution Chart
          </h4>
          <ResponsiveContainer width="100%" height={300}>
            <RePieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={100}
                label={({ name, value }) => `${name}: ${value}`}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </RePieChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (chartType === 'bar') {
      const dataKeys = Object.keys(chartData[0]).filter(key => key !== 'name');
      
      return (
        <div className="mt-4 bg-white p-4 rounded-lg border">
          <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            Bar Chart
          </h4>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              {dataKeys.map((key, index) => (
                <Bar key={key} dataKey={key} fill={COLORS[index % COLORS.length]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    return null;
  };

  const renderQueryResult = (result, query, explanation) => {
    if (!result) return null;

    if (!result.success) {
      return (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <p className="text-red-700 font-semibold">Query Failed</p>
          </div>
          <p className="text-red-600 text-sm">{result.error || 'Unknown error'}</p>
        </div>
      );
    }

    const { data, count, collection, operation } = result;

    return (
      <div className="mt-4 space-y-4">
        {/* Result Summary */}
        <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-green-600" />
              <span className="text-green-800 font-semibold">Query Results</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs bg-green-600 text-white px-3 py-1 rounded-full font-medium">
                {operation}
              </span>
              <span className="text-xs bg-blue-600 text-white px-3 py-1 rounded-full font-medium">
                {collection}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-2 text-green-700">
            <TrendingUp className="w-4 h-4" />
            <span className="font-medium">
              {operation === 'countDocuments' ? `Total Count: ${count}` : `Found ${count} result${count !== 1 ? 's' : ''}`}
            </span>
          </div>
          
          {explanation && (
            <p className="mt-2 text-sm text-green-700 bg-white bg-opacity-50 p-2 rounded">
              💡 {explanation}
            </p>
          )}
        </div>

        {/* Query Details */}
        {query && (
          <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <Search className="w-4 h-4" />
              Generated Query
            </h4>
            <div className="bg-gray-900 text-green-400 p-3 rounded font-mono text-xs overflow-x-auto">
              <div>db.{query.collection}.{query.operation}(</div>
              {query.filter && Object.keys(query.filter).length > 0 && (
                <div className="ml-4">{JSON.stringify(query.filter, null, 2)}</div>
              )}
              {query.options && Object.keys(query.options).length > 0 && (
                <div className="ml-4 text-blue-400">{JSON.stringify(query.options, null, 2)}</div>
              )}
              <div>)</div>
            </div>
          </div>
        )}

        {/* Chart Visualization */}
        {Array.isArray(data) && data.length > 0 && renderChart(data, operation)}

        {/* Data Table/JSON */}
        {data !== null && data !== undefined && (
          <div className="p-4 bg-white border border-gray-200 rounded-lg">
            <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <Table className="w-4 h-4" />
              {operation === 'countDocuments' ? 'Count Result' : 
               operation === 'distinct' ? 'Unique Values' : 'Data'}
            </h4>
            
            {operation === 'countDocuments' ? (
              <div className="text-center py-8">
                <div className="text-6xl font-bold text-blue-600">{data}</div>
                <div className="text-gray-600 mt-2">Total Documents</div>
              </div>
            ) : operation === 'distinct' || (Array.isArray(data) && data.length > 0 && typeof data[0] !== 'object') ? (
              // Display distinct values or primitive arrays as badges
              <div className="flex flex-wrap gap-2">
                {data.map((value, idx) => (
                  <div key={idx} className="px-4 py-2 bg-blue-100 text-blue-700 rounded-lg font-medium border border-blue-200">
                    {String(value)}
                  </div>
                ))}
              </div>
            ) : Array.isArray(data) && data.length > 0 && typeof data[0] === 'object' ? (
              // Display objects as table
              <div className="overflow-auto max-h-96">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      {Object.keys(data[0]).map(key => (
                        <th key={key} className="px-4 py-2 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {data.slice(0, 100).map((row, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        {Object.entries(row).map(([key, value], i) => (
                          <td key={i} className="px-4 py-2 text-sm text-gray-600">
                            {typeof value === 'object' && value !== null ? (
                              <pre className="text-xs bg-gray-50 p-1 rounded max-w-xs overflow-auto">
                                {JSON.stringify(value, null, 2)}
                              </pre>
                            ) : (
                              <span className={key === '_id' ? 'font-mono text-xs' : ''}>
                                {String(value)}
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.length > 100 && (
                  <div className="text-center py-2 text-sm text-gray-500 bg-gray-50 rounded-b">
                    Showing first 100 of {data.length} results
                  </div>
                )}
              </div>
            ) : (
              // Fallback: display as JSON
              <div className="bg-gray-900 text-gray-300 p-4 rounded font-mono text-xs overflow-x-auto max-h-64">
                <pre>{JSON.stringify(data, null, 2)}</pre>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderMessage = (message) => {
    const isUser = message.type === 'user';
    const isSystem = message.type === 'system';

    return (
      <div key={message.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-6`}>
        <div className={`max-w-4xl rounded-2xl p-5 ${
          isUser 
            ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg' 
            : isSystem 
              ? 'bg-yellow-50 border-2 border-yellow-300 text-yellow-900'
              : 'bg-white border border-gray-200 shadow-md'
        }`}>
          {!isUser && !isSystem && (
            <div className="flex items-center gap-2 mb-3 pb-3 border-b border-gray-200">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                <MessageCircle className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold text-gray-800">AI Assistant</span>
              {message.confidence && (
                <span className={`ml-auto text-xs px-2 py-1 rounded-full ${
                  message.confidence === 'high' ? 'bg-green-100 text-green-700' :
                  message.confidence === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-red-100 text-red-700'
                }`}>
                  {message.confidence} confidence
                </span>
              )}
            </div>
          )}
          
          <p className="text-base leading-relaxed">{message.content}</p>
          
          {message.result && renderQueryResult(message.result, message.query, message.explanation)}
          
          <div className={`mt-3 text-xs ${isUser ? 'text-blue-100' : 'text-gray-500'}`}>
            {message.timestamp.toLocaleTimeString()}
          </div>
        </div>
      </div>
    );
  };

  const exampleQueries = [
    "How many customers do we have?",
    "Show me the latest 10 orders",
    "Group products by category and count them",
    "What are the unique cities in customers?",
    "Find all active users",
    "Count orders by status"
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="container mx-auto px-4 py-6 max-w-7xl">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6 border border-gray-100">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                <Database className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  MongoDB AI Assistant
                </h1>
                <p className="text-gray-600">Query your database using natural language</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowSchema(!showSchema)}
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl transition-all hover:shadow-md"
              >
                <Table className="w-4 h-4" />
                {showSchema ? 'Hide' : 'Show'} Schema
              </button>
              
              <button
                onClick={refreshSchema}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl transition-all hover:shadow-md disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>
          
          {/* Status indicators */}
          <div className="mt-5 flex flex-wrap gap-3">
            <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium shadow-sm ${
              serverStatus?.mongoConnected 
                ? 'bg-green-100 text-green-700 border border-green-200' 
                : 'bg-red-100 text-red-700 border border-red-200'
            }`}>
              <Database className="w-4 h-4" />
              MongoDB {serverStatus?.mongoConnected ? '✓' : '✗'}
            </div>
            
            <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium shadow-sm ${
              serverStatus?.geminiConfigured 
                ? 'bg-green-100 text-green-700 border border-green-200' 
                : 'bg-red-100 text-red-700 border border-red-200'
            }`}>
              <MessageCircle className="w-4 h-4" />
              Gemini AI {serverStatus?.geminiConfigured ? '✓' : '✗'}
            </div>
            
            {databaseSchema && (
              <div className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium bg-blue-100 text-blue-700 border border-blue-200 shadow-sm">
                <BarChart3 className="w-4 h-4" />
                {Object.keys(databaseSchema.collections).length} Collections
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Database Schema */}
            {showSchema && databaseSchema && (
              <div className="bg-white rounded-2xl shadow-lg p-6 border border-gray-100">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-gray-800">
                  <Table className="w-5 h-5 text-blue-500" />
                  Collections
                </h3>
                
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {Object.entries(databaseSchema.collections).map(([name, info]) => (
                    <div key={name} className="border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow bg-gradient-to-br from-white to-gray-50">
                      <div className="font-semibold text-gray-800 mb-1">{name}</div>
                      <div className="text-sm text-blue-600 font-medium mb-2">
                        📊 {info.documentCount.toLocaleString()} documents
                      </div>
                      <div className="text-xs text-gray-500">
                        <span className="font-medium">Fields:</span> {info.fields.slice(0, 3).join(', ')}
                        {info.fields.length > 3 && ` +${info.fields.length - 3}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Example Queries */}
            <div className="bg-white rounded-2xl shadow-lg p-6 border border-gray-100">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-gray-800">
                <Search className="w-5 h-5 text-purple-500" />
                Try These
              </h3>
              
              <div className="space-y-2">
                {exampleQueries.map((query, idx) => (
                  <button
                    key={idx}
                    onClick={() => setInputMessage(query)}
                    className="w-full text-left p-3 text-sm bg-gradient-to-r from-gray-50 to-blue-50 hover:from-blue-50 hover:to-purple-50 rounded-xl border border-gray-200 transition-all hover:shadow-md hover:border-blue-300"
                  >
                    💬 {query}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Chat Area */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-100 flex flex-col h-[700px]">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-6 bg-gradient-to-b from-gray-50 to-white">
                {messages.map(renderMessage)}
                {isLoading && (
                  <div className="flex justify-start mb-6">
                    <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-md">
                      <div className="flex items-center gap-3">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
                        <span className="text-gray-600 font-medium">Analyzing your query...</span>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="border-t border-gray-200 p-5 bg-white rounded-b-2xl">
                <div className="flex gap-3">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Ask anything about your database..."
                    className="flex-1 border-2 border-gray-300 rounded-xl px-5 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                    disabled={isLoading}
                  />
                  <button
                    onClick={sendMessage}
                    disabled={isLoading || !inputMessage.trim()}
                    className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 disabled:from-gray-300 disabled:to-gray-400 text-white px-8 py-3 rounded-xl transition-all flex items-center gap-2 font-medium shadow-lg hover:shadow-xl"
                  >
                    <Send className="w-5 h-5" />
                    Send
                  </button>
                </div>
                
                <div className="mt-3 text-xs text-gray-500 text-center">
                  Press Enter to send • Shift+Enter for new line
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MongoDB_AI_Assistant;
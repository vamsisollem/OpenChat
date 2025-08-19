#!/bin/bash

echo "🚀 Starting OpenChat API Server with Gemini AI..."
echo "📡 API will be available at: http://localhost:8000"
echo "📚 API documentation at: http://localhost:8000/docs"
echo "🔍 Health check at: http://localhost:8000/health"
echo "🤖 Powered by Google Gemini AI"
echo ""

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "❌ Virtual environment not found. Please run setup first:"
    echo "   python -m venv venv"
    echo "   source venv/bin/activate  # or venv\\Scripts\\activate on Windows"
    echo "   pip install -r requirements_api.txt"
    exit 1
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source venv/bin/activate

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found. Please create one from env.example:"
    echo "   cp env.example .env"
    echo "   # Then edit .env with your API keys:"
    echo "   # GOOGLE_API_KEY=your_google_api_key_here"
    echo "   # PINECONE_API_KEY=your_pinecone_api_key_here"
    echo "   # PINECONE_INDEX_NAME=your_pinecone_index_name_here"
    exit 1
fi

# Start the server
echo "🌟 Starting server with uvicorn..."
uvicorn api:app --host 0.0.0.0 --port 8000 --reload --log-level info

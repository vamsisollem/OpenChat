#!/usr/bin/env python3
"""
Document ingestion script for OpenChat using Google Gemini AI
This script will load PDF documents and add them to Pinecone for RAG
"""

import os
import time
from dotenv import load_dotenv

# Import Pinecone
from pinecone import Pinecone, ServerlessSpec

# Import LangChain
from langchain_pinecone import PineconeVectorStore
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_core.documents import Document

# Document loaders and text splitters
from langchain_community.document_loaders import PyPDFDirectoryLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter

load_dotenv()

def main():
    print("🚀 Starting document ingestion for OpenChat with Gemini AI...")
    
    # Check if environment variables are set
    google_api_key = os.environ.get("GOOGLE_API_KEY")
    pinecone_api_key = os.environ.get("PINECONE_API_KEY")
    index_name = os.environ.get("PINECONE_INDEX_NAME")
    
    if not all([google_api_key, pinecone_api_key, index_name]):
        print("❌ Missing environment variables!")
        print("Please set GOOGLE_API_KEY, PINECONE_API_KEY, and PINECONE_INDEX_NAME in your .env file")
        return
    
    print(f"✅ Environment variables loaded")
    print(f"📚 Index name: {index_name}")
    
    # Initialize Pinecone
    print("\n🔌 Initializing Pinecone...")
    pc = Pinecone(api_key=pinecone_api_key)
    
    # Check if index exists, create if not
    existing_indexes = [index_info["name"] for index_info in pc.list_indexes()]
    
    if index_name not in existing_indexes:
        print(f"📊 Creating new Pinecone index: {index_name}")
        pc.create_index(
            name=index_name,
            dimension=768,  # Gemini embedding-001 model uses 768 dimensions
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1"),
        )
        
        print("⏳ Waiting for index to be ready...")
        while not pc.describe_index(index_name).status["ready"]:
            time.sleep(1)
        print("✅ Index is ready!")
    else:
        print(f"✅ Index {index_name} already exists")
    
    # Get the index
    index = pc.Index(index_name)
    
    # Initialize embeddings model + vector store
    print("\n🤖 Initializing Gemini embeddings...")
    embeddings = GoogleGenerativeAIEmbeddings(
        model="models/embedding-001",
        google_api_key=google_api_key
    )
    vector_store = PineconeVectorStore(index=index, embedding=embeddings)
    
    # Check if documents directory exists
    documents_dir = "documents/"
    if not os.path.exists(documents_dir):
        print(f"❌ Documents directory '{documents_dir}' not found!")
        return
    
    # Load PDF documents
    print(f"\n📖 Loading PDF documents from {documents_dir}...")
    try:
        loader = PyPDFDirectoryLoader(documents_dir)
        raw_documents = loader.load()
        print(f"✅ Loaded {len(raw_documents)} PDF documents")
        
        # Show document info
        for i, doc in enumerate(raw_documents):
            print(f"   📄 Document {i+1}: {doc.metadata.get('source', 'Unknown')}")
            print(f"      Content length: {len(doc.page_content)} characters")
    except Exception as e:
        print(f"❌ Error loading documents: {e}")
        return
    
    # Split documents into chunks
    print("\n✂️  Splitting documents into chunks...")
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=800,
        chunk_overlap=200,
        length_function=len,
        is_separator_regex=False,
    )
    
    documents = text_splitter.split_documents(raw_documents)
    print(f"✅ Created {len(documents)} chunks from {len(raw_documents)} documents")
    
    # Generate unique IDs
    print("\n🆔 Generating unique IDs...")
    uuids = [f"chunk_{i+1}" for i in range(len(documents))]
    
    # Add documents to Pinecone
    print("\n📤 Adding documents to Pinecone...")
    try:
        vector_store.add_documents(documents=documents, ids=uuids)
        print(f"✅ Successfully added {len(documents)} document chunks to Pinecone!")
        
        # Show index stats
        index_stats = index.describe_index_stats()
        print(f"\n📊 Index Statistics:")
        print(f"   Total vectors: {index_stats.total_vector_count}")
        print(f"   Namespaces: {list(index_stats.namespaces.keys()) if index_stats.namespaces else 'None'}")
        
    except Exception as e:
        print(f"❌ Error adding documents to Pinecone: {e}")
        return
    
    print("\n🎉 Document ingestion completed successfully!")
    print(f"📚 Your RAG system now has {len(documents)} document chunks to work with")
    print("\n🚀 You can now:")
    print("   1. Start the API server: python start_api.py")
    print("   2. Test the chat interface with your documents")
    print("   3. Ask questions about the content in your PDFs")

if __name__ == "__main__":
    main()

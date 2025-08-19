#!/usr/bin/env python3
"""
Script to check the current status of your Pinecone index
"""

import os
from dotenv import load_dotenv
from pinecone import Pinecone

load_dotenv()

def check_index():
    print("🔍 Checking Pinecone index status...")
    
    # Check environment variables
    pinecone_api_key = os.environ.get("PINECONE_API_KEY")
    index_name = os.environ.get("PINECONE_INDEX_NAME")
    
    if not pinecone_api_key:
        print("❌ PINECONE_API_KEY not found in environment variables")
        return
    
    if not index_name:
        print("❌ PINECONE_INDEX_NAME not found in environment variables")
        return
    
    print(f"✅ Environment variables loaded")
    print(f"🔑 Pinecone API Key: {pinecone_api_key[:10]}...")
    print(f"📚 Index Name: {index_name}")
    
    try:
        # Initialize Pinecone
        pc = Pinecone(api_key=pinecone_api_key)
        
        # List all indexes
        print("\n📊 Available Pinecone indexes:")
        indexes = pc.list_indexes()
        for idx in indexes:
            print(f"   📋 {idx['name']} - Status: {idx['status']['ready']}")
        
        # Check if our target index exists
        if index_name in [idx['name'] for idx in indexes]:
            print(f"\n✅ Index '{index_name}' found!")
            
            # Get index details
            index = pc.Index(index_name)
            stats = index.describe_index_stats()
            
            print(f"\n📈 Index Statistics:")
            print(f"   Total vectors: {stats.total_vector_count}")
            print(f"   Dimension: {stats.dimension}")
            print(f"   Index fullness: {stats.index_fullness}")
            
            if stats.namespaces:
                print(f"\n📁 Namespaces:")
                for ns, details in stats.namespaces.items():
                    print(f"   {ns}: {details.vector_count} vectors")
            else:
                print(f"\n📁 No namespaces found (index is empty)")
                
        else:
            print(f"\n❌ Index '{index_name}' not found!")
            print("💡 You need to run the ingestion script first:")
            print("   python ingestion_gemini.py")
            
    except Exception as e:
        print(f"❌ Error checking index: {e}")

if __name__ == "__main__":
    check_index()

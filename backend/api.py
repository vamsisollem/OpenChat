from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import os
from dotenv import load_dotenv
import uvicorn

# Import the RAG components
from pinecone import Pinecone, ServerlessSpec
from langchain_pinecone import PineconeVectorStore
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, SystemMessage, AIMessage

load_dotenv()

app = FastAPI(title="OpenChat API", version="1.0.0")

# Add CORS middleware to allow frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],  # Frontend URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Pinecone and other components
try:
    pc = Pinecone(api_key=os.environ.get("PINECONE_API_KEY"))
    index_name = os.environ.get("PINECONE_INDEX_NAME")
    index = pc.Index(index_name)
    
    embeddings = GoogleGenerativeAIEmbeddings(
        model="models/embedding-001",
        google_api_key=os.environ.get("GOOGLE_API_KEY")
    )
    vector_store = PineconeVectorStore(index=index, embedding=embeddings)
    
    llm = ChatGoogleGenerativeAI(
        model="gemini-1.5-flash",
        google_api_key=os.environ.get("GOOGLE_API_KEY"),
        temperature=0.7,
        convert_system_message_to_human=True
    )
except Exception as e:
    print(f"Error initializing components: {e}")
    pc = None
    index = None
    embeddings = None
    vector_store = None
    llm = None

# Pydantic models for API requests/responses
class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str
    timestamp: Optional[str] = None

class ChatRequest(BaseModel):
    message: str
    conversation_id: Optional[str] = None

class ChatResponse(BaseModel):
    response: str
    conversation_id: str
    timestamp: str

class HealthResponse(BaseModel):
    status: str
    message: str

# In-memory storage for conversations (in production, use a database)
conversations = {}

@app.get("/", response_model=HealthResponse)
async def root():
    return HealthResponse(
        status="healthy",
        message="OpenChat API is running"
    )

@app.get("/health", response_model=HealthResponse)
async def health_check():
    # Check if all components are initialized
    if all([pc, index, embeddings, vector_store, llm]):
        return HealthResponse(
            status="healthy",
            message="All components are initialized and ready"
        )
    else:
        return HealthResponse(
            status="degraded",
            message="Some components are not initialized"
        )

@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    if not all([pc, index, embeddings, vector_store, llm]):
        raise HTTPException(
            status_code=503,
            detail="RAG system is not properly initialized. Check your API keys and configuration."
        )
    
    try:
        # Create conversation if it doesn't exist
        if request.conversation_id not in conversations:
            conversations[request.conversation_id] = []
        
        # Add user message to conversation
        user_message = HumanMessage(content=request.message)
        conversations[request.conversation_id].append(user_message)
        
        # Create retriever for RAG
        retriever = vector_store.as_retriever(
            search_type="similarity_score_threshold",
            search_kwargs={"k": 3, "score_threshold": 0.5},
        )
        
        # Retrieve relevant documents
        docs = retriever.invoke(request.message)
        docs_text = "".join(d.page_content for d in docs)
        
        # Create system prompt with context
        system_prompt = f"""You are an assistant for question-answering tasks. 
        Use the following pieces of retrieved context to answer the question. 
        If you don't know the answer, just say that you don't know. 
        Use three sentences maximum and keep the answer concise.
        Context: {docs_text}"""
        
        # Add system message to conversation
        system_message = SystemMessage(content=system_prompt)
        messages_for_llm = [system_message] + conversations[request.conversation_id]
        
        # Get AI response
        result = llm.invoke(messages_for_llm).content
        
        # Add AI response to conversation
        ai_message = AIMessage(content=result)
        conversations[request.conversation_id].append(ai_message)
        
        # Return response
        from datetime import datetime
        return ChatResponse(
            response=result,
            conversation_id=request.conversation_id or "default",
            timestamp=datetime.now().isoformat()
        )
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error processing chat request: {str(e)}"
        )

@app.get("/conversations/{conversation_id}")
async def get_conversation(conversation_id: str):
    if conversation_id not in conversations:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    return {
        "conversation_id": conversation_id,
        "messages": [
            {
                "role": "user" if isinstance(msg, HumanMessage) else "assistant",
                "content": msg.content
            }
            for msg in conversations[conversation_id]
        ]
    }

@app.delete("/conversations/{conversation_id}")
async def delete_conversation(conversation_id: str):
    if conversation_id in conversations:
        del conversations[conversation_id]
        return {"message": "Conversation deleted successfully"}
    else:
        raise HTTPException(status_code=404, detail="Conversation not found")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)

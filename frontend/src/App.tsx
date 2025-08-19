import React, { useState, useRef, useEffect, createContext, useContext } from 'react'
import { Send, Bot, User, Plus, Trash2, Settings, AlertCircle, Sun, Moon } from 'lucide-react'
import { cn } from './lib/utils'
import { ApiService } from './services/api'
import type { ChatRequest, ChatResponse } from './services/api'

// Theme context
type Theme = 'light' | 'dark'
const ThemeContext = createContext<{ theme: Theme; toggleTheme: () => void }>({
  theme: 'light',
  toggleTheme: () => {}
})

// Theme provider component
const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>('light')

  const toggleTheme = () => {
    console.log('Current theme before toggle:', theme)
    setTheme(prev => {
      const newTheme = prev === 'light' ? 'dark' : 'light'
      console.log('Theme changed from', prev, 'to', newTheme)
      return newTheme
    })
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

// Hook to use theme
const useTheme = () => useContext(ThemeContext)

interface Message {
  id: string
  content: string
  role: 'user' | 'assistant'
  timestamp: Date
}

interface Conversation {
  id: string
  title: string
  messages: Message[]
  createdAt: Date
}

function App() {
  const { theme, toggleTheme } = useTheme()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isBackendHealthy, setIsBackendHealthy] = useState<boolean | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Check backend health on component mount
  useEffect(() => {
    checkBackendHealth()
  }, [])

  const checkBackendHealth = async () => {
    try {
      await ApiService.healthCheck()
      setIsBackendHealthy(true)
      setError(null)
    } catch (err) {
      setIsBackendHealthy(false)
      setError('Backend is not available. Please check if the API server is running.')
    }
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [currentConversation?.messages])

  const createNewConversation = () => {
    const newConversation: Conversation = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [],
      createdAt: new Date()
    }
    setConversations(prev => [newConversation, ...prev])
    setCurrentConversation(newConversation)
    setInputValue('')
    setError(null)
    inputRef.current?.focus()
  }

  const deleteConversation = async (id: string) => {
    try {
      await ApiService.deleteConversation(id)
      setConversations(prev => prev.filter(conv => conv.id !== id))
      if (currentConversation?.id === id) {
        setCurrentConversation(null)
      }
    } catch (err) {
      setError('Failed to delete conversation')
    }
  }

  const handleSendMessage = async () => {
    if (!inputValue.trim() || !currentConversation || !isBackendHealthy) return

    const userMessage: Message = {
      id: Date.now().toString(),
      content: inputValue.trim(),
      role: 'user',
      timestamp: new Date()
    }

    // Update conversation with user message
    const updatedConversation = {
      ...currentConversation,
      messages: [...currentConversation.messages, userMessage],
      title: currentConversation.messages.length === 0 ? inputValue.trim().slice(0, 30) : currentConversation.title
    }

    setCurrentConversation(updatedConversation)
    setConversations(prev => 
      prev.map(conv => 
        conv.id === currentConversation.id ? updatedConversation : conv
      )
    )

    setInputValue('')
    setIsLoading(true)
    setError(null)

    try {
      // Send message to backend API
      const request: ChatRequest = {
        message: userMessage.content,
        conversation_id: currentConversation.id
      }

      const response: ChatResponse = await ApiService.sendMessage(request)

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: response.response,
        role: 'assistant',
        timestamp: new Date(response.timestamp)
      }

      const finalConversation = {
        ...updatedConversation,
        messages: [...updatedConversation.messages, aiMessage]
      }

      setCurrentConversation(finalConversation)
      setConversations(prev => 
        prev.map(conv => 
          conv.id === currentConversation.id ? finalConversation : conv
        )
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get response from AI')
      // Remove the user message if the API call failed
      const revertedConversation = {
        ...currentConversation,
        messages: currentConversation.messages.filter(msg => msg.id !== userMessage.id)
      }
      setCurrentConversation(revertedConversation)
      setConversations(prev => 
        prev.map(conv => 
          conv.id === currentConversation.id ? revertedConversation : conv
        )
      )
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  // Theme-based color classes
  const getThemeColors = () => {
    if (theme === 'dark') {
      return {
        mainBg: 'bg-gray-900',
        sidebarBg: 'bg-gray-900',
        chatBg: 'bg-gray-900',
        headerBg: 'bg-gray-900',
        inputBg: 'bg-gray-900',
        textPrimary: 'text-white',
        textSecondary: 'text-gray-300',
        textTertiary: 'text-gray-400',
        borderColor: 'border-gray-700',
        messageUserBg: 'from-gray-700 to-gray-700',
        messageAiBg: 'from-gray-800 to-gray-800',
        conversationActive: 'bg-gray-700',
        conversationHover: 'hover:bg-gray-800',
        buttonBg: 'bg-gray-700',
        buttonHover: 'hover:bg-gray-600'
      }
    } else {
      return {
        mainBg: 'bg-gray-100',
        sidebarBg: 'bg-gray-200',
        chatBg: 'bg-gray-50',
        headerBg: 'bg-white',
        inputBg: 'bg-gray-100',
        textPrimary: 'text-gray-800',
        textSecondary: 'text-gray-600',
        textTertiary: 'text-gray-500',
        borderColor: 'border-amber-600/20',
        messageUserBg: 'from-gray-200 to-gray-300',
        messageAiBg: 'from-white to-gray-100',
        conversationActive: 'bg-amber-600/10',
        conversationHover: 'hover:bg-gray-300/50',
        buttonBg: 'bg-gray-700',
        buttonHover: 'hover:bg-gray-600'
      }
    }
  }

  const colors = getThemeColors()

  // Show error banner if there's an error
  if (error) {
    return (
      <div className={`min-h-screen ${colors.mainBg} flex items-center justify-center`}>
        <div className={`${colors.headerBg} border ${colors.borderColor} rounded-lg p-6 max-w-md mx-4 shadow-2xl`}>
          <div className="flex items-center gap-3 mb-4">
            <AlertCircle className="text-amber-400" size={24} />
            <h2 className={`text-xl font-semibold ${colors.textPrimary}`}>Error</h2>
          </div>
          <p className={`${colors.textSecondary} mb-4`}>{error}</p>
          <div className="flex gap-3">
            <button
              onClick={checkBackendHealth}
              className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-lg transition-all duration-200 font-medium shadow-lg hover:shadow-amber-500/25"
            >
              Retry Connection
            </button>
            <button
              onClick={() => setError(null)}
              className={`${colors.buttonBg} ${colors.buttonHover} text-white px-4 py-2 rounded-lg transition-all duration-200 border border-gray-700`}
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`flex h-screen ${colors.mainBg}`}>
      {/* Sidebar */}
      <div className={`w-64 ${colors.sidebarBg} border-r ${colors.borderColor} flex flex-col shadow-2xl`}>
        {/* New Chat Button */}
        <button
          onClick={createNewConversation}
          className={`m-4 p-3 border border-gray-600 rounded-lg hover:bg-gray-800 transition-all duration-200 flex items-center gap-3 ${colors.textPrimary} group ${theme === 'light' ? 'bg-white border-amber-600/40 hover:bg-amber-600/10' : 'bg-transparent hover:border-gray-500'}`}
        >
          <Plus size={20} className="text-amber-400 group-hover:text-amber-300 transition-colors duration-200" />
          <span className="font-medium">New Chat</span>
        </button>
        

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto px-4 space-y-2">
          {conversations.map((conversation) => (
            <div
              key={conversation.id}
              className={cn(
                "group flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all duration-200 border border-transparent",
                currentConversation?.id === conversation.id
                  ? `${colors.conversationActive} border-transparent shadow-lg ${theme === 'light' ? 'bg-white' : 'bg-gray-700'}`
                  : `${colors.conversationHover} hover:border-transparent ${theme === 'light' ? 'bg-gray-100' : 'bg-transparent'}`
              )}
              onClick={() => setCurrentConversation(conversation)}
            >
              <div className="flex-1 min-w-0">
                <p className={`${colors.textPrimary} truncate text-sm font-medium`}>
                  {conversation.title}
                </p>
                <p className={`${colors.textSecondary} text-xs`}>
                  {conversation.messages.length} messages
                </p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  deleteConversation(conversation.id)
                }}
                className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-900/50 rounded transition-all duration-200 border border-transparent hover:border-red-700/50"
              >
                <Trash2 size={16} className="text-red-400" />
              </button>
            </div>
          ))}
        </div>

        {/* Settings */}
        {/* <div className="p-4 border-t border-amber-600/20 bg-gray-200">
          <button className="flex items-center gap-3 p-3 w-full rounded-lg hover:bg-amber-600/10 transition-all duration-200 text-gray-800 group border border-transparent hover:border-amber-600/30 bg-white">
            <Settings size={20} className="text-amber-400 group-hover:text-amber-300 transition-colors duration-200" />
            <span className="font-medium">Settings</span>
          </button>
        </div> */}
      </div>

      {/* Main Chat Area */}
      <div className={`flex-1 flex flex-col ${colors.chatBg}`}>
        {/* Header */}
        <div className={`${colors.headerBg} border-b ${colors.borderColor} px-6 py-4 shadow-sm flex items-center justify-between`}>
          <h1 className={`text-2xl font-bold ${colors.textPrimary} flex items-center gap-3`}>
            <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full flex items-center justify-center">
              <Bot size={20} className="text-white" />
            </div>
            OpenChat
          </h1>
          
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className={`p-2 rounded-lg transition-all duration-200 flex items-center gap-2 ${
              theme === 'light' 
                ? 'bg-gray-800 hover:bg-gray-700 text-white' 
                : 'bg-gray-200 hover:bg-gray-300 text-gray-800'
            }`}
          >
            {theme === 'light' ? (
              <Moon size={18} />
            ) : (
              <Sun size={18} />
            )}
          </button>
        </div>

        {currentConversation ? (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {currentConversation.messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex gap-4",
                    message.role === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  {message.role === 'assistant' && (
                    <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg">
                      <Bot size={20} className="text-white" />
                    </div>
                  )}
                  
                  <div
                    className={cn(
                      "max-w-3xl px-4 py-3 rounded-lg shadow-sm",
                      message.role === 'user'
                        ? `bg-gray-700 ${colors.textPrimary}`
                        : `bg-gray-800 ${colors.textPrimary}`
                    )}
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    <p className="text-xs text-amber-600/70 mt-2 font-medium">
                      {message.timestamp.toLocaleTimeString()}
                    </p>
                  </div>

                  {message.role === 'user' && (
                    <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg">
                      <User size={20} className="text-white" />
                    </div>
                  )}
                </div>
              ))}
              
              {isLoading && (
                <div className="flex gap-4">
                  <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg">
                    <Bot size={20} className="text-white" />
                  </div>
                  <div className={`bg-gray-800 px-4 py-3 rounded-lg shadow-sm`}>
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-amber-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-amber-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-amber-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className={`border-t ${colors.borderColor} p-4 ${colors.inputBg}`}>
              <div className="max-w-4xl mx-auto flex gap-4">
                <textarea
                  ref={inputRef}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={isBackendHealthy ? "Type your message here..." : "Backend not available"}
                  className={`flex-1 resize-none min-h-[44px] max-h-32 ${theme === 'light' ? 'bg-white' : 'bg-gray-700'} border border-gray-600 rounded-lg px-4 py-3 ${colors.textPrimary} placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition-all duration-200 shadow-sm`}
                  rows={1}
                  disabled={isLoading || !isBackendHealthy}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!inputValue.trim() || isLoading || !isBackendHealthy}
                  className="bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white px-4 py-2 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 font-medium shadow-lg hover:shadow-amber-500/25"
                >
                  <Send size={20} />
                </button>
              </div>
            </div>
          </>
        ) : (
          /* Welcome Screen */
          <div className={`flex-1 flex items-center justify-center ${colors.chatBg}`}>
            <div className="text-center space-y-6">
              <div className="w-20 h-20 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full flex items-center justify-center mx-auto shadow-2xl">
                <Bot size={40} className="text-white" />
              </div>
              <h1 className={`text-4xl font-bold ${colors.textPrimary}`}>
                Welcome to OpenChat
              </h1>
              <p className={`text-xl ${colors.textSecondary} max-w-md`}>
                Start a new conversation to begin chatting with your AI assistant.
              </p>
              <button
                onClick={createNewConversation}
                disabled={!isBackendHealthy}
                className="bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white text-lg px-8 py-3 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-xl hover:shadow-amber-500/25"
              >
                Start New Chat
              </button>
              {!isBackendHealthy && (
                <p className="text-amber-600 text-sm">
                  Backend connection required to start chatting
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Wrap the app with theme provider
function AppWithTheme() {
  return (
    <ThemeProvider>
      <App />
    </ThemeProvider>
  )
}

export default AppWithTheme

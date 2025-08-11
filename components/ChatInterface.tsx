'use client'

import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

interface RelevantDoc {
  id: string
  title: string
  content: string
  similarity: number
  tags: string[]
}

interface ChatInterfaceProps {
  sessionId: string | null
  onSessionUpdate: () => void
}

export default function ChatInterface({ sessionId, onSessionUpdate }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [relevantDocs, setRelevantDocs] = useState<RelevantDoc[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (sessionId) {
      fetchMessages()
    } else {
      setMessages([])
      setRelevantDocs([])
    }
  }, [sessionId])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const fetchMessages = async () => {
    if (!sessionId) return

    try {
      const response = await fetch(`/api/sessions/${sessionId}/messages`)
      const data = await response.json()
      setMessages(data.messages || [])
    } catch (error) {
      console.error('Failed to fetch messages:', error)
    }
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || !sessionId || loading) return

    const userMessage = input.trim()
    setInput('')
    setLoading(true)

    // Add user message to UI immediately
    const tempUserMessage: Message = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: userMessage,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUserMessage])

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          sessionId,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || `Server error: ${response.status}`)
      }

      const data = await response.json()

      // Check if we're in fallback mode
      if (data.fallbackMode) {
        console.warn('Chat is running in fallback mode - AI service unavailable')
      }

      // Remove temp message and fetch updated messages
      await fetchMessages()
      setRelevantDocs(data.relevantDocs || [])
      onSessionUpdate()
    } catch (error) {
      console.error('Chat error:', error)
      // Remove temp message on error
      setMessages((prev) => prev.filter((msg) => msg.id !== tempUserMessage.id))
      
      const errorMessage = error instanceof Error ? error.message : '未知错误'
      if (errorMessage.includes('Server error: 500')) {
        alert('AI服务暂时不可用，请稍后重试。如果问题持续，请联系管理员。')
      } else {
        alert(`发送消息失败：${errorMessage}`)
      }
    } finally {
      setLoading(false)
    }
  }

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    // Could add a toast notification here
  }

  if (!sessionId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <div className="text-center max-w-2xl mx-auto p-8">
          <div className="text-6xl mb-6 animate-bounce">🎓</div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-4">
            校园搞笑RAG助手
          </h1>
          <p className="text-lg text-gray-600 mb-8 leading-relaxed">
            你好！我是你的专属校园助手 ✨<br/>
            点击"新对话"开始聊天，我可以帮你解答各种校园生活问题
          </p>
          <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
            {[
              { text: '食堂营业时间', emoji: '🍽️', color: 'bg-orange-100 text-orange-800' },
              { text: '图书馆开放时间', emoji: '📚', color: 'bg-blue-100 text-blue-800' },
              { text: '宿舍管理规定', emoji: '🏠', color: 'bg-green-100 text-green-800' },
              { text: '选课指南', emoji: '📖', color: 'bg-purple-100 text-purple-800' }
            ].map((topic) => (
              <div
                key={topic.text}
                className={`px-4 py-3 ${topic.color} rounded-xl text-sm font-medium flex items-center gap-2 hover:scale-105 transition-all duration-200 cursor-pointer shadow-sm`}
              >
                <span>{topic.emoji}</span>
                {topic.text}
              </div>
            ))}
          </div>
          <div className="mt-8 text-sm text-gray-500">
            <div className="flex items-center justify-center gap-2">
              <div className="pulse-dot w-2 h-2 bg-blue-500 rounded-full"></div>
              <span>智能问答系统已就绪</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col bg-gradient-to-b from-gray-50 to-white">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'} animate-slide-up`}
          >
            <div className={`message-bubble ${message.role === 'user' ? 'message-user' : 'message-assistant'}`}>
              <div className="flex items-start gap-3">
                {message.role === 'assistant' && (
                  <div className="flex-shrink-0 w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-sm font-medium">
                    🎓
                  </div>
                )}
                <div className="flex-1">
                  {message.role === 'user' ? (
                    <div className="text-white">{message.content}</div>
                  ) : (
                    <div className="prose prose-sm max-w-none text-gray-800">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {message.content}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
                {message.role === 'user' && (
                  <div className="flex-shrink-0 w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center text-white text-sm">
                    👤
                  </div>
                )}
              </div>
              <div className={`flex items-center justify-between mt-3 pt-2 border-t ${
                message.role === 'user' ? 'border-blue-400' : 'border-gray-200'
              }`}>
                <span className={`text-xs ${
                  message.role === 'user' ? 'text-blue-100' : 'text-gray-500'
                }`}>
                  {formatTime(message.created_at)}
                </span>
                {message.role === 'assistant' && (
                  <button
                    onClick={() => copyToClipboard(message.content)}
                    className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors px-2 py-1 rounded-md hover:bg-gray-100"
                    title="复制消息"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                      />
                    </svg>
                    复制
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Relevant Documents */}
        {relevantDocs.length > 0 && (
          <div className="mx-6 p-4 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 animate-fade-in">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-blue-800 mb-3">
              <span className="text-lg">📚</span>
              参考资料
              <span className="text-xs bg-blue-200 text-blue-700 px-2 py-1 rounded-full">
                {relevantDocs.length} 条
              </span>
            </h4>
            <div className="grid gap-3">
              {relevantDocs.map((doc, index) => (
                <div
                  key={doc.id}
                  className="bg-white rounded-lg border border-blue-200 p-3 hover:shadow-md transition-all duration-200"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="font-semibold text-blue-900 text-sm flex items-center gap-2">
                      <span className="w-5 h-5 bg-blue-500 text-white rounded text-xs flex items-center justify-center">
                        {index + 1}
                      </span>
                      {doc.title}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-blue-600">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                      </svg>
                      {Math.round(doc.similarity * 100)}%
                    </div>
                  </div>
                  <div className="text-gray-700 text-sm mb-2 line-clamp-2">
                    {doc.content}
                  </div>
                  <div className="flex gap-1 flex-wrap">
                    {doc.tags.map((tag) => (
                      <span
                        key={tag}
                        className="tag tag-blue text-xs"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 bg-white p-6">
        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
          <div className="flex gap-3 items-end">
            <div className="flex-1 relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="输入你的问题，比如食堂营业时间或图书馆开放时间..."
                className="w-full px-4 py-3 pr-12 border-2 border-gray-200 rounded-xl shadow-sm focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all duration-200 text-gray-800 placeholder-gray-500"
                disabled={loading}
              />
              {input && (
                <button
                  type="button"
                  onClick={() => setInput('')}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className={`px-6 py-3 rounded-xl font-medium transition-all duration-200 min-w-[80px] ${
                !input.trim() || loading
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-md hover:shadow-lg transform hover:scale-105'
              }`}
            >
              {loading ? (
                <div className="flex items-center justify-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span>发送</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </div>
              )}
            </button>
          </div>
        </form>
        <div className="text-center mt-4">
          <div className="inline-flex items-center gap-2 text-sm text-gray-500 bg-gray-50 px-4 py-2 rounded-full">
            <span className="text-lg">💡</span>
            <span>我可以回答关于食堂、图书馆、宿舍、选课等校园生活问题</span>
          </div>
        </div>
      </div>
    </div>
  )
}
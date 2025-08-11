'use client'

import { useState, useEffect } from 'react'

interface ChatSession {
  id: string
  title: string
  created_at: string
  updated_at: string
}

interface SidebarProps {
  currentSessionId: string | null
  onSessionSelect: (sessionId: string) => void
  onNewChat: () => void
}

export default function Sidebar({ currentSessionId, onSessionSelect, onNewChat }: SidebarProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchSessions()
  }, [])

  const fetchSessions = async () => {
    try {
      const response = await fetch('/api/sessions')
      const data = await response.json()
      setSessions(data.sessions || [])
    } catch (error) {
      console.error('Failed to fetch sessions:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleNewChat = async () => {
    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '新对话' }),
      })
      const data = await response.json()
      const newSession = data.session
      setSessions([newSession, ...sessions])
      onSessionSelect(newSession.id)
      onNewChat()
    } catch (error) {
      console.error('Failed to create new session:', error)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

    if (diffDays === 0) {
      return '今天'
    } else if (diffDays === 1) {
      return '昨天'
    } else if (diffDays < 7) {
      return `${diffDays}天前`
    } else {
      return date.toLocaleDateString('zh-CN')
    }
  }

  return (
    <div className="w-80 sidebar h-full flex flex-col shadow-lg">
      {/* Header */}
      <div className="p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
        <div className="mb-4">
          <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            校园RAG助手
          </h1>
          <p className="text-sm text-gray-600 mt-1">智能校园问答系统</p>
        </div>
        <button
          onClick={handleNewChat}
          className="btn btn-primary w-full shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-200"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          开始新对话
        </button>
      </div>

      {/* Sessions List */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-6 text-center">
            <div className="loading-shimmer rounded-lg h-16 mb-3"></div>
            <div className="loading-shimmer rounded-lg h-16 mb-3"></div>
            <div className="loading-shimmer rounded-lg h-16"></div>
          </div>
        ) : sessions.length === 0 ? (
          <div className="p-6 text-center">
            <div className="text-4xl mb-4 opacity-50">💬</div>
            <p className="text-gray-500 text-sm">暂无对话记录</p>
            <p className="text-gray-400 text-xs mt-1">点击上方按钮开始新对话</p>
          </div>
        ) : (
          <div className="p-4 space-y-2">
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 px-2">
              对话历史 ({sessions.length})
            </div>
            {sessions.map((session) => (
              <button
                key={session.id}
                onClick={() => onSessionSelect(session.id)}
                className={`sidebar-item group ${
                  currentSessionId === session.id ? 'active' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-gradient-to-br from-gray-400 to-gray-600 rounded-lg flex items-center justify-center text-white text-sm">
                    💬
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-800 truncate group-hover:text-blue-600 transition-colors">
                      {session.title}
                    </div>
                    <div className="text-xs text-gray-500 mt-1 flex items-center gap-2">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {formatDate(session.updated_at)}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2 text-sm font-medium">
            <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-xs">
              🎓
            </div>
            <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              校园RAG助手
            </span>
          </div>
          <div className="text-xs text-gray-500 flex items-center justify-center gap-1">
            <div className="pulse-dot w-1.5 h-1.5 bg-green-500 rounded-full"></div>
            <span>在线服务中</span>
          </div>
        </div>
      </div>
    </div>
  )
}
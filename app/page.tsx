'use client'

import { useState, useEffect } from 'react'
import Sidebar from '@/components/Sidebar'
import ChatInterface from '@/components/ChatInterface'
import KnowledgeManager from '@/components/KnowledgeManager'
import VectorizationManager from '@/components/VectorizationManager'

export default function Home() {
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [sidebarKey, setSidebarKey] = useState(0)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  // Detect mobile screen size
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
      if (window.innerWidth >= 768) {
        setSidebarOpen(true)
      }
    }
    
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  const handleSessionSelect = (sessionId: string) => {
    setCurrentSessionId(sessionId)
    if (isMobile) {
      setSidebarOpen(false) // Auto-close sidebar on mobile after selection
    }
  }

  const handleNewChat = () => {
    // Session will be created by Sidebar component
    if (isMobile) {
      setSidebarOpen(false) // Auto-close sidebar on mobile after new chat
    }
  }

  const handleSessionUpdate = () => {
    // Force sidebar to refresh
    setSidebarKey(prev => prev + 1)
  }

  return (
    <div className="h-screen bg-gray-50 flex relative">
      {/* Mobile Sidebar Overlay */}
      {isMobile && sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile Menu Button */}
      {isMobile && (
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className={`fixed top-4 left-4 z-50 p-2 rounded-lg bg-white shadow-lg border transition-all duration-200 md:hidden ${
            sidebarOpen ? 'text-blue-600' : 'text-gray-600'
          }`}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {sidebarOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      )}

      {/* Sidebar */}
      <div className={`${
        isMobile 
          ? `fixed left-0 top-0 h-full z-40 transform transition-transform duration-300 ${
              sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            }`
          : 'relative'
      }`}>
        <Sidebar
          key={sidebarKey}
          currentSessionId={currentSessionId}
          onSessionSelect={handleSessionSelect}
          onNewChat={handleNewChat}
        />
      </div>

      {/* Main Chat Interface */}
      <div className={`flex-1 ${isMobile ? 'w-full' : ''}`}>
        <ChatInterface
          sessionId={currentSessionId}
          onSessionUpdate={handleSessionUpdate}
        />
      </div>

      {/* Floating Action Buttons */}
      <KnowledgeManager />
      <VectorizationManager />
    </div>
  )
}
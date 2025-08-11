'use client'

import { useState, useEffect } from 'react'

interface VectorizationStats {
  total: number
  byNamespace: Record<string, number>
  bySourceType: Record<string, number>
}

export default function VectorizationManager() {
  const [isOpen, setIsOpen] = useState(false)
  const [stats, setStats] = useState<VectorizationStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [singleText, setSingleText] = useState({
    title: '',
    content: '',
    chunkSize: 1000,
    chunkOverlap: 200,
  })
  const [batchTexts, setBatchTexts] = useState('')

  useEffect(() => {
    if (isOpen) {
      fetchStats()
    }
  }, [isOpen])

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/vectorize')
      const data = await response.json()
      setStats(data.stats)
    } catch (error) {
      console.error('Failed to fetch stats:', error)
    }
  }

  const handleSingleVectorization = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!singleText.title || !singleText.content) return

    setLoading(true)
    try {
      const response = await fetch('/api/vectorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: singleText.title,
          content: singleText.content,
          options: {
            chunkSize: singleText.chunkSize,
            chunkOverlap: singleText.chunkOverlap,
          },
        }),
      })

      const data = await response.json()
      if (data.success) {
        alert('向量化成功！')
        setSingleText({ title: '', content: '', chunkSize: 1000, chunkOverlap: 200 })
        fetchStats()
      } else {
        alert(`向量化失败：${data.error}`)
      }
    } catch (error) {
      console.error('Vectorization error:', error)
      alert('向量化失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  const handleBatchVectorization = async () => {
    if (!batchTexts.trim()) return

    const lines = batchTexts.trim().split('\n').filter(line => line.trim())
    const items = lines.map(line => {
      const parts = line.split('|')
      if (parts.length >= 2) {
        return {
          title: parts[0].trim(),
          content: parts[1].trim(),
          options: {
            tags: parts[2] ? parts[2].split(',').map(tag => tag.trim()) : [],
          }
        }
      }
      return null
    }).filter(Boolean)

    if (items.length === 0) {
      alert('请按正确格式输入批量文本')
      return
    }

    setLoading(true)
    try {
      const response = await fetch('/api/vectorize', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      })

      const data = await response.json()
      alert(`批量向量化完成：${data.processed}/${data.total} 条成功处理`)
      if (data.errors.length > 0) {
        console.error('Batch errors:', data.errors)
      }
      setBatchTexts('')
      fetchStats()
    } catch (error) {
      console.error('Batch vectorization error:', error)
      alert('批量向量化失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-20 right-4 fab bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
        title="向量化管理"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
      </button>
    )
  }

  return (
    <div className="modal-overlay">
      <div className="modal">
        {/* Header */}
        <div className="modal-header">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-full flex items-center justify-center text-white">
              ⚡
            </div>
            <div>
              <h2 className="text-xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
                向量化管理
              </h2>
              <p className="text-sm text-gray-600">文本向量化与处理工具</p>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="text-gray-400 hover:text-gray-600 transition-colors p-2 hover:bg-gray-100 rounded-lg"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Stats Dashboard */}
        <div className="p-6 bg-gradient-to-r from-purple-50 via-blue-50 to-indigo-50 border-b">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-2xl">📊</span>
            <h3 className="text-lg font-bold text-gray-800">向量化统计</h3>
          </div>
          {stats ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="stat-card">
                <div className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-purple-700 bg-clip-text text-transparent mb-1">
                  {stats.total}
                </div>
                <div className="text-sm text-gray-600 font-medium">⚡ 总向量数</div>
              </div>
              <div className="stat-card">
                <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-blue-700 bg-clip-text text-transparent mb-1">
                  {Object.keys(stats.byNamespace).length}
                </div>
                <div className="text-sm text-gray-600 font-medium">🏷️ 命名空间</div>
              </div>
              <div className="stat-card">
                <div className="text-3xl font-bold bg-gradient-to-r from-green-600 to-green-700 bg-clip-text text-transparent mb-1">
                  {Object.keys(stats.bySourceType).length}
                </div>
                <div className="text-sm text-gray-600 font-medium">📁 数据源类型</div>
              </div>
              <div className="stat-card">
                <div className="text-3xl font-bold bg-gradient-to-r from-orange-600 to-orange-700 bg-clip-text text-transparent mb-1">
                  1536
                </div>
                <div className="text-sm text-gray-600 font-medium">🔢 向量维度</div>
              </div>
            </div>
          ) : (
            <div className="text-center py-4">
              <div className="loading-shimmer rounded-lg h-16 mb-3"></div>
              <p className="text-gray-500">加载统计数据中...</p>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Single Text Vectorization */}
          <div>
            <h3 className="text-lg font-semibold mb-4">单文本向量化</h3>
            <form onSubmit={handleSingleVectorization} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  标题
                </label>
                <input
                  type="text"
                  value={singleText.title}
                  onChange={(e) => setSingleText({ ...singleText, title: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  内容
                </label>
                <textarea
                  value={singleText.content}
                  onChange={(e) => setSingleText({ ...singleText, content: e.target.value })}
                  rows={4}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    分块大小
                  </label>
                  <input
                    type="number"
                    value={singleText.chunkSize}
                    onChange={(e) => setSingleText({ ...singleText, chunkSize: parseInt(e.target.value) })}
                    min="100"
                    max="2000"
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    重叠大小
                  </label>
                  <input
                    type="number"
                    value={singleText.chunkOverlap}
                    onChange={(e) => setSingleText({ ...singleText, chunkOverlap: parseInt(e.target.value) })}
                    min="0"
                    max="500"
                    className="input"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white py-2 px-4 rounded-lg transition-colors"
              >
                {loading ? '向量化中...' : '开始向量化'}
              </button>
            </form>
          </div>

          {/* Batch Vectorization */}
          <div className="border-t pt-8">
            <h3 className="text-lg font-semibold mb-4">批量向量化</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  批量文本 (每行格式: 标题|内容|标签1,标签2)
                </label>
                <textarea
                  value={batchTexts}
                  onChange={(e) => setBatchTexts(e.target.value)}
                  rows={8}
                  placeholder={`示例：
食堂菜品推荐|今日特色菜品有红烧肉、糖醋里脊等|食堂,菜品
图书馆新书|本月新增计算机类图书100本|图书馆,新书
宿舍安全提醒|请注意用电安全，不要私拉电线|宿舍,安全`}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              
              <button
                onClick={handleBatchVectorization}
                disabled={loading || !batchTexts.trim()}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2 px-4 rounded-lg transition-colors"
              >
                {loading ? '批量处理中...' : '开始批量向量化'}
              </button>
            </div>
          </div>

          {/* Tips */}
          <div className="card bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-200">
            <div className="card-body">
              <h4 className="font-bold text-yellow-800 mb-4 flex items-center gap-2">
                <span className="text-xl">💡</span>
                向量化小贴士
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-yellow-500 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                      1
                    </div>
                    <div className="text-sm text-yellow-700">
                      <div className="font-medium">文本长度</div>
                      <div>建议在100-2000字符之间</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-yellow-500 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                      2
                    </div>
                    <div className="text-sm text-yellow-700">
                      <div className="font-medium">分块策略</div>
                      <div>较小块更精确但可能丢失上下文</div>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-yellow-500 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                      3
                    </div>
                    <div className="text-sm text-yellow-700">
                      <div className="font-medium">重叠设置</div>
                      <div>有助于保持分块间的连贯性</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-yellow-500 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                      4
                    </div>
                    <div className="text-sm text-yellow-700">
                      <div className="font-medium">网络连接</div>
                      <div>需要调用DashScope API处理</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
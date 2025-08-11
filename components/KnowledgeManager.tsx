'use client'

import { useState, useEffect } from 'react'

interface KnowledgeEntry {
  id: string
  title: string
  content: string
  source_type: string
  namespace: string
  tags: string[]
  humor_level: number
  created_at: string
}

interface KnowledgeStats {
  total: number
  byNamespace: Record<string, number>
  bySourceType: Record<string, number>
}

export default function KnowledgeManager() {
  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'add' | 'list' | 'import'>('add')
  const [entries, setEntries] = useState<KnowledgeEntry[]>([])
  const [stats, setStats] = useState<KnowledgeStats | null>(null)
  const [loading, setLoading] = useState(false)

  // Add entry form state
  const [newEntry, setNewEntry] = useState({
    title: '',
    content: '',
    tags: '',
    humorLevel: 2,
    namespace: 'campus',
  })

  useEffect(() => {
    if (isOpen) {
      fetchEntries()
      fetchStats()
    }
  }, [isOpen])

  const fetchEntries = async () => {
    try {
      const response = await fetch('/api/knowledge?limit=20')
      const data = await response.json()
      setEntries(data.entries || [])
    } catch (error) {
      console.error('Failed to fetch entries:', error)
    }
  }

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/vectorize')
      const data = await response.json()
      setStats(data.stats)
    } catch (error) {
      console.error('Failed to fetch stats:', error)
    }
  }

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newEntry.title || !newEntry.content) return

    setLoading(true)
    try {
      const response = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newEntry,
          tags: newEntry.tags.split(',').map(tag => tag.trim()).filter(Boolean),
        }),
      })

      if (response.ok) {
        setNewEntry({ title: '', content: '', tags: '', humorLevel: 2, namespace: 'campus' })
        fetchEntries()
        fetchStats()
        alert('知识条目添加成功！')
      } else {
        const error = await response.json()
        alert(`添加失败：${error.error}`)
      }
    } catch (error) {
      console.error('Add entry error:', error)
      alert('添加失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  const handleImportSample = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/knowledge/import', {
        method: 'POST',
      })

      const data = await response.json()
      if (data.success) {
        alert(`导入成功！处理了 ${data.processed}/${data.total} 条记录`)
        fetchEntries()
        fetchStats()
      } else {
        alert(`导入失败：${data.error}`)
      }
    } catch (error) {
      console.error('Import error:', error)
      alert('导入失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteEntry = async (id: string) => {
    if (!confirm('确定要删除这个知识条目吗？')) return

    try {
      const response = await fetch(`/api/knowledge?id=${id}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        fetchEntries()
        fetchStats()
        alert('删除成功！')
      } else {
        alert('删除失败，请重试')
      }
    } catch (error) {
      console.error('Delete error:', error)
      alert('删除失败，请重试')
    }
  }

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fab bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
        title="知识库管理"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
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
            <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center text-white">
              📚
            </div>
            <div>
              <h2 className="text-xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                知识库管理
              </h2>
              <p className="text-sm text-gray-600">管理校园知识库内容</p>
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

        {/* Stats */}
        {stats && (
          <div className="p-6 bg-gradient-to-r from-gray-50 to-gray-100 border-b">
            <div className="grid grid-cols-3 gap-4">
              <div className="stat-card">
                <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-blue-700 bg-clip-text text-transparent mb-1">
                  {stats.total}
                </div>
                <div className="text-sm text-gray-600 font-medium">📊 总条目数</div>
              </div>
              <div className="stat-card">
                <div className="text-3xl font-bold bg-gradient-to-r from-green-600 to-green-700 bg-clip-text text-transparent mb-1">
                  {Object.keys(stats.byNamespace).length}
                </div>
                <div className="text-sm text-gray-600 font-medium">🏷️ 命名空间数</div>
              </div>
              <div className="stat-card">
                <div className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-purple-700 bg-clip-text text-transparent mb-1">
                  {Object.keys(stats.bySourceType).length}
                </div>
                <div className="text-sm text-gray-600 font-medium">📁 数据源类型</div>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b bg-gray-50">
          {[
            { id: 'add', label: '添加知识', icon: '➕' },
            { id: 'list', label: '知识列表', icon: '📋' },
            { id: 'import', label: '批量导入', icon: '📥' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-6 py-4 border-b-2 transition-all duration-200 font-medium ${
                activeTab === tab.id
                  ? 'border-green-500 text-green-600 bg-white shadow-sm transform translate-y-px'
                  : 'border-transparent text-gray-600 hover:text-gray-800 hover:bg-gray-100'
              }`}
            >
              <span className="mr-2 text-lg">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'add' && (
            <form onSubmit={handleAddEntry} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  标题 *
                </label>
                <input
                  type="text"
                  value={newEntry.title}
                  onChange={(e) => setNewEntry({ ...newEntry, title: e.target.value })}
                  className="input"
                  placeholder="请输入知识条目标题"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  内容 *
                </label>
                <textarea
                  value={newEntry.content}
                  onChange={(e) => setNewEntry({ ...newEntry, content: e.target.value })}
                  rows={6}
                  className="textarea"
                  placeholder="请输入知识条目内容…"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    标签 (用逗号分隔)
                  </label>
                  <input
                    type="text"
                    value={newEntry.tags}
                    onChange={(e) => setNewEntry({ ...newEntry, tags: e.target.value })}
                    placeholder="食堂,营业时间"
                    className="input"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    幽默程度 (0-5)
                  </label>
                  <select
                    value={newEntry.humorLevel}
                    onChange={(e) => setNewEntry({ ...newEntry, humorLevel: parseInt(e.target.value) })}
                    className="input"
                  >
                    <option value={0}>0 - 严肃</option>
                    <option value={1}>1 - 轻松</option>
                    <option value={2}>2 - 普通</option>
                    <option value={3}>3 - 幽默</option>
                    <option value={4}>4 - 搞笑</option>
                    <option value={5}>5 - 超搞笑</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary w-full py-3 text-lg font-semibold shadow-md hover:shadow-lg transform hover:scale-[1.02] transition-all duration-200"
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    <span>添加中...</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2">
                    <span>✨</span>
                    <span>添加知识条目</span>
                  </div>
                )}
              </button>
            </form>
          )}

          {activeTab === 'list' && (
            <div className="space-y-4">
              {entries.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4 opacity-50">📚</div>
                  <p className="text-gray-500 text-lg mb-2">暂无知识条目</p>
                  <p className="text-gray-400 text-sm">点击“添加知识”或“批量导入”来添加内容</p>
                </div>
              ) : (
                entries.map((entry) => (
                  <div key={entry.id} className="card hover:shadow-md transition-all duration-200 transform hover:scale-[1.02]">
                    <div className="card-body">
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2">
                          <span className="text-xl">📄</span>
                          {entry.title}
                        </h3>
                        <button
                          onClick={() => handleDeleteEntry(entry.id)}
                          className="text-red-500 hover:text-red-700 text-sm px-3 py-1 rounded-lg hover:bg-red-50 transition-all duration-200"
                        >
                          🗑️ 删除
                        </button>
                      </div>
                      <p className="text-gray-600 text-sm mb-4 line-clamp-3 leading-relaxed">
                        {entry.content}
                      </p>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="tag tag-blue">
                          🏷️ {entry.namespace}
                        </span>
                        <span className="tag tag-green">
                          📁 {entry.source_type}
                        </span>
                        <span className="tag tag-purple">
                          😄 幽默度: {entry.humor_level}
                        </span>
                        {entry.tags.map((tag) => (
                          <span key={tag} className="tag tag-gray">
                            🏷️ {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'import' && (
            <div className="space-y-6">
              <div className="text-center bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-8 border border-green-200">
                <div className="text-5xl mb-4">📦</div>
                <h3 className="text-xl font-bold text-gray-800 mb-3">导入示例知识库</h3>
                <p className="text-gray-600 mb-6 leading-relaxed">
                  点击下面的按钮导入预设的校园知识库示例数据，
                  包含丰富的校园生活信息
                </p>
                <button
                  onClick={handleImportSample}
                  disabled={loading}
                  className="btn btn-success px-8 py-4 text-lg font-semibold shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-200"
                >
                  {loading ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      <span>导入中...</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2">
                      <span>📥</span>
                      <span>导入示例知识库</span>
                    </div>
                  )}
                </button>
              </div>
              
              <div className="card">
                <div className="card-header">
                  <h4 className="font-bold text-gray-800 flex items-center gap-2">
                    <span>📝</span>
                    导入说明
                  </h4>
                </div>
                <div className="card-body">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                          1
                        </div>
                        <div>
                          <div className="font-medium text-gray-800">数据内容</div>
                          <div className="text-sm text-gray-600">包含食堂、图书馆、宿舍、选课等信息</div>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 bg-green-500 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                          2
                        </div>
                        <div>
                          <div className="font-medium text-gray-800">向量化处理</div>
                          <div className="text-sm text-gray-600">每条数据都会自动进行向量化处理</div>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 bg-purple-500 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                          3
                        </div>
                        <div>
                          <div className="font-medium text-gray-800">处理时间</div>
                          <div className="text-sm text-gray-600">导入过程需要几分钟时间</div>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 bg-orange-500 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                          4
                        </div>
                        <div>
                          <div className="font-medium text-gray-800">测试使用</div>
                          <div className="text-sm text-gray-600">导入成功后可在聊天中测试</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
import { supabase, supabaseAdmin, type Database } from './supabase'
import { createEmbedding } from './openai'

const ENABLE_EMBEDDING_FALLBACK = process.env.EMBEDDING_FALLBACK === '1'
const EMBEDDING_DIM = Number(process.env.EMBEDDING_DIM || 1536)

export type ChatSession = Database['public']['Tables']['chat_sessions']['Row']
export type ChatMessage = Database['public']['Tables']['chat_messages']['Row']
export type KnowledgeBase = Database['public']['Tables']['knowledge_base']['Row']

export type SearchResult = {
  id: string
  title: string
  content: string
  similarity: number
  source_type: string
  namespace: string
  tags: string[]
  humor_level: number
  meta: any
}

// Chat Sessions
export async function createChatSession(title?: string): Promise<ChatSession> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert([{ title: title || 'New Chat' }])
    .select()
    .single()

  if (error) throw error
  return data
}

export async function getChatSessions(): Promise<ChatSession[]> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('*')
    .order('updated_at', { ascending: false })

  if (error) throw error
  return data || []
}

export async function getChatSession(id: string): Promise<ChatSession | null> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('*')
    .eq('id', id)
    .single()

  if (error) return null
  return data
}

export async function updateChatSession(
  id: string,
  updates: Partial<Pick<ChatSession, 'title'>>
): Promise<ChatSession> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteChatSession(id: string): Promise<void> {
  const { error } = await supabase
    .from('chat_sessions')
    .delete()
    .eq('id', id)

  if (error) throw error
}

// Chat Messages
export async function createChatMessage(
  sessionId: string,
  role: 'user' | 'assistant',
  content: string
): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('chat_messages')
    .insert([{ session_id: sessionId, role, content }])
    .select()
    .single()

  if (error) throw error
  return data
}

export async function getChatMessages(sessionId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })

  if (error) throw error
  return data || []
}

// Knowledge Base
export async function addKnowledgeEntry(
  title: string,
  content: string,
  options: {
    sourceType?: string
    namespace?: string
    tags?: string[]
    humorLevel?: number
    meta?: any
  } = {}
): Promise<KnowledgeBase> {
  let embedding: number[]
  try {
    embedding = await createEmbedding(content)
  } catch (error: any) {
    if (ENABLE_EMBEDDING_FALLBACK) {
      console.warn(`Embedding service unavailable, using fallback vector (dim=${EMBEDDING_DIM}) for title: ${title}`)
      embedding = new Array(EMBEDDING_DIM).fill(0)
    } else {
      throw error
    }
  }

  const { data, error } = await supabaseAdmin
    .from('knowledge_base')
    .insert([
      {
        title,
        content,
        embedding,
        source_type: options.sourceType || 'manual',
        namespace: options.namespace || 'campus',
        tags: options.tags || [],
        humor_level: options.humorLevel || 2,
        meta: options.meta || {},
      },
    ])
    .select()
    .single()

  if (error) throw error
  return data
}

export async function getKnowledgeEntries(
  limit = 10,
  offset = 0
): Promise<KnowledgeBase[]> {
  const { data, error } = await supabase
    .from('knowledge_base')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) throw error
  return data || []
}

export async function searchKnowledgeBase(
  query: string,
  options: {
    threshold?: number
    limit?: number
    namespace?: string
  } = {}
): Promise<SearchResult[]> {
  const queryEmbedding = await createEmbedding(query)
  const { threshold = 0.78, limit = 5, namespace } = options

  const { data, error } = await supabaseAdmin.rpc('match_documents', {
    query_embedding: queryEmbedding,
    match_threshold: threshold,
    match_count: limit,
    filter_namespace: namespace || null,
  })

  if (error) throw error
  return data || []
}

export async function searchKnowledgeBaseServer(
  query: string,
  options: {
    threshold?: number
    limit?: number
    namespace?: string
  } = {}
): Promise<SearchResult[]> {
  try {
    return await searchKnowledgeBase(query, options)
  } catch (error) {
    console.error('Search error:', error)
    return []
  }
}

export async function deleteKnowledgeEntry(id: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from('knowledge_base')
    .delete()
    .eq('id', id)

  if (error) throw error
}

export async function getKnowledgeStats(): Promise<{
  total: number
  byNamespace: Record<string, number>
  bySourceType: Record<string, number>
}> {
  const { data, error } = await supabase
    .from('knowledge_base')
    .select('namespace, source_type')

  if (error) throw error

  const total = data?.length || 0
  const byNamespace: Record<string, number> = {}
  const bySourceType: Record<string, number> = {}

  data?.forEach((item) => {
    byNamespace[item.namespace] = (byNamespace[item.namespace] || 0) + 1
    bySourceType[item.source_type] = (bySourceType[item.source_type] || 0) + 1
  })

  return { total, byNamespace, bySourceType }
}
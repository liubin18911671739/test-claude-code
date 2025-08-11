import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

// 懒创建，避免在模块导入阶段因缺少环境变量而直接抛错
export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : (null as any)

export const supabaseAdmin = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey)
  : (null as any)

export type Database = {
  public: {
    Tables: {
      chat_sessions: {
        Row: {
          id: string
          title: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          title?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          title?: string
          created_at?: string
          updated_at?: string
        }
      }
      chat_messages: {
        Row: {
          id: string
          session_id: string
          role: 'user' | 'assistant'
          content: string
          created_at: string
        }
        Insert: {
          id?: string
          session_id: string
          role: 'user' | 'assistant'
          content: string
          created_at?: string
        }
        Update: {
          id?: string
          session_id?: string
          role?: 'user' | 'assistant'
          content?: string
          created_at?: string
        }
      }
      knowledge_base: {
        Row: {
          id: string
          title: string
          content: string
          embedding: number[] | null
          source_type: string
          namespace: string
          tags: string[]
          humor_level: number
          meta: any
          created_at: string
        }
        Insert: {
          id?: string
          title: string
          content: string
          embedding?: number[] | null
          source_type?: string
          namespace?: string
          tags?: string[]
          humor_level?: number
          meta?: any
          created_at?: string
        }
        Update: {
          id?: string
          title?: string
          content?: string
          embedding?: number[] | null
          source_type?: string
          namespace?: string
          tags?: string[]
          humor_level?: number
          meta?: any
          created_at?: string
        }
      }
    }
  }
}
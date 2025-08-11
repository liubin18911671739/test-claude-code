import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getKnowledgeStats } from '@/lib/database'

export async function GET() {
  try {
    // Check tables exist and get counts
    const [sessionsResult, messagesResult, knowledgeResult] = await Promise.all([
      supabaseAdmin.from('chat_sessions').select('count'),
      supabaseAdmin.from('chat_messages').select('count'),
      supabaseAdmin.from('knowledge_base').select('count'),
    ])

    // Check for any errors
    const errors = [
      sessionsResult.error,
      messagesResult.error,
      knowledgeResult.error,
    ].filter(Boolean)

    if (errors.length > 0) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Database schema issues detected',
          errors: errors.map((e) => e?.message),
        },
        { status: 500 }
      )
    }

    // Get knowledge base statistics
    const stats = await getKnowledgeStats()

    // Test the match_documents function
    let searchFunctionWorks = false
    try {
      const testEmbedding = new Array(1536).fill(0.1)
      const { error: searchError } = await supabaseAdmin.rpc('match_documents', {
        query_embedding: testEmbedding,
        match_threshold: 0.5,
        match_count: 1,
      })
      searchFunctionWorks = !searchError
    } catch (error) {
      console.warn('Search function test failed:', error)
    }

    return NextResponse.json({
      status: 'success',
      message: 'Database schema is properly configured',
      timestamp: new Date().toISOString(),
      tables: {
        chat_sessions: { exists: true, count: sessionsResult.count || 0 },
        chat_messages: { exists: true, count: messagesResult.count || 0 },
        knowledge_base: { exists: true, count: knowledgeResult.count || 0 },
      },
      functions: {
        match_documents: searchFunctionWorks,
      },
      statistics: stats,
    })
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Database check failed',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
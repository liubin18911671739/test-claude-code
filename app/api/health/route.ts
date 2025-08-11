import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { createEmbedding, createChatCompletion } from '@/lib/openai'

export async function GET() {
  try {
    // Check environment variables
    const requiredEnvVars = [
      'NEXT_PUBLIC_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'DASHSCOPE_API_KEY',
    ]

    const missingEnvVars = requiredEnvVars.filter(
      (envVar) => !process.env[envVar]
    )

    if (missingEnvVars.length > 0) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Missing environment variables',
          missing: missingEnvVars,
        },
        { status: 500 }
      )
    }

    // Check Supabase connection (guard for unconfigured client)
    let databaseStatus: 'ok' | 'error' | 'skipped' = 'ok'
    let databaseError: string | null = null
    try {
      if (!supabase) {
        databaseStatus = 'skipped'
        databaseError = 'Supabase client not configured'
      } else {
        const { error } = await supabase.from('chat_sessions').select('count').limit(1)
        if (error) {
          databaseStatus = 'error'
          databaseError = error.message
        }
      }
    } catch (err) {
      databaseStatus = 'error'
      databaseError = err instanceof Error ? err.message : 'Unknown database error'
    }

    // Check DashScope services
    let embeddingStatus = 'ok'
    let embeddingError = null
    let chatStatus = 'ok'
    let chatError = null

    // Test external services concurrently with shorter timeouts
    const embeddingPromise = (async () => {
      try {
        await Promise.race([
          createEmbedding('test'),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Embedding service timeout')), 2000))
        ])
      } catch (err) {
        embeddingStatus = 'error'
        embeddingError = err instanceof Error ? err.message : 'Unknown embedding error'
      }
    })()

    const chatPromise = (async () => {
      try {
        await Promise.race([
          createChatCompletion([{ role: 'user', content: 'test' }]),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Chat service timeout')), 2000))
        ])
      } catch (err) {
        chatStatus = 'error'
        chatError = err instanceof Error ? err.message : 'Unknown chat error'
      }
    })()

    await Promise.allSettled([embeddingPromise, chatPromise])

    const overallStatus = [databaseStatus, embeddingStatus, chatStatus].every(s => s === 'ok') ? 'healthy' : 'degraded'

    // HTTP 状态策略：
    // - 缺少环境变量 -> 500（已在上方返回）
    // - 数据库异常 -> 503
    // - 其余情况（外部 LLM 降级等）-> 200
    const httpStatus = databaseStatus === 'error' ? 503 : 200

    return NextResponse.json({
      status: overallStatus,
      message: overallStatus === 'healthy' ? 'All systems operational' : 'Some services experiencing issues',
      timestamp: new Date().toISOString(),
      checks: {
        environment: 'ok',
        database: { status: databaseStatus, error: databaseError },
        dashscope_embedding: { status: embeddingStatus, error: embeddingError },
        dashscope_chat: { status: chatStatus, error: chatError },
      },
    }, { status: httpStatus })
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Health check failed',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
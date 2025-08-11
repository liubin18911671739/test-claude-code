import { NextRequest, NextResponse } from 'next/server'
import { vectorizeSingle, vectorizeText, batchVectorize } from '@/lib/vectorizer'
import { getKnowledgeStats } from '@/lib/database'

export async function GET() {
  try {
    const stats = await getKnowledgeStats()
    return NextResponse.json({ stats })
  } catch (error) {
    console.error('Failed to get vectorization stats:', error)
    return NextResponse.json(
      { error: 'Failed to get stats' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, content, options = {} } = body

    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      )
    }

    const result = await vectorizeSingle(title, content, options)

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Content vectorized successfully',
    })
  } catch (error) {
    console.error('Vectorization error:', error)
    return NextResponse.json(
      {
        error: 'Failed to vectorize content',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { items } = body

    if (!Array.isArray(items)) {
      return NextResponse.json(
        { error: 'Items must be an array' },
        { status: 400 }
      )
    }

    const result = await batchVectorize(items)

    return NextResponse.json({
      success: result.success,
      processed: result.processed,
      total: result.total,
      errors: result.errors,
      message: `Processed ${result.processed} out of ${result.total} items`,
    })
  } catch (error) {
    console.error('Batch vectorization error:', error)
    return NextResponse.json(
      {
        error: 'Failed to batch vectorize',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
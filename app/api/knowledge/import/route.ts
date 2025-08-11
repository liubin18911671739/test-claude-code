import { NextResponse } from 'next/server'
import { batchVectorize } from '@/lib/vectorizer'
import path from 'path'
import fs from 'fs'

export async function POST() {
  try {
    // Read sample knowledge data
    const dataPath = path.join(process.cwd(), 'data', 'sample-knowledge.json')
    
    if (!fs.existsSync(dataPath)) {
      return NextResponse.json(
        { error: 'Sample knowledge file not found' },
        { status: 404 }
      )
    }

    const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'))
    
    if (!Array.isArray(data)) {
      return NextResponse.json(
        { error: 'Invalid data format' },
        { status: 400 }
      )
    }

    // Convert data to vectorization format
    const items = data.map((item: any) => ({
      title: item.title || 'Untitled',
      content: item.content || '',
      options: {
        sourceType: item.sourceType || 'manual',
        namespace: item.namespace || 'campus',
        tags: item.tags || [],
        humorLevel: item.humorLevel || 2,
        meta: item.meta || {},
      },
    }))

    // Batch vectorize
    const result = await batchVectorize(items)

    return NextResponse.json({
      success: result.success,
      processed: result.processed,
      total: result.total,
      errors: result.errors,
      message: `Successfully imported ${result.processed} out of ${result.total} entries`,
    })
  } catch (error) {
    console.error('Import error:', error)
    return NextResponse.json(
      {
        error: 'Failed to import knowledge base',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
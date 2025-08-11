import { NextRequest, NextResponse } from 'next/server'
import { addKnowledgeEntry, getKnowledgeEntries, deleteKnowledgeEntry } from '@/lib/database'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '10')
    const offset = parseInt(searchParams.get('offset') || '0')

    const entries = await getKnowledgeEntries(limit, offset)
    return NextResponse.json({ entries })
  } catch (error) {
    console.error('Failed to fetch knowledge entries:', error)
    return NextResponse.json(
      { error: 'Failed to fetch knowledge entries' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, content, sourceType, namespace, tags, humorLevel, meta } = body

    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      )
    }

    const entry = await addKnowledgeEntry(title, content, {
      sourceType,
      namespace,
      tags,
      humorLevel,
      meta,
    })

    return NextResponse.json({ entry })
  } catch (error) {
    console.error('Failed to add knowledge entry:', error)
    return NextResponse.json(
      { 
        error: 'Failed to add knowledge entry',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { error: 'ID parameter is required' },
        { status: 400 }
      )
    }

    await deleteKnowledgeEntry(id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete knowledge entry:', error)
    return NextResponse.json(
      { error: 'Failed to delete knowledge entry' },
      { status: 500 }
    )
  }
}
import { createEmbedding } from './openai'
import { addKnowledgeEntry } from './database'

export interface TextChunk {
  text: string
  startIndex: number
  endIndex: number
}

export interface VectorizationOptions {
  chunkSize?: number
  chunkOverlap?: number
  sourceType?: string
  namespace?: string
  tags?: string[]
  humorLevel?: number
  meta?: any
}

export function chunkText(
  text: string,
  chunkSize = 1000,
  chunkOverlap = 200
): TextChunk[] {
  const chunks: TextChunk[] = []
  const sentences = text.split(/[.!?。！？]\s+/)
  
  let currentChunk = ''
  let startIndex = 0
  
  for (const sentence of sentences) {
    const testChunk = currentChunk + (currentChunk ? ' ' : '') + sentence
    
    if (testChunk.length > chunkSize && currentChunk) {
      // Save current chunk
      chunks.push({
        text: currentChunk.trim(),
        startIndex,
        endIndex: startIndex + currentChunk.length,
      })
      
      // Start new chunk with overlap
      const overlapText = currentChunk.slice(-chunkOverlap)
      currentChunk = overlapText + ' ' + sentence
      startIndex += currentChunk.length - overlapText.length - sentence.length - 1
    } else {
      currentChunk = testChunk
    }
  }
  
  // Add final chunk if it exists
  if (currentChunk.trim()) {
    chunks.push({
      text: currentChunk.trim(),
      startIndex,
      endIndex: startIndex + currentChunk.length,
    })
  }
  
  return chunks
}

export async function vectorizeText(
  title: string,
  content: string,
  options: VectorizationOptions = {}
): Promise<{ success: boolean; chunks: number; error?: string }> {
  try {
    const {
      chunkSize = 1000,
      chunkOverlap = 200,
      sourceType = 'manual',
      namespace = 'campus',
      tags = [],
      humorLevel = 2,
      meta = {},
    } = options

    const chunks = chunkText(content, chunkSize, chunkOverlap)
    
    if (chunks.length === 0) {
      return { success: false, chunks: 0, error: 'No valid chunks generated' }
    }

    // Process chunks in batches to avoid rate limits
    const batchSize = 5
    let processedChunks = 0

    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize)
      const promises = batch.map((chunk, index) =>
        addKnowledgeEntry(
          `${title} - Part ${i + index + 1}`,
          chunk.text,
          {
            sourceType,
            namespace,
            tags,
            humorLevel,
            meta: {
              ...meta,
              chunkIndex: i + index,
              totalChunks: chunks.length,
              startIndex: chunk.startIndex,
              endIndex: chunk.endIndex,
            },
          }
        )
      )

      await Promise.all(promises)
      processedChunks += batch.length
    }

    return {
      success: true,
      chunks: processedChunks,
    }
  } catch (error) {
    console.error('Vectorization error:', error)
    return {
      success: false,
      chunks: 0,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

export async function vectorizeSingle(
  title: string,
  content: string,
  options: VectorizationOptions = {}
): Promise<{ success: boolean; error?: string }> {
  try {
    await addKnowledgeEntry(title, content, options)
    return { success: true }
  } catch (error) {
    console.error('Single vectorization error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

export async function batchVectorize(
  items: Array<{
    title: string
    content: string
    options?: VectorizationOptions
  }>
): Promise<{
  success: boolean
  processed: number
  total: number
  errors: string[]
}> {
  const total = items.length
  let processed = 0
  const errors: string[] = []

  for (const item of items) {
    try {
      const result = await vectorizeText(item.title, item.content, item.options)
      if (result.success) {
        processed++
      } else {
        errors.push(`${item.title}: ${result.error}`)
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error'
      errors.push(`${item.title}: ${errorMsg}`)
    }
  }

  return {
    success: processed > 0,
    processed,
    total,
    errors,
  }
}
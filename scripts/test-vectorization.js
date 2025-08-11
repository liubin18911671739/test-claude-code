const axios = require('axios')
const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const dashscopeApiKey = process.env.DASHSCOPE_API_KEY
const embeddingModel = process.env.DASHSCOPE_EMBED_MODEL || 'text-embedding-v1'
const enableEmbeddingFallback = process.env.EMBEDDING_FALLBACK === '1'
const embeddingDim = Number(process.env.EMBEDDING_DIM || 1536)
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!dashscopeApiKey || !supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing environment variables')
  console.log('Please check your .env.local file for:')
  console.log('- DASHSCOPE_API_KEY')
  console.log('- NEXT_PUBLIC_SUPABASE_URL')
  console.log('- SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

// Setup axios with proxy if needed
let axiosConfig = {
  timeout: 60000,
  headers: {
    'Authorization': `Bearer ${dashscopeApiKey}`,
    'Content-Type': 'application/json',
  },
}

if (process.env.HTTP_PROXY || process.env.HTTPS_PROXY) {
  try {
    const { HttpsProxyAgent } = require('https-proxy-agent')
    const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY
    axiosConfig.httpsAgent = new HttpsProxyAgent(proxyUrl)
    console.log(`📡 Using proxy: ${proxyUrl}`)
  } catch (err) {
    console.log('⚠️  Proxy configuration failed, proceeding without proxy')
  }
}

const dashscopeClient = axios.create(axiosConfig)
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const DASHSCOPE_BASE_URL = 'https://dashscope.aliyuncs.com/api/v1'

async function getEmbedding(text) {
  try {
    const response = await dashscopeClient.post(
      `${DASHSCOPE_BASE_URL}/services/embeddings/text-embedding/text-embedding`,
      {
        model: embeddingModel,
        input: { texts: [text] },
      }
    )
    if (!response.data.output || !response.data.output.embeddings) {
      throw new Error('Invalid embedding response format')
    }
    return response.data.output.embeddings[0].embedding
  } catch (error) {
    if (enableEmbeddingFallback) {
      console.warn(`⚠️  Embedding request failed, using fallback vector (${embeddingDim} dims)`)
      return new Array(embeddingDim).fill(0)
    }
    throw error
  }
}

async function testVectorization() {
  console.log('🧪 Testing vectorization pipeline...\n')

  try {
    // Step 1: Test DashScope embeddings
    console.log('1. Testing DashScope embeddings...')
    const testText = '这是一个测试文本，用于验证向量化功能是否正常工作。'
    
    const embedding = await getEmbedding(testText)
    console.log(`✅ Generated embedding with ${embedding.length} dimensions`)

    // Step 2: Test saving to database
    console.log('\n2. Testing database insertion...')
    const { data: insertData, error: insertError } = await supabase
      .from('knowledge_base')
      .insert([
        {
          title: '测试向量化条目',
          content: testText,
          embedding: embedding,
          source_type: 'manual',
          namespace: 'test',
          tags: ['测试', '向量化'],
          humor_level: 1,
          meta: { test: true, timestamp: new Date().toISOString() },
        },
      ])
      .select()

    if (insertError) {
      console.error('❌ Database insertion failed:', insertError.message)
      return
    }
    console.log('✅ Successfully saved to database')
    
    const testEntryId = insertData[0].id
    console.log(`   Entry ID: ${testEntryId}`)

    // Step 3: Test vector search
    console.log('\n3. Testing vector search...')
    const searchQuery = '测试向量化'
    const queryEmbedding = await getEmbedding(searchQuery)

    const { data: searchResults, error: searchError } = await supabase
      .rpc('match_documents', {
        query_embedding: queryEmbedding,
        match_threshold: 0.1,
        match_count: 5,
      })

    if (searchError) {
      console.error('❌ Vector search failed:', searchError.message)
      return
    }

    console.log(`✅ Search returned ${searchResults.length} results`)
    if (searchResults.length > 0) {
      const topResult = searchResults[0]
      console.log(`   Top result: "${topResult.title}" (similarity: ${topResult.similarity.toFixed(3)})`)
    }

    // Step 4: Test chat completion
    console.log('\n4. Testing DashScope chat completion...')
    const chatResponse = await dashscopeClient.post(
      `${DASHSCOPE_BASE_URL}/services/aigc/text-generation/generation`,
      {
        model: 'qwen-turbo',
        input: {
          messages: [
            {
              role: 'system',
              content: '你是一个友善的校园助手。请简短回答用户问题。',
            },
            {
              role: 'user',
              content: '你好，测试一下聊天功能。',
            },
          ]
        },
        parameters: {
          temperature: 0.7,
          max_tokens: 100,
          top_p: 0.8,
          result_format: 'message'
        }
      }
    )

    if (!chatResponse.data.output || !chatResponse.data.output.choices) {
      throw new Error('Invalid chat completion response format')
    }

    const chatMessage = chatResponse.data.output.choices[0]?.message?.content
    console.log('✅ Chat completion successful')
    console.log(`   Response: ${chatMessage}`)

    // Step 5: Cleanup test data
    console.log('\n5. Cleaning up test data...')
    const { error: deleteError } = await supabase
      .from('knowledge_base')
      .delete()
      .eq('id', testEntryId)

    if (deleteError) {
      console.error('⚠️  Failed to cleanup test data:', deleteError.message)
    } else {
      console.log('✅ Test data cleaned up')
    }

    console.log('\n🎉 Vectorization test completed successfully!')
    console.log('\n📋 All systems are working:')
    console.log('✅ DashScope embeddings')
    console.log('✅ Database operations')
    console.log('✅ Vector search')
    console.log('✅ Chat completions')

  } catch (error) {
    console.error('❌ Vectorization test failed:', error.response?.data || error.message)
    console.log('\n🔧 Troubleshooting tips:')
    console.log('- Check your DashScope API key')
    console.log('- Verify internet connection')
    console.log('- Ensure Supabase database is set up correctly')
    console.log('- Check if proxy settings are correct')
    console.log('- Verify DashScope API access permissions')
    process.exit(1)
  }
}

testVectorization()
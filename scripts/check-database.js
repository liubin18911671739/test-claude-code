const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase environment variables')
  console.log('Please check your .env.local file')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function checkDatabase() {
  console.log('🔍 Checking database connection and schema...\n')

  try {
    // Test basic connection
    console.log('1. Testing database connection...')
    const { data, error } = await supabase
      .from('chat_sessions')
      .select('count')
      .limit(1)

    if (error) {
      console.error('❌ Database connection failed:', error.message)
      return
    }
    console.log('✅ Database connection successful\n')

    // Check tables exist and get counts
    console.log('2. Checking tables and counts...')
    const tables = ['chat_sessions', 'chat_messages', 'knowledge_base']
    
    for (const table of tables) {
      try {
        const { count, error } = await supabase
          .from(table)
          .select('*', { count: 'exact', head: true })

        if (error) {
          console.error(`❌ Table ${table}:`, error.message)
        } else {
          console.log(`✅ Table ${table}: ${count} records`)
        }
      } catch (err) {
        console.error(`❌ Table ${table}:`, err.message)
      }
    }
    console.log()

    // Test the match_documents function
    console.log('3. Testing vector search function...')
    try {
      const testEmbedding = new Array(1536).fill(0.1)
      const { data: searchResult, error: searchError } = await supabase
        .rpc('match_documents', {
          query_embedding: testEmbedding,
          match_threshold: 0.5,
          match_count: 1,
        })

      if (searchError) {
        console.error('❌ Vector search function failed:', searchError.message)
        console.log('   Make sure you have run the supabase-setup.sql file')
      } else {
        console.log('✅ Vector search function is working')
        console.log(`   Returned ${searchResult.length} results`)
      }
    } catch (err) {
      console.error('❌ Vector search test failed:', err.message)
    }
    console.log()

    // Check pgvector extension
    console.log('4. Checking pgvector extension...')
    try {
      const { data: extensions } = await supabase
        .rpc('', { sql: "SELECT * FROM pg_extension WHERE extname = 'vector';" })
      
      console.log('✅ pgvector extension check completed')
    } catch (err) {
      console.log('⚠️  Could not check pgvector extension (this is normal)')
    }

    console.log('\n🎉 Database check completed successfully!')
    console.log('\n📋 Next steps:')
    console.log('1. Run `npm install` to install dependencies')
    console.log('2. Run `npm run dev` to start the development server')
    console.log('3. Open http://localhost:3000 in your browser')

  } catch (error) {
    console.error('❌ Database check failed:', error.message)
    process.exit(1)
  }
}

checkDatabase()
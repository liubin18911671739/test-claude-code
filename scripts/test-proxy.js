require('dotenv').config({ path: '.env.local' })

async function testProxy() {
  console.log('🌐 Testing proxy configuration...\n')

  // Check proxy environment variables
  const httpProxy = process.env.HTTP_PROXY
  const httpsProxy = process.env.HTTPS_PROXY
  
  if (!httpProxy && !httpsProxy) {
    console.log('ℹ️  No proxy configuration found')
    console.log('If you need to use a proxy, set these environment variables:')
    console.log('- HTTP_PROXY=http://your-proxy:port')
    console.log('- HTTPS_PROXY=https://your-proxy:port')
    return
  }

  console.log('📋 Proxy configuration:')
  if (httpProxy) console.log(`   HTTP_PROXY: ${httpProxy}`)
  if (httpsProxy) console.log(`   HTTPS_PROXY: ${httpsProxy}`)
  console.log()

  // Test with a simple HTTP request
  try {
    console.log('🔍 Testing proxy connection...')
    
    const https = require('https')
    const url = require('url')
    
    let agent
    const proxyUrl = httpsProxy || httpProxy
    
    if (proxyUrl) {
      try {
        const { HttpsProxyAgent } = require('https-proxy-agent')
        agent = new HttpsProxyAgent(proxyUrl)
        console.log('✅ Proxy agent created successfully')
      } catch (err) {
        console.error('❌ Failed to create proxy agent:', err.message)
        console.log('Make sure to install https-proxy-agent:')
        console.log('npm install https-proxy-agent')
        return
      }
    }

    // Test connection to DashScope API
    console.log('\n🧪 Testing connection to DashScope API through proxy...')
    
    const options = {
      hostname: 'dashscope.aliyuncs.com',
      port: 443,
      path: '/api/v1/services/aigc/text-generation/generation',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.DASHSCOPE_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Campus-RAG-Bot/1.0',
      },
      agent: agent,
    }

    const req = https.request(options, (res) => {
      console.log(`✅ Connection successful: ${res.statusCode} ${res.statusMessage}`)
      
      let data = ''
      res.on('data', (chunk) => {
        data += chunk
      })
      
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data)
          if (parsed.output || parsed.error || res.statusCode === 200) {
            console.log('   DashScope API is accessible')
            console.log('\n🎉 Proxy test completed successfully!')
          }
        } catch (err) {
          console.log('⚠️  Response received but could not parse JSON')
        }
      })
    })

    req.on('error', (err) => {
      console.error('❌ Proxy test failed:', err.message)
      console.log('\n🔧 Troubleshooting tips:')
      console.log('- Check proxy URL format: http://host:port')
      console.log('- Verify proxy server is accessible')
      console.log('- Check firewall settings')
      console.log('- Try without proxy first')
    })

    req.setTimeout(10000, () => {
      console.error('❌ Request timeout')
      req.destroy()
    })

    req.end()

  } catch (error) {
    console.error('❌ Proxy test failed:', error.message)
  }
}

testProxy()
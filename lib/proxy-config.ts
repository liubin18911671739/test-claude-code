export interface ProxyConfig {
  httpProxy?: string
  httpsProxy?: string
  enabled: boolean
}

export function getProxyConfig(): ProxyConfig {
  return {
    httpProxy: process.env.HTTP_PROXY,
    httpsProxy: process.env.HTTPS_PROXY,
    enabled: !!(process.env.HTTP_PROXY || process.env.HTTPS_PROXY),
  }
}

export function createProxyAgent(): any {
  const config = getProxyConfig()
  
  if (!config.enabled) {
    return undefined
  }

  try {
    const { HttpsProxyAgent } = require('https-proxy-agent')
    const proxyUrl = config.httpsProxy || config.httpProxy
    return new HttpsProxyAgent(proxyUrl)
  } catch (error) {
    console.warn('Failed to create proxy agent:', error)
    return undefined
  }
}
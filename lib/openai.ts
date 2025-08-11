import axios, { AxiosResponse } from 'axios'

// DashScope API 配置
const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY
const DASHSCOPE_BASE_URL = 'https://dashscope.aliyuncs.com/api/v1'
const EMBEDDING_MODEL = process.env.DASHSCOPE_EMBED_MODEL || 'text-embedding-v1'
const CHAT_MODEL = process.env.DASHSCOPE_CHAT_MODEL || 'qwen-turbo'
const EMBEDDING_DIM = Number(process.env.EMBEDDING_DIM || 1536)
const ENABLE_EMBEDDING_FALLBACK = process.env.EMBEDDING_FALLBACK === '1'

// 配置代理
let axiosConfig: any = {
  timeout: 60000,
  headers: {
    'Authorization': `Bearer ${DASHSCOPE_API_KEY || ''}`,
    'Content-Type': 'application/json',
  },
}

const proxyConfig = process.env.HTTP_PROXY || process.env.HTTPS_PROXY
if (proxyConfig) {
  try {
    const { HttpsProxyAgent } = require('https-proxy-agent')
    axiosConfig.httpsAgent = new HttpsProxyAgent(proxyConfig)
    console.log(`Using proxy: ${proxyConfig}`)
  } catch (err) {
    console.warn('Failed to create proxy agent:', err)
  }
}

const dashscopeClient = axios.create(axiosConfig)

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Circuit breaker for DashScope service
class CircuitBreaker {
  private static failures = 0
  private static lastFailureTime = 0
  private static consecutive503Failures = 0
  private static readonly FAILURE_THRESHOLD = 3 // Reduced from 5 for faster response
  private static readonly RESET_TIMEOUT = 30000 // Reduced from 1 minute to 30 seconds
  private static readonly PERSISTENT_OUTAGE_THRESHOLD = 10 // After 10 failures, assume extended outage
  private static readonly EXTENDED_RESET_TIMEOUT = 300000 // 5 minutes for extended outages

  static isOpen(): boolean {
    const now = Date.now()
    if (this.failures >= this.FAILURE_THRESHOLD) {
      const isExtendedOutage = this.failures >= this.PERSISTENT_OUTAGE_THRESHOLD
      const resetTimeout = isExtendedOutage ? this.EXTENDED_RESET_TIMEOUT : this.RESET_TIMEOUT
      
      if (now - this.lastFailureTime > resetTimeout) {
        // Reset circuit breaker
        console.log(`Circuit breaker reset after ${isExtendedOutage ? '5 minutes' : '30 seconds'} - attempting to reconnect to DashScope`)
        this.failures = Math.max(0, this.failures - 2) // Gradual recovery
        this.consecutive503Failures = 0
        return false
      }
      return true
    }
    return false
  }

  static recordFailure(is503Error: boolean = false): void {
    this.failures++
    this.lastFailureTime = Date.now()
    
    if (is503Error) {
      this.consecutive503Failures++
    }
    
    if (this.failures === this.FAILURE_THRESHOLD) {
      console.warn(`Circuit breaker opened - DashScope service appears to be down (${this.failures} failures, ${this.consecutive503Failures} 503s)`)
    } else if (this.failures === this.PERSISTENT_OUTAGE_THRESHOLD) {
      console.warn(`Extended outage detected - switching to 5-minute reset intervals (${this.failures} total failures)`)
    }
  }

  static recordSuccess(): void {
    if (this.failures > 0) {
      console.log(`DashScope service recovered - resetting circuit breaker (was ${this.failures} failures)`)
      this.failures = 0
      this.consecutive503Failures = 0
    }
  }

  static getStatus(): { failures: number, isOpen: boolean, nextRetryIn?: number } {
    const isOpen = this.isOpen()
    let nextRetryIn: number | undefined
    
    if (isOpen) {
      const now = Date.now()
      const isExtendedOutage = this.failures >= this.PERSISTENT_OUTAGE_THRESHOLD
      const resetTimeout = isExtendedOutage ? this.EXTENDED_RESET_TIMEOUT : this.RESET_TIMEOUT
      nextRetryIn = Math.max(0, resetTimeout - (now - this.lastFailureTime))
    }
    
    return { failures: this.failures, isOpen, nextRetryIn }
  }
}

async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  retries: number = 3,
  baseDelay: number = 1000,
  serviceName: string = 'API'
): Promise<T> {
  // Check circuit breaker
  if (CircuitBreaker.isOpen()) {
    throw new Error(`${serviceName} circuit breaker is open - service appears to be down`)
  }

  let lastError: any
  for (let i = 0; i < retries; i++) {
    try {
      const result = await fn()
      CircuitBreaker.recordSuccess()
      return result
    } catch (error: any) {
      lastError = error
      const isLastRetry = i === retries - 1
      const isRetryableError = error.response?.status === 503 || 
                              error.response?.status === 502 || 
                              error.response?.status === 504 ||
                              error.code === 'ECONNRESET' ||
                              error.code === 'ETIMEDOUT'

      if (isLastRetry || !isRetryableError) {
        if (isRetryableError) {
          const is503Error = error.response?.status === 503
          CircuitBreaker.recordFailure(is503Error)
        }
        throw error
      }

      // Progressive delay: longer delays for service outages
      const is503Error = error.response?.status === 503
      const multiplier = is503Error ? 3 : 2 // Longer delays for 503 errors
      const jitter = Math.random() * 1000
      const delay = baseDelay * Math.pow(multiplier, i) + jitter

      console.warn(`${serviceName} request failed (attempt ${i + 1}/${retries}), retrying in ${Math.round(delay)}ms:`, {
        status: error.response?.status,
        code: error.code,
        message: error.message
      })
      await sleep(delay)
    }
  }

  const is503Error = lastError?.response?.status === 503
  CircuitBreaker.recordFailure(is503Error)
  throw lastError
}

export async function createEmbedding(text: string): Promise<number[]> {
  try {
    if (ENABLE_EMBEDDING_FALLBACK) {
      return Array.from({ length: EMBEDDING_DIM }, () => 0)
    }
    const response: AxiosResponse = await retryWithBackoff(
      () => dashscopeClient.post(
        `${DASHSCOPE_BASE_URL}/services/embeddings/text-embedding/text-embedding`,
        {
          model: EMBEDDING_MODEL,
          input: {
            texts: [text]
          }
        }
      ),
      3,
      2000, // Increased base delay for embedding requests
      'DashScope Embedding'
    )

    if (response.data.output && response.data.output.embeddings && response.data.output.embeddings.length > 0) {
      return response.data.output.embeddings[0].embedding
    } else {
      throw new Error('Invalid embedding response format')
    }
  } catch (error: any) {
    console.error('Error creating embedding:', error.response?.data || error.message)
    if (ENABLE_EMBEDDING_FALLBACK) {
      console.warn(`Embedding fallback enabled - returning placeholder vector of dim ${EMBEDDING_DIM}`)
      return Array.from({ length: EMBEDDING_DIM }, () => 0)
    }
    throw new Error(`Failed to create embedding: ${error.response?.data?.message || error.message}`)
  }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export async function createChatCompletion(
  messages: ChatMessage[],
  stream = false
): Promise<any> {
  try {
    const response: AxiosResponse = await retryWithBackoff(
      () => dashscopeClient.post(
        `${DASHSCOPE_BASE_URL}/services/aigc/text-generation/generation`,
        {
          model: CHAT_MODEL,
          input: {
            messages: messages
          },
          parameters: {
            temperature: 0.7,
            max_tokens: 1000,
            top_p: 0.8,
            result_format: 'message'
          }
        }
      ),
      3,
      2000, // Increased base delay for chat completion
      'DashScope Chat'
    )

    if (response.data.output && response.data.output.choices && response.data.output.choices.length > 0) {
      return {
        choices: [{
          message: {
            content: response.data.output.choices[0].message.content,
            role: 'assistant'
          }
        }]
      }
    } else {
      throw new Error('Invalid chat completion response format')
    }
  } catch (error: any) {
    console.error('Error creating chat completion:', error.response?.data || error.message)
    throw new Error(`Failed to create chat completion: ${error.response?.data?.message || error.message}`)
  }
}

// 兼容性导出
// Offline mode detection and management
export class OfflineMode {
  private static isOffline = false
  private static offlineStartTime = 0

  static checkAndUpdateOfflineStatus(): boolean {
    const status = CircuitBreaker.getStatus()
    const wasOffline = this.isOffline
    
    if (status.isOpen && !this.isOffline) {
      // Just went offline
      this.isOffline = true
      this.offlineStartTime = Date.now()
      console.log('🔌 DashScope services offline - entering fallback mode')
    } else if (!status.isOpen && this.isOffline) {
      // Just came back online
      const offlineDuration = Date.now() - this.offlineStartTime
      console.log(`🟢 DashScope services back online after ${Math.round(offlineDuration / 1000)}s offline`)
      this.isOffline = false
      this.offlineStartTime = 0
    }
    
    return this.isOffline
  }

  static getOfflineStatus(): { isOffline: boolean, durationMs?: number, nextRetryIn?: number } {
    const status = CircuitBreaker.getStatus()
    return {
      isOffline: this.isOffline,
      durationMs: this.isOffline ? Date.now() - this.offlineStartTime : undefined,
      nextRetryIn: status.nextRetryIn
    }
  }

  static forceOffline(): void {
    this.isOffline = true
    this.offlineStartTime = Date.now()
    console.log('🔌 Manually entered offline mode')
  }

  static forceOnline(): void {
    this.isOffline = false
    this.offlineStartTime = 0
    console.log('🟢 Manually exited offline mode')
  }
}

export default {
  createEmbedding,
  createChatCompletion,
  CircuitBreaker,
  OfflineMode,
}
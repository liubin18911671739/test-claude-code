import { NextRequest, NextResponse } from 'next/server'
import { createChatMessage, searchKnowledgeBaseServer } from '@/lib/database'
import { createChatCompletion, ChatMessage, OfflineMode } from '@/lib/openai'

const CAMPUS_SYSTEM_PROMPT = `你是一个校园搞笑咨询官，专门为学生提供校园生活相关的帮助和建议。

核心准则：
1. 优先基于提供的参考信息回答问题，确保信息准确性
2. 保持幽默友善的语调，适度使用校园梗和轻松的表达方式
3. 避免不当玩笑、冒犯性内容或敏感话题
4. 当信息不足时，明确告知并建议联系相关部门或查看官方渠道
5. 回答要精炼实用，重点解决学生的实际问题

回答格式：
- 简洁明了地回答问题
- 如有引用信息，在相关内容后用[1][2]等标注
- 适当添加友好的校园风格用语
- 必要时提供进一步查询的建议`

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { message, sessionId } = body

    if (!message || !sessionId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Save user message
    await createChatMessage(sessionId, 'user', message)

    // Check if we're in offline mode - skip expensive operations if so
    const isOffline = OfflineMode.checkAndUpdateOfflineStatus()
    const offlineStatus = OfflineMode.getOfflineStatus()

    // Search knowledge base with fallback - skip if offline
    let relevantDocs: any[] = []
    let searchFailure = false
    
    if (!isOffline) {
      try {
        relevantDocs = await searchKnowledgeBaseServer(message, {
          threshold: 0.7,
          limit: 5,
        })
      } catch (error: any) {
        searchFailure = true
        const isCircuitBreakerError = error.message.includes('circuit breaker')
        const is503Error = error.message.includes('503')
        
        console.warn('Knowledge base search failed, continuing without RAG:', {
          error: error.message,
          status: error.response?.status,
          circuitBreaker: isCircuitBreakerError,
          is503: is503Error
        })
        
        // If it's a circuit breaker error, we know the service is down
        if (isCircuitBreakerError || is503Error) {
          console.log('DashScope embedding service unavailable - chat will work without knowledge base context')
        }
        
        relevantDocs = []
      }
    } else {
      console.log('Offline mode active - skipping knowledge base search')
    }

    // Prepare context from relevant documents
    let context = ''
    if (relevantDocs.length > 0) {
      context = '参考信息：\\n\\n'
      relevantDocs.forEach((doc, index) => {
        context += `[${index + 1}] ${doc.title}\\n${doc.content}\\n\\n`
      })
      context += '\\n请基于以上参考信息回答用户问题。如果参考信息不足，请明确说明。\\n\\n'
    }

    // Create fallback response when AI service is unavailable
    let aiResponse = ''
    let serviceUnavailable = false
    
    // If offline, skip AI call entirely and go straight to fallback
    if (isOffline) {
      console.log(`Offline mode: providing immediate fallback response (offline for ${Math.round((offlineStatus.durationMs || 0) / 1000)}s)`)
      serviceUnavailable = true
    } else {
      try {
        // Create messages for DashScope
        const messages: ChatMessage[] = [
          {
            role: 'system',
            content: CAMPUS_SYSTEM_PROMPT + (context ? `\\n\\n${context}` : ''),
          },
          {
            role: 'user',
            content: message,
          },
        ]

        // Get AI response
        const completion = await createChatCompletion(messages)
        aiResponse = completion.choices[0]?.message?.content || '抱歉，我暂时无法回答这个问题。'
      } catch (error: any) {
        serviceUnavailable = true
        const is503Error = error.message.includes('503') || error.response?.status === 503
        const isCircuitBreakerError = error.message.includes('circuit breaker')
        const errorDetails = {
          message: error.message,
          status: error.response?.status,
          code: error.code,
          circuitBreaker: isCircuitBreakerError
        }
        
        if (isCircuitBreakerError) {
          console.warn('DashScope chat service circuit breaker open, using fallback:', errorDetails)
        } else if (is503Error) {
          console.warn('DashScope service temporarily unavailable (503), using fallback:', errorDetails)
        } else {
          console.warn('AI service error, providing fallback response:', errorDetails)
        }
      }
    }
    
    // Provide intelligent fallback responses when service is unavailable
    if (serviceUnavailable) {
      const lowerMessage = message.toLowerCase()
      const isCircuitBreakerOpen = isOffline
      const nextRetryIn = offlineStatus.nextRetryIn
      
      if (lowerMessage.includes('食堂') || lowerMessage.includes('吃饭') || lowerMessage.includes('餐厅')) {
        aiResponse = '🍽️ 抱歉，AI服务暂时不可用。关于食堂的问题，建议您：\\n\\n1. 查看学校官网的餐饮服务页面\\n2. 关注学校食堂的微信公众号\\n3. 直接前往食堂查看营业时间和菜单\\n\\n一般来说，食堂营业时间通常是：早餐 6:30-9:00，午餐 11:00-13:30，晚餐 17:00-19:30。'
      } else if (lowerMessage.includes('图书馆') || lowerMessage.includes('借书') || lowerMessage.includes('自习')) {
        aiResponse = '📚 抱歉，AI服务暂时不可用。关于图书馆的问题，建议您：\\n\\n1. 访问学校图书馆官网查询详细信息\\n2. 拨打图书馆服务电话咨询\\n3. 直接前往图书馆咨询台\\n\\n图书馆通常的开放时间是：周一至周日 6:00-23:00，24小时自习室需要刷学生卡进入。'
      } else if (lowerMessage.includes('宿舍') || lowerMessage.includes('住宿')) {
        aiResponse = '🏠 抱歉，AI服务暂时不可用。关于宿舍的问题，建议您：\\n\\n1. 联系宿舍管理员或宿管阿姨\\n2. 查看学生手册中的宿舍管理规定\\n3. 前往学生事务中心咨询\\n\\n请注意宿舍晚归时间一般为23:00，超时需要登记。'
      } else if (lowerMessage.includes('选课') || lowerMessage.includes('课程')) {
        aiResponse = '📖 抱歉，AI服务暂时不可用。关于选课的问题，建议您：\\n\\n1. 登录教务系统查看选课信息\\n2. 联系教务处或学院教务老师\\n3. 查看选课通知和课程安排\\n\\n选课系统一般在每学期第1-2周开放，记得及时关注通知！'
      } else {
        let errorMsg = ''
        if (isCircuitBreakerOpen && nextRetryIn) {
          const retryInMinutes = Math.ceil(nextRetryIn / 60000)
          errorMsg = `🤖 AI服务当前离线（检测到持续故障）。系统将在${retryInMinutes}分钟后自动重试连接。\\n\\n请尝试：\\n1. 稍后重新提问\\n2. 联系相关部门获取准确信息\\n3. 查看学校官网或学生手册\\n4. 咨询辅导员或班主任\\n\\n我们正在努力恢复服务！ 🙏`
        } else if (isOffline) {
          const offlineMinutes = Math.ceil((offlineStatus.durationMs || 0) / 60000)
          errorMsg = `🤖 AI服务离线模式（已离线${offlineMinutes}分钟）。请尝试：\\n\\n1. 稍后重新提问\\n2. 联系相关部门获取准确信息\\n3. 查看学校官网或学生手册\\n4. 咨询辅导员或班主任\\n\\n服务恢复后我将为您提供更好的帮助！ 🙏`
        } else {
          errorMsg = '🤖 抱歉，AI服务暂时不可用，无法为您提供智能回答。请尝试：\\n\\n1. 联系相关部门获取准确信息\\n2. 查看学校官网或学生手册\\n3. 咨询辅导员或班主任\\n4. 稍后再试，服务恢复后我将为您提供更好的帮助\\n\\n感谢您的理解！ 🙏'
        }
        aiResponse = errorMsg
      }
    }

    // Save AI response
    await createChatMessage(sessionId, 'assistant', aiResponse)

    return NextResponse.json({
      message: aiResponse,
      relevantDocs: relevantDocs.map((doc) => ({
        id: doc.id,
        title: doc.title,
        content: doc.content.substring(0, 200) + '...',
        similarity: Math.round(doc.similarity * 100) / 100,
        tags: doc.tags,
      })),
      fallbackMode: serviceUnavailable,
      serviceStatus: serviceUnavailable ? 'unavailable' : 'available',
      offlineStatus: isOffline ? {
        isOffline: true,
        durationMs: offlineStatus.durationMs,
        nextRetryInMs: offlineStatus.nextRetryIn
      } : { isOffline: false },
    })
  } catch (error) {
    console.error('Chat error:', error)
    return NextResponse.json(
      { 
        error: 'Failed to process chat message',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
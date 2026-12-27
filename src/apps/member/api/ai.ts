import { post } from '../../../shared/api/http'
import type { StorefrontProduct } from '../../storefront/types'

export type AiChatIntent = 'MEMBER_PROFILE' | 'PRODUCT_SEARCH' | 'PRODUCT_DETAIL' | 'GENERAL_CHAT' | 'FALLBACK'

export interface AiChatResponse {
  conversationId: string
  intent: AiChatIntent
  answer: string
  products: StorefrontProduct[]
}

export function sendAiMessageApi(conversationId: string, message: string) {
  return post<AiChatResponse>('/member/ai/chat', { conversationId, message }, { timeout: 45000 })
}

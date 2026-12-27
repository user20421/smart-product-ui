import { del, post } from '../../../shared/api/http'
import type { StorefrontProduct } from '../../storefront/types'
import type { OrderAfterSaleStatus, OrderStatus } from '../types/order'

export type AiChatIntent = 'MEMBER_PROFILE' | 'PRODUCT_SEARCH' | 'PRODUCT_DETAIL' | 'ORDER_SEARCH' | 'ORDER_DETAIL' | 'NO_ACTION' | 'MULTIPLE_INTENT' | 'GENERAL_CHAT' | 'FALLBACK'

export interface AiOrderSummary {
  id: string
  orderNo: string
  status: OrderStatus
  totalQuantity: number
  totalAmount: number
  createdAt: string
  carrier: string | null
  trackingNo: string | null
  shippedAt: string | null
  afterSaleStatus: OrderAfterSaleStatus
  itemSummary: string
}

export interface AiChatResponse {
  conversationId: string
  intent: AiChatIntent
  answer: string
  products: StorefrontProduct[]
  orders: AiOrderSummary[]
  truncated: boolean
  viewAllUrl: string | null
}

export function sendAiMessageApi(conversationId: string, message: string) {
  return post<AiChatResponse>('/member/ai/chat', { conversationId, message }, { timeout: 65000 })
}

export function clearAiConversationApi(conversationId: string) {
  return del<void>(`/member/ai/conversations/${encodeURIComponent(conversationId)}`, { timeout: 3000 })
}

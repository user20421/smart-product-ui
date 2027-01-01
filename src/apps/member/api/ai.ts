import { del, get, post } from '../../../shared/api/http'
import type { StorefrontProduct } from '../../storefront/types'
import type { OrderStatus } from '../types/order'

export type AiChatIntent = 'PRODUCT_SEARCH' | 'PRODUCT_DETAIL' | 'ORDER_SEARCH' | 'CART_ADD_PREVIEW' | 'NO_ACTION' | 'GUIDE' | 'MULTIPLE_INTENT' | 'GENERAL_CHAT' | 'AI_UNAVAILABLE' | 'FALLBACK'
export type AiActionStatus = 'PENDING' | 'EXECUTING' | 'SUCCEEDED' | 'FAILED' | 'UNKNOWN' | 'CANCELLED' | 'EXPIRED'

export interface AiOrderSummary {
  id: string
  orderNo: string
  status: OrderStatus
  totalQuantity: number
  totalAmount: number
  createdAt: string
  itemSummary: string
}

export interface AiCartAction {
  actionId: string
  conversationId: string
  status: AiActionStatus
  message: string
  added: boolean | null
  productId: string
  skuId: string
  productName: string
  skuName: string
  quantity: number
  unitPrice: number
  totalPrice: number
  expiresAt: string
}

export interface AiChatResponse {
  conversationId: string
  intent: AiChatIntent
  answer: string
  products: StorefrontProduct[]
  orders: AiOrderSummary[]
  truncated: boolean
  viewAllUrl: string | null
  action: AiCartAction | null
}

export function sendAiMessageApi(conversationId: string, message: string) {
  return post<AiChatResponse>('/member/ai/chat', { conversationId, message }, { timeout: 65000 })
}

export function getCurrentAiActionApi(conversationId: string) {
  return get<AiCartAction | null>('/member/ai/actions/current', { conversationId })
}

export function confirmAiActionApi(actionId: string, conversationId: string) {
  return post<AiCartAction>(`/member/ai/actions/${encodeURIComponent(actionId)}/confirm`, { conversationId })
}

export function refreshAiActionApi(actionId: string, conversationId: string) {
  return post<AiCartAction>(`/member/ai/actions/${encodeURIComponent(actionId)}/refresh`, { conversationId })
}

export function cancelAiActionApi(actionId: string, conversationId: string) {
  return post<AiCartAction>(`/member/ai/actions/${encodeURIComponent(actionId)}/cancel`, { conversationId })
}

export function clearAiConversationApi(conversationId: string) {
  return del<void>(`/member/ai/conversations/${encodeURIComponent(conversationId)}`, { timeout: 3000 })
}

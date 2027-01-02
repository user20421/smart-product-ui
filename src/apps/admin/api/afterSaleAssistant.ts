import { get, post, put } from '../../../shared/api/http'

export type AssistantMode = 'REVIEW_ONLY' | 'AUTO' | 'DISABLED'
export type ReviewDecision = 'APPROVE' | 'REJECT' | 'MANUAL' | 'NONE'

export interface AssistantSettings {
  id: string
  mode: AssistantMode
  autoApproveMaxAmount: number
  afterSaleMaxAgeDays: number
  autoRejectEnabled: boolean
  version: number
  updatedAt: string
}

export interface AfterSaleReview {
  reviewId: string
  afterSaleId: string
  afterSaleNo: string
  status: 'ANALYZING' | 'DECIDED' | 'WAITING_ADMIN' | 'EXECUTING' | 'SUCCEEDED' | 'FAILED' | 'UNKNOWN' | 'CANCELLED' | 'EXPIRED' | 'NO_ACTION'
  decision: ReviewDecision
  mode: AssistantMode
  summary: string
  facts: Record<string, any>
  analysis: Record<string, any>
  critic: Record<string, any>
  rules: Record<string, any>
  result: Record<string, any>
  reviewRound: number
  createdAt: string
  expiresAt: string
  startedAt: string
  message: string
  attempted: boolean
}

export interface ReviewAuditRecord {
  auditId: string
  reviewId: string
  afterSaleId: string
  status: string
  decision: ReviewDecision
  summary: string
  message: string
  createdAt: string
}

export function getAfterSaleAssistantSettingsApi() {
  return get<AssistantSettings>('/admin/after-sales/assistant/settings')
}

export function updateAfterSaleAssistantSettingsApi(data: {
  mode: AssistantMode
  autoApproveMaxAmount: number
  afterSaleMaxAgeDays: number
  autoRejectEnabled: boolean
  version: number
}) {
  return put<AssistantSettings>('/admin/after-sales/assistant/settings', data)
}

function normalizeReview(review: AfterSaleReview): AfterSaleReview {
  return {
    ...review,
    facts: review.facts ?? {},
    analysis: review.analysis ?? {},
    critic: review.critic ?? {},
    rules: review.rules ?? {},
    result: review.result ?? {},
  }
}

export async function reviewAfterSaleApi(afterSaleId: string) {
  return normalizeReview(await post<AfterSaleReview>(`/admin/after-sales/assistant/${afterSaleId}/review`, undefined, { timeout: 240000 }))
}

export async function getAfterSaleReviewApi(reviewId: string) {
  return normalizeReview(await get<AfterSaleReview>(`/admin/after-sales/assistant/reviews/${reviewId}`))
}

export async function confirmAfterSaleReviewApi(reviewId: string, decision: 'APPROVE' | 'REJECT') {
  return normalizeReview(await post<AfterSaleReview>(`/admin/after-sales/assistant/reviews/${reviewId}/confirm`, undefined, {
    params: { decision },
    timeout: 60000,
  }))
}

export async function cancelAfterSaleReviewApi(reviewId: string) {
  return normalizeReview(await post<AfterSaleReview>(`/admin/after-sales/assistant/reviews/${reviewId}/cancel`))
}

export function getAfterSaleReviewAuditApi(reviewId: string) {
  return get<ReviewAuditRecord[]>(`/admin/after-sales/assistant/reviews/${reviewId}/audit`)
}

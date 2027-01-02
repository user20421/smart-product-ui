import { get, post, put } from '../../../shared/api/http'

export type AssistantMode = 'PREVIEW' | 'SINGLE_AUTO' | 'ALL_AUTO' | 'DISABLED'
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

export interface AfterSaleAutoStatus {
  mode: AssistantMode
  schedulerEnabled: boolean
  running: boolean
  dailyUsed: number
  dailyLimit: number
  pendingCount: number
  totalToday: number
  succeededToday: number
  manualToday: number
  failedToday: number
  modelCalls: number
  failedModelCalls: number
  modelUsageAvailable: boolean
  inputTokens: number
  outputTokens: number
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

const RULE_LABELS: Record<string, string> = {
  ALREADY_HANDLED: '申请已由其他流程处理',
  ORDER_NOT_COMPLETED: '订单尚未确认收货',
  PAYMENT_NOT_SUCCESSFUL: '没有有效的支付成功记录',
  INVALID_REFUND: '退款金额或数量无效',
  AFTER_SALE_QUANTITY_EXCEEDED: '申请数量超过可退数量',
  REFUND_ITEM_MISMATCH: '退款明细与订单快照不一致',
  REFUND_TOTAL_MISMATCH: '退款汇总与申请明细不一致',
  REFUND_EXCEEDS_PAYMENT: '退款金额超过支付金额',
  AFTER_SALE_EXPIRED: '已超过售后申请期限',
  OVERLAPPING_PENDING: '同一订单存在其他待审核申请',
  HIGH_AMOUNT: '退款金额超过自动通过上限',
  REASON_MISSING: '用户未填写退款理由',
  POLICY_APPROVE_ELIGIBLE: '符合低风险自动通过条件',
  MEMBER_HAS_PRIOR_REJECTION: '会员历史存在拒绝记录',
  MISSING_EVIDENCE: '缺少相关证明材料',
  MISSING_EVIDENCE_FOR_SHORT_SHIPMENT: '少发商品需要核实发货凭证',
  REQUESTED_QUANTITY_EXCEEDS_ORDERED: '申请数量超过订购数量',
  MODEL_UNAVAILABLE: '模型暂时不可用，需要人工核对',
  OTHER_RISK: '存在其他风险，需要人工核对',
}

export function afterSaleRuleLabel(code: string) {
  return RULE_LABELS[code] || '其他审核规则，请人工核对'
}

export function afterSaleRiskLabel(flag: string) {
  if (/[\u4e00-\u9fff]/.test(flag)) return flag
  const code = flag.split(/[:\s]/, 1)[0]
  if (code.startsWith('MISSING_EVIDENCE')) return RULE_LABELS.MISSING_EVIDENCE_FOR_SHORT_SHIPMENT
  if (code.startsWith('REFUND_AMOUNT_EXCEEDS') || code === 'HIGH_AMOUNT' || flag.startsWith('refundAmount=')) return RULE_LABELS.HIGH_AMOUNT
  if (code.startsWith('MEMBER_HAS_PRIOR_REJECTION') || flag.startsWith('memberRejectedCount=')) return RULE_LABELS.MEMBER_HAS_PRIOR_REJECTION
  return RULE_LABELS[code] || '存在其他风险，请人工核对'
}

export function getAfterSaleAssistantSettingsApi() {
  return get<AssistantSettings>('/admin/after-sales/assistant/settings')
}

export function getAfterSaleAutoStatusApi() {
  return get<AfterSaleAutoStatus>('/admin/after-sales/assistant/auto/status')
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

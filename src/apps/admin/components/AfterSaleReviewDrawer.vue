<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import {
  cancelAfterSaleReviewApi,
  confirmAfterSaleReviewApi,
  getAfterSaleReviewApi,
  getAfterSaleReviewAuditApi,
  afterSaleRiskLabel,
  afterSaleRuleLabel,
} from '../api/afterSaleAssistant'
import type { AfterSaleReview, ReviewAuditRecord } from '../api/afterSaleAssistant'

const props = defineProps<{
  modelValue: boolean
  review: AfterSaleReview | null
}>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'update:review': [value: AfterSaleReview]
  changed: []
}>()

const busy = ref(false)
const errorMessage = ref('')
const auditRecords = ref<ReviewAuditRecord[]>([])
const auditLoading = ref(false)
const auditError = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

const statusLabels: Record<string, string> = {
  ANALYZING: '分析中', DECIDED: '待执行', WAITING_ADMIN: '等待管理员', EXECUTING: '执行中',
  SUCCEEDED: '已完成', FAILED: '处理失败', UNKNOWN: '结果待确认', CANCELLED: '已取消',
  EXPIRED: '已失效', NO_ACTION: '无需处理',
}

const decisionLabel = computed(() => {
  if (props.review?.status === 'SUCCEEDED') {
    if (props.review.decision === 'APPROVE') return '已通过'
    if (props.review.decision === 'REJECT') return '已拒绝'
    return '处理完成'
  }
  return {
    APPROVE: '建议通过', REJECT: '建议拒绝', MANUAL: '转人工审核', NONE: '无需处理',
  }[props.review?.decision || 'NONE']
})

watch(() => props.review?.status, scheduleRefresh)
watch(() => props.modelValue, visible => {
  if (!visible) clearTimer()
  else scheduleRefresh()
})
watch(() => props.review?.reviewId, () => {
  auditRecords.value = []
  auditError.value = ''
})
onUnmounted(clearTimer)

async function confirm(decision: 'APPROVE' | 'REJECT') {
  if (!props.review || busy.value || props.review.status !== 'WAITING_ADMIN') return
  await run(() => confirmAfterSaleReviewApi(props.review!.reviewId, decision), '审核执行失败')
}

async function cancel() {
  if (!props.review || busy.value || !['WAITING_ADMIN', 'UNKNOWN'].includes(props.review.status)) return
  await run(() => cancelAfterSaleReviewApi(props.review!.reviewId), '取消或关闭失败')
}

async function refresh() {
  if (!props.review || busy.value || !['EXECUTING', 'UNKNOWN'].includes(props.review.status)) return
  await run(() => getAfterSaleReviewApi(props.review!.reviewId), '结果复核失败')
  scheduleRefresh()
}

async function run(operation: () => Promise<AfterSaleReview>, fallback: string) {
  busy.value = true
  errorMessage.value = ''
  try {
    const result = await operation()
    emit('update:review', result)
    if (['SUCCEEDED', 'FAILED', 'EXPIRED'].includes(result.status)) emit('changed')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : fallback
  } finally {
    busy.value = false
  }
}

async function loadAudit() {
  if (!props.review || auditLoading.value) return
  auditLoading.value = true
  auditError.value = ''
  try {
    auditRecords.value = await getAfterSaleReviewAuditApi(props.review.reviewId)
  } catch (error) {
    auditError.value = error instanceof Error ? error.message : '审核记录加载失败'
  } finally {
    auditLoading.value = false
  }
}

function scheduleRefresh() {
  clearTimer()
  if (props.modelValue && ['EXECUTING', 'UNKNOWN'].includes(props.review?.status || '')) {
    timer = setTimeout(refresh, 5000)
  }
}

function clearTimer() {
  if (timer) clearTimeout(timer)
  timer = undefined
}

function tagType(decision: string) {
  if (decision === 'APPROVE') return 'success'
  if (decision === 'REJECT') return 'danger'
  return 'warning'
}
</script>

<template>
  <el-drawer
    :model-value="modelValue"
    title="智能售后助手"
    size="540px"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="review" class="review-content">
      <el-alert v-if="errorMessage" :title="errorMessage" type="error" show-icon :closable="false" />
      <div class="review-heading">
        <div>
          <span class="review-no">{{ review.afterSaleNo }}</span>
          <h3>{{ review.summary }}</h3>
        </div>
        <el-tag :type="tagType(review.decision)">{{ decisionLabel }}</el-tag>
      </div>
      <p class="review-message">{{ statusLabels[review.status] }} · {{ review.message }}</p>

      <el-descriptions :column="1" border>
        <el-descriptions-item label="退款金额">¥{{ Number(review.facts.refundAmount || 0).toFixed(2) }}</el-descriptions-item>
        <el-descriptions-item label="申请数量">{{ review.facts.totalQuantity || 0 }} 件</el-descriptions-item>
        <el-descriptions-item label="订单状态">{{ review.facts.orderStatus || '—' }}</el-descriptions-item>
        <el-descriptions-item label="支付状态">{{ review.facts.paymentStatus || '—' }}</el-descriptions-item>
        <el-descriptions-item label="用户理由">{{ review.facts.reason || '未填写' }}</el-descriptions-item>
        <el-descriptions-item label="评审轮次">{{ review.reviewRound }}</el-descriptions-item>
      </el-descriptions>

      <section class="review-section">
        <h4>规则与风险</h4>
        <p>{{ review.rules.reason || review.rules.recommendation || '暂无规则说明' }}</p>
        <el-tag v-for="code in review.rules.ruleCodes || []" :key="code" size="small" effect="plain">{{ afterSaleRuleLabel(code) }}</el-tag>
        <el-alert
          v-for="flag in review.analysis.riskFlags || []"
          :key="flag"
          :title="afterSaleRiskLabel(flag)"
          type="warning"
          :closable="false"
          class="risk-item"
        />
        <details v-if="(review.rules.ruleCodes || []).length || (review.analysis.riskFlags || []).length" class="technical-details">
          <summary>技术详情</summary>
          <code v-for="code in review.rules.ruleCodes || []" :key="'rule-' + code">{{ code }}</code>
          <code v-for="flag in review.analysis.riskFlags || []" :key="'risk-' + flag">{{ flag }}</code>
        </details>
      </section>

      <section v-if="review.result.status" class="review-section">
        <h4>业务复核</h4>
        <p>售后状态：{{ review.result.status }}；退款状态：{{ review.result.refundStatus || '无退款' }}</p>
        <p v-if="review.result.refundNo">退款号：{{ review.result.refundNo }}</p>
      </section>

      <div v-if="review.status === 'WAITING_ADMIN'" class="review-actions">
        <el-button type="success" :loading="busy" @click="confirm('APPROVE')">同意申请</el-button>
        <el-button type="danger" :disabled="busy" @click="confirm('REJECT')">拒绝申请</el-button>
        <el-button :disabled="busy" @click="cancel">取消</el-button>
      </div>
      <div v-else-if="review.status === 'UNKNOWN'" class="review-actions">
        <el-button type="warning" :loading="busy" @click="refresh">刷新复核</el-button>
        <el-button :disabled="busy" @click="cancel">关闭操作</el-button>
      </div>
      <p v-else-if="review.status === 'EXECUTING'" class="review-message">正在执行并复核，系统会自动刷新。</p>

      <details class="audit-details" @toggle="loadAudit">
        <summary>查看审核记录</summary>
        <p v-if="auditLoading">正在加载…</p>
        <el-alert v-else-if="auditError" :title="auditError" type="error" :closable="false" />
        <el-empty v-else-if="!auditRecords.length" description="暂无审核记录" :image-size="48" />
        <ol v-else>
          <li v-for="record in auditRecords" :key="record.auditId">
            <strong>{{ statusLabels[record.status] || record.status }}</strong>
            <span>{{ new Date(record.createdAt).toLocaleString('zh-CN', { hour12: false }) }}</span>
            <p>{{ record.summary }}</p>
          </li>
        </ol>
      </details>
    </div>
  </el-drawer>
</template>

<style scoped>
.review-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.review-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.review-heading h3 {
  margin: 8px 0 0;
  font-size: 17px;
  line-height: 1.6;
}
.review-no,
.review-message {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.review-message {
  margin: 0;
}
.review-section h4 {
  margin: 0 0 10px;
}
.review-section p {
  color: var(--el-text-color-secondary);
  line-height: 1.6;
}
.review-section .el-tag {
  margin: 0 6px 6px 0;
}
.risk-item {
  margin-top: 8px;
}
.review-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.technical-details code {
  display: block;
  margin-top: 6px;
  overflow-wrap: anywhere;
  color: var(--el-text-color-secondary);
}
.audit-details {
  border-top: 1px solid var(--el-border-color-lighter);
  padding-top: 12px;
}
.audit-details li {
  margin: 12px 0;
}
.audit-details li span {
  margin-left: 10px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.audit-details li p {
  margin: 6px 0;
  color: var(--el-text-color-secondary);
}
</style>

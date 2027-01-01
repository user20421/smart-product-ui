<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  cancelInspectionActionApi,
  confirmInspectionActionApi,
  getCurrentInspectionActionApi,
  getInspectionActionAuditApi,
  prepareReindexApi,
  refreshInspectionActionApi,
} from '../api/inspection'
import type { InspectionAction, InspectionActionStatus, InspectionAuditRecord } from '../api/inspection'

const action = ref<InspectionAction | null>(null)
const busy = ref(false)
const errorMessage = ref('')
const auditRecords = ref<InspectionAuditRecord[]>([])
const auditError = ref('')
const auditLoading = ref(false)
let refreshTimer: ReturnType<typeof setTimeout> | undefined

const statusLabels: Record<InspectionActionStatus, string> = {
  NO_ACTION: '无需处理',
  PENDING: '等待确认',
  EXECUTING: '执行中',
  SUCCEEDED: '已完成',
  FAILED: '执行失败',
  UNKNOWN: '结果待确认',
  CANCELLED: '已取消',
  EXPIRED: '已过期',
}

const canPrepare = computed(() => !action.value || !['PENDING', 'EXECUTING', 'UNKNOWN'].includes(action.value.status))

onMounted(async () => {
  await run(async () => {
    action.value = await getCurrentInspectionActionApi()
  }, '未完结操作恢复失败')
})

onUnmounted(clearRefreshTimer)

watch(() => action.value?.status, scheduleRefresh)
watch(() => action.value?.actionId, () => {
  auditRecords.value = []
  auditError.value = ''
})

async function prepare() {
  if (busy.value) return
  await run(async () => {
    action.value = await prepareReindexApi()
  }, '重建预览生成失败')
}

async function confirm() {
  if (busy.value || action.value?.status !== 'PENDING') return
  await run(async () => {
    action.value = await confirmInspectionActionApi(action.value!.actionId)
  }, '索引重建失败')
}

async function cancel() {
  if (busy.value || !['PENDING', 'UNKNOWN'].includes(action.value?.status || '')) return
  await run(async () => {
    action.value = await cancelInspectionActionApi(action.value!.actionId)
  }, '取消或关闭操作失败')
}

async function refresh() {
  if (busy.value || !['EXECUTING', 'UNKNOWN'].includes(action.value?.status || '')) return
  await run(async () => {
    action.value = await refreshInspectionActionApi(action.value!.actionId)
  }, '操作结果刷新失败')
  scheduleRefresh()
}

async function loadAudit() {
  if (!action.value?.actionId || auditLoading.value) return
  auditLoading.value = true
  auditError.value = ''
  try {
    auditRecords.value = await getInspectionActionAuditApi(action.value.actionId)
  } catch (error) {
    auditError.value = error instanceof Error ? error.message : '操作审计加载失败'
  } finally {
    auditLoading.value = false
  }
}

async function run(operation: () => Promise<void>, fallback: string) {
  busy.value = true
  errorMessage.value = ''
  try {
    await operation()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : fallback
  } finally {
    busy.value = false
  }
}

function scheduleRefresh() {
  clearRefreshTimer()
  if (['EXECUTING', 'UNKNOWN'].includes(action.value?.status || '')) {
    refreshTimer = setTimeout(refresh, 5000)
  }
}

function clearRefreshTimer() {
  if (refreshTimer) clearTimeout(refreshTimer)
  refreshTimer = undefined
}

function tagType(status: InspectionActionStatus) {
  if (status === 'SUCCEEDED' || status === 'NO_ACTION') return 'success'
  if (status === 'FAILED') return 'danger'
  if (status === 'PENDING' || status === 'UNKNOWN') return 'warning'
  return 'info'
}

function formatTime(value: string) {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—'
}
</script>

<template>
  <el-card class="reindex-card" shadow="never">
    <template #header>
      <div class="reindex-header">
        <div>
          <h3>商品索引重建</h3>
          <p>检查数量与抽样内容，执行前再次检查，执行后自动复核并保留操作审计。</p>
        </div>
        <el-button v-if="canPrepare" type="primary" plain :loading="busy" @click="prepare">
          生成重建预览
        </el-button>
      </div>
    </template>

    <el-alert v-if="errorMessage" :title="errorMessage" type="error" show-icon :closable="false" />
    <el-empty v-if="!action" description="先检查索引是否一致，再决定是否需要重建。" />
    <template v-else>
      <div class="action-status">
        <el-tag :type="tagType(action.status)">{{ statusLabels[action.status] }}</el-tag>
        <span>{{ action.message }}</span>
      </div>

      <dl class="consistency-grid">
        <div>
          <dt>MySQL 上架商品</dt>
          <dd>{{ action.preview.mysqlOnShelfCount ?? '—' }}</dd>
        </div>
        <div>
          <dt>ES 索引文档</dt>
          <dd>{{ action.preview.elasticsearchDocumentCount ?? '—' }}</dd>
        </div>
        <div>
          <dt>数量差值</dt>
          <dd>{{ action.preview.difference ?? '—' }}</dd>
        </div>
        <div>
          <dt>待同步事件</dt>
          <dd>{{ action.preview.outboxPendingCount ?? '—' }}</dd>
        </div>
        <div>
          <dt>抽样内容异常</dt>
          <dd>{{ action.preview.sampleMismatchCount ?? 0 }} / {{ action.preview.sampleCheckedCount ?? 0 }}</dd>
        </div>
      </dl>

      <details v-if="action.preview.sampleMismatches?.length" class="mismatch-details">
        <summary>查看抽样异常</summary>
        <ul>
          <li v-for="item in action.preview.sampleMismatches" :key="item.productId">
            商品 {{ item.productId }}：{{ item.reason }}
          </li>
        </ul>
      </details>

      <p v-if="action.result?.generatedEvents !== undefined" class="event-result">
        本次已生成 {{ action.result.generatedEvents }} 条商品事件。
      </p>

      <div v-if="action.status === 'PENDING'" class="confirmation-panel">
        <p>预览有效期至 {{ formatTime(action.expiresAt) }}。确认后将执行全量索引重建，期间请勿重复操作。</p>
        <div class="action-buttons">
          <el-button type="danger" :loading="busy" @click="confirm">确认执行</el-button>
          <el-button :disabled="busy" @click="cancel">取消操作</el-button>
        </div>
      </div>
      <div v-else-if="action.status === 'EXECUTING'" class="executing-state" v-loading="true">
        正在执行并核对结果，系统会自动刷新。
      </div>
      <div v-else-if="action.status === 'UNKNOWN'" class="action-buttons">
        <el-button type="warning" :loading="busy" @click="refresh">刷新结果</el-button>
        <el-button :disabled="busy" @click="cancel">关闭操作</el-button>
      </div>

      <details v-if="action.actionId" class="audit-history" @toggle="loadAudit">
        <summary>查看操作审计</summary>
        <p v-if="auditLoading">正在加载审计记录…</p>
        <el-alert v-else-if="auditError" :title="auditError" type="error" :closable="false" />
        <el-empty v-else-if="!auditRecords.length" description="暂无审计记录" :image-size="48" />
        <ol v-else>
          <li v-for="record in auditRecords" :key="record.auditId">
            <div>
              <el-tag size="small" :type="tagType(record.status)">{{ statusLabels[record.status] }}</el-tag>
              <span>{{ formatTime(record.recordedAt) }}</span>
            </div>
            <p>{{ record.message }}</p>
            <small v-if="record.result.generatedEvents !== undefined">
              生成事件：{{ record.result.generatedEvents }}；已发起执行：{{ record.attempted ? '是' : '否' }}
            </small>
          </li>
        </ol>
      </details>
    </template>
  </el-card>
</template>

<style scoped>
.reindex-card {
  border: 1px solid var(--el-border-color-light);
}
.reindex-header,
.action-status,
.action-buttons {
  display: flex;
  align-items: center;
  gap: 12px;
}
.reindex-header {
  justify-content: space-between;
}
.reindex-header h3,
.reindex-header p {
  margin: 0;
}
.reindex-header p,
.confirmation-panel p {
  margin-top: 6px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.action-status {
  margin-bottom: 16px;
}
.consistency-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin: 0 0 16px;
}
.consistency-grid div {
  padding: 12px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
}
.consistency-grid dt {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.consistency-grid dd {
  margin: 6px 0 0;
  font-size: 20px;
  font-weight: 600;
}
.confirmation-panel {
  padding: 14px;
  border: 1px solid var(--el-color-warning-light-5);
  border-radius: 6px;
  background: var(--el-color-warning-light-9);
}
.confirmation-panel p {
  margin: 0 0 14px;
}
.executing-state {
  min-height: 42px;
  color: var(--el-text-color-secondary);
}
.mismatch-details,
.audit-history,
.event-result {
  margin: 12px 0;
  font-size: 13px;
}
.audit-history {
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.audit-history ol {
  padding-left: 22px;
}
.audit-history li {
  padding: 8px 0;
}
.audit-history li div {
  display: flex;
  align-items: center;
  gap: 10px;
}
.audit-history li p {
  margin: 6px 0;
  color: var(--el-text-color-secondary);
}
@media (max-width: 1100px) {
  .consistency-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 700px) {
  .consistency-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

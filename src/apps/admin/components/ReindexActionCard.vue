<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  cancelInspectionActionApi,
  confirmInspectionActionApi,
  prepareReindexApi,
  refreshInspectionActionApi,
} from '../api/inspection'
import type { InspectionAction, InspectionActionStatus } from '../api/inspection'

const action = ref<InspectionAction | null>(null)
const busy = ref(false)
const errorMessage = ref('')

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
  if (busy.value || action.value?.status !== 'PENDING') return
  await run(async () => {
    action.value = await cancelInspectionActionApi(action.value!.actionId)
  }, '取消操作失败')
}

async function refresh() {
  if (busy.value || action.value?.status !== 'UNKNOWN') return
  await run(async () => {
    action.value = await refreshInspectionActionApi(action.value!.actionId)
  }, '操作结果刷新失败')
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
          <p>仅处理 MySQL 与 Elasticsearch 的数量差异，执行前再次检查，执行后自动复核。</p>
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
      </dl>

      <div v-if="action.status === 'PENDING'" class="confirmation-panel">
        <p>预览有效期至 {{ formatTime(action.expiresAt) }}。确认后将执行全量索引重建，期间请勿重复操作。</p>
        <div class="action-buttons">
          <el-button type="danger" :loading="busy" @click="confirm">确认执行</el-button>
          <el-button :disabled="busy" @click="cancel">取消操作</el-button>
        </div>
      </div>
      <div v-else-if="action.status === 'EXECUTING'" class="executing-state" v-loading="true">
        正在执行并核对结果，请稍候。
      </div>
      <div v-else-if="action.status === 'UNKNOWN'" class="action-buttons">
        <el-button type="warning" :loading="busy" @click="refresh">刷新结果</el-button>
      </div>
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
  grid-template-columns: repeat(4, minmax(0, 1fr));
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
@media (max-width: 900px) {
  .consistency-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

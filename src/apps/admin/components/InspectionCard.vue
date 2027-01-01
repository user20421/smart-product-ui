<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getLatestInspectionApi, runInspectionApi } from '../api/inspection'
import type { InspectionReport, InspectionSeverity } from '../api/inspection'

const loading = ref(false)
const running = ref(false)
const report = ref<InspectionReport | null>(null)
const errorMessage = ref('')

const sourceNames: Record<string, string> = {
  inventory: '库存风险',
  afterSale: '售后积压',
  search: '搜索一致性',
}

onMounted(async () => {
  loading.value = true
  try {
    report.value = await getLatestInspectionApi()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '巡检报告加载失败'
  } finally {
    loading.value = false
  }
})

async function runInspection() {
  if (running.value) return
  running.value = true
  errorMessage.value = ''
  try {
    report.value = await runInspectionApi()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '巡检执行失败'
  } finally {
    running.value = false
  }
}

function severityType(severity: InspectionSeverity) {
  return severity === 'CRITICAL' ? 'danger' : severity === 'WARNING' ? 'warning' : 'info'
}

function severityText(severity: InspectionSeverity | 'NONE') {
  return severity === 'CRITICAL' ? '高风险' : severity === 'WARNING' ? '需关注' : severity === 'INFO' ? '提示' : '正常'
}

function statusText(status: string) {
  return { SUCCESS: '巡检完成', PARTIAL: '部分完成', FAILED: '巡检失败' }[status] || status
}

function formatTime(value: string) {
  return new Date(value).toLocaleString('zh-CN', { hour12: false })
}

function formatEvidence(evidence: Record<string, unknown>) {
  return JSON.stringify(evidence, null, 2)
}
</script>

<template>
  <el-card class="inspection-card" shadow="never">
    <template #header>
      <div class="inspection-header">
        <div>
          <h3>运营巡检助手</h3>
          <p>库存、售后和搜索状态的只读巡检，结果都有数据依据。</p>
        </div>
        <el-button type="primary" :loading="running" @click="runInspection">立即巡检</el-button>
      </div>
    </template>

    <el-alert v-if="errorMessage" :title="errorMessage" type="error" show-icon :closable="false" />
    <div v-loading="loading" class="inspection-content">
      <el-empty v-if="!report" description="暂无巡检报告，点击“立即巡检”开始检查。" />
      <template v-else>
        <el-alert v-if="report.summary" class="inspection-summary-text" :title="report.summary" type="info" show-icon :closable="false" />
        <div class="inspection-summary">
          <el-tag :type="report.status === 'SUCCESS' ? 'success' : report.status === 'PARTIAL' ? 'warning' : 'danger'">
            {{ statusText(report.status) }}
          </el-tag>
          <el-tag :type="report.riskLevel === 'NONE' ? 'success' : severityType(report.riskLevel)" effect="plain">
            {{ severityText(report.riskLevel) }}
          </el-tag>
          <span>最近巡检：{{ formatTime(report.generatedAt) }}</span>
        </div>

        <section v-for="source in report.sources" :key="source.source" class="inspection-source">
          <div class="source-title">
            <strong>{{ sourceNames[source.source] || source.source }}</strong>
            <el-tag size="small" :type="source.status === 'SUCCESS' ? 'success' : 'danger'">
              {{ source.status === 'SUCCESS' ? '正常获取' : '获取失败' }}
            </el-tag>
          </div>
          <el-alert v-if="source.error" :title="source.error" type="error" :closable="false" />
          <p v-else-if="!source.findings.length" class="source-empty">暂未发现异常。</p>
          <article v-for="finding in source.findings" :key="finding.id" class="finding-item">
            <div class="finding-title">
              <el-tag size="small" :type="severityType(finding.severity)">{{ severityText(finding.severity) }}</el-tag>
              <strong>{{ finding.title }}</strong>
            </div>
            <p>{{ finding.recommendation }}</p>
            <details>
              <summary>查看数据依据</summary>
              <pre>{{ formatEvidence(finding.evidence) }}</pre>
            </details>
          </article>
        </section>
      </template>
    </div>
  </el-card>
</template>

<style scoped>
.inspection-card {
  border: 1px solid var(--el-border-color-light);
}
.inspection-header,
.inspection-summary,
.source-title,
.finding-title {
  display: flex;
  align-items: center;
  gap: 12px;
}
.inspection-header {
  justify-content: space-between;
}
.inspection-header h3,
.inspection-header p {
  margin: 0;
}
.inspection-header p,
.inspection-summary,
.finding-item p {
  color: var(--el-text-color-secondary);
}
.inspection-header p {
  margin-top: 6px;
  font-size: 13px;
}
.inspection-content {
  min-height: 100px;
}
.inspection-summary-text {
  margin-bottom: 14px;
}
.inspection-summary {
  flex-wrap: wrap;
  margin-bottom: 18px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
.inspection-source {
  padding: 14px 0;
  border-top: 1px solid var(--el-border-color-lighter);
}
.source-title {
  margin-bottom: 10px;
}
.finding-item {
  padding: 10px 12px;
  margin-top: 8px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
}
.finding-item p {
  margin: 8px 0;
  font-size: 13px;
}
.finding-item details {
  font-size: 12px;
}
.finding-item pre {
  max-height: 220px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
}
.source-empty {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
</style>

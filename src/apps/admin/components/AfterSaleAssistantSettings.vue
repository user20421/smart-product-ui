<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getAfterSaleAssistantSettingsApi, getAfterSaleAutoStatusApi, updateAfterSaleAssistantSettingsApi } from '../api/afterSaleAssistant'
import type { AfterSaleAutoStatus, AssistantMode } from '../api/afterSaleAssistant'

const loading = ref(false)
const saving = ref(false)
const version = ref(0)
const mode = ref<AssistantMode>('DISABLED')
const maxAmount = ref(100)
const maxAgeDays = ref(7)
const autoRejectEnabled = ref(true)
const status = ref<AfterSaleAutoStatus | null>(null)
const statusError = ref(false)
let statusTimer: ReturnType<typeof setTimeout> | undefined
const emit = defineEmits<{ updated: [] }>()
const automaticMode = computed(() => ['PREVIEW', 'ALL_AUTO'].includes(status.value?.mode || 'DISABLED'))
const modeDescription = computed(() => ({
  PREVIEW: '后台分批分析待审核申请，只生成建议，不执行同意或拒绝。',
  SINGLE_AUTO: '管理员逐笔点击智能审核，符合条件的申请自动执行。',
  ALL_AUTO: '后台持续分批处理待审核申请，低风险自动执行，其余转人工。',
  DISABLED: '助手已停用，不调用模型，可继续使用传统人工审核。',
}[mode.value]))

onMounted(async () => {
  loading.value = true
  try {
    const settings = await getAfterSaleAssistantSettingsApi()
    mode.value = settings.mode
    maxAmount.value = settings.autoApproveMaxAmount
    maxAgeDays.value = settings.afterSaleMaxAgeDays
    autoRejectEnabled.value = settings.autoRejectEnabled
    version.value = settings.version
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '智能售后配置加载失败')
  } finally {
    loading.value = false
  }
  await loadStatus()
  scheduleStatusRefresh()
})

onUnmounted(clearStatusTimer)

async function loadStatus() {
  try {
    status.value = await getAfterSaleAutoStatusApi()
    statusError.value = false
  } catch {
    statusError.value = true
  }
}

function scheduleStatusRefresh() {
  clearStatusTimer()
  if (automaticMode.value || statusError.value) {
    statusTimer = setTimeout(async () => {
      await loadStatus()
      emit('updated')
      scheduleStatusRefresh()
    }, 15000)
  }
}

function clearStatusTimer() {
  if (statusTimer) clearTimeout(statusTimer)
  statusTimer = undefined
}

async function save() {
  if (saving.value) return
  saving.value = true
  try {
    const settings = await updateAfterSaleAssistantSettingsApi({
      mode: mode.value,
      autoApproveMaxAmount: maxAmount.value,
      afterSaleMaxAgeDays: maxAgeDays.value,
      autoRejectEnabled: autoRejectEnabled.value,
      version: version.value,
    })
    version.value = settings.version
    ElMessage.success('智能售后设置已保存')
    await loadStatus()
    emit('updated')
    scheduleStatusRefresh()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '智能售后设置保存失败')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="page-card assistant-settings" v-loading="loading">
    <div class="settings-title">
      <div>
        <h3>智能售后助手</h3>
        <p>金额超过上限、需要证据或模型不确定的申请始终转人工。</p>
      </div>
      <el-button type="primary" plain :loading="saving" @click="save">保存设置</el-button>
    </div>
    <el-form inline>
      <el-form-item label="工作模式">
        <el-select v-model="mode" style="width: 180px">
          <el-option label="智能预审（自动分析）" value="PREVIEW" />
          <el-option label="单笔自动审核" value="SINGLE_AUTO" />
          <el-option label="全部自动审核" value="ALL_AUTO" />
          <el-option label="停用助手" value="DISABLED" />
        </el-select>
      </el-form-item>
      <el-form-item label="自动通过上限（元）">
        <el-input-number v-model="maxAmount" :min="0" :max="100000" :precision="2" :step="10" />
      </el-form-item>
      <el-form-item label="售后期限（天）">
        <el-input-number v-model="maxAgeDays" :min="1" :max="30" :step="1" />
      </el-form-item>
      <el-form-item label="允许自动拒绝明确违规申请">
        <el-switch v-model="autoRejectEnabled" />
      </el-form-item>
    </el-form>
    <p class="mode-description">{{ modeDescription }}</p>
    <div v-if="status" class="status-panel">
      <div class="status-grid">
        <span>自动领取：<strong>{{ automaticMode && status.running ? '运行中' : '已关闭' }}</strong></span>
        <span>待审核：<strong>{{ status.pendingCount }}</strong> 笔</span>
        <span>今日自动处理：<strong>{{ status.totalToday }}</strong> 笔</span>
        <span>成功 {{ status.succeededToday }} · 转人工 {{ status.manualToday }} · 异常/待确认 {{ status.failedToday }}</span>
        <span>自动任务额度：{{ status.dailyUsed }}/{{ status.dailyLimit }}</span>
      </div>
      <p v-if="status.modelUsageAvailable" class="usage-line">
        模型调用 {{ status.modelCalls }} 次（失败 {{ status.failedModelCalls }}）；Token 输入 {{ status.inputTokens }}，输出 {{ status.outputTokens }}
      </p>
      <p v-else class="usage-line">模型用量统计暂不可用</p>
    </div>
    <p v-else-if="statusError" class="usage-line">运行状态暂时无法获取，请稍后刷新。</p>
  </section>
</template>

<style scoped>
.settings-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}
.settings-title h3,
.settings-title p {
  margin: 0;
}
.settings-title p {
  margin-top: 6px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.mode-description {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.status-panel {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.status-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  font-size: 13px;
}
.usage-line {
  margin: 8px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.assistant-settings {
  margin-bottom: 16px;
}
</style>

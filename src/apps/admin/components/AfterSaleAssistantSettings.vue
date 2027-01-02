<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getAfterSaleAssistantSettingsApi, updateAfterSaleAssistantSettingsApi } from '../api/afterSaleAssistant'
import type { AssistantMode } from '../api/afterSaleAssistant'

const loading = ref(false)
const saving = ref(false)
const version = ref(0)
const mode = ref<AssistantMode>('DISABLED')
const maxAmount = ref(100)
const maxAgeDays = ref(7)
const autoRejectEnabled = ref(true)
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
})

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
.assistant-settings {
  margin-bottom: 16px;
}
</style>

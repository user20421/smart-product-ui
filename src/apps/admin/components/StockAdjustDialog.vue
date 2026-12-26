<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { inboundStockApi, outboundStockApi } from '../api/inventory'

const props = defineProps<{
  modelValue: boolean
  operationType: 'INBOUND' | 'OUTBOUND'
  warehouseId: string
  skuId: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})
const formRef = ref<FormInstance>()
const saving = ref(false)
const form = reactive({ quantity: 1, requestNo: '', remark: '' })
const rules: FormRules = {
  quantity: [{ required: true, message: '请输入调整数量', trigger: 'change' }],
}
const title = computed(() => props.operationType === 'INBOUND' ? '库存入库' : '库存出库')

watch(visible, (value) => {
  if (!value) return
  form.quantity = 1
  form.requestNo = `WEB-${props.operationType}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
  form.remark = ''
  formRef.value?.clearValidate()
})

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate()
  saving.value = true
  try {
    const result = await (props.operationType === 'INBOUND' ? inboundStockApi : outboundStockApi)({
      warehouseId: props.warehouseId,
      skuId: props.skuId,
      quantity: form.quantity,
      requestNo: form.requestNo,
      remark: form.remark.trim() || null,
    })
    ElMessage.success(`${title.value}成功，库存由 ${result.beforeQty} 调整为 ${result.afterQty}`)
    visible.value = false
    emit('saved')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '库存调整失败')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <el-dialog v-model="visible" :title="title" width="480px" destroy-on-close>
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
      <el-form-item label="仓库 ID">
        <el-input :model-value="warehouseId" disabled />
      </el-form-item>
      <el-form-item label="SKU ID">
        <el-input :model-value="skuId" disabled />
      </el-form-item>
      <el-form-item label="调整数量" prop="quantity">
        <el-input-number v-model="form.quantity" :min="1" :max="1000000" style="width: 100%" />
      </el-form-item>
      <el-form-item label="请求编号">
        <el-input v-model="form.requestNo" disabled />
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="3" maxlength="255" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="submit">确认调整</el-button>
    </template>
  </el-dialog>
</template>

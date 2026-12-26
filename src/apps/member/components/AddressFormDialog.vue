<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { createAddressApi, updateAddressApi } from '../api/address'
import type { MemberAddress } from '../types'

const props = defineProps<{
  modelValue: boolean
  address?: MemberAddress | null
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
const form = reactive({
  receiverName: '',
  receiverPhone: '',
  province: '',
  city: '',
  district: '',
  detail: '',
  isDefault: false,
})
const rules: FormRules = {
  receiverName: [{ required: true, message: '请输入收件人', trigger: 'blur' }],
  receiverPhone: [
    { required: true, message: '请输入收件手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' },
  ],
  province: [{ required: true, message: '请输入省份', trigger: 'blur' }],
  city: [{ required: true, message: '请输入城市', trigger: 'blur' }],
  district: [{ required: true, message: '请输入区县', trigger: 'blur' }],
  detail: [{ required: true, message: '请输入详细地址', trigger: 'blur' }],
}

watch(visible, (value) => {
  if (!value) return
  form.receiverName = props.address?.receiverName || ''
  form.receiverPhone = props.address?.receiverPhone || ''
  form.province = props.address?.province || ''
  form.city = props.address?.city || ''
  form.district = props.address?.district || ''
  form.detail = props.address?.detail || ''
  form.isDefault = props.address?.isDefault || false
  formRef.value?.clearValidate()
})

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate()
  saving.value = true
  try {
    const payload = {
      receiverName: form.receiverName.trim(),
      receiverPhone: form.receiverPhone.trim(),
      province: form.province.trim(),
      city: form.city.trim(),
      district: form.district.trim(),
      detail: form.detail.trim(),
      isDefault: form.isDefault,
    }
    if (props.address) {
      await updateAddressApi(props.address.id, { ...payload, version: props.address.version })
      ElMessage.success('地址已更新')
    } else {
      await createAddressApi(payload)
      ElMessage.success('地址已创建')
    }
    visible.value = false
    emit('saved')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '保存失败')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <el-dialog v-model="visible" :title="address ? '编辑地址' : '新增地址'" width="580px" destroy-on-close>
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-form-item label="收件人" prop="receiverName"><el-input v-model="form.receiverName" maxlength="64" /></el-form-item>
      <el-form-item label="收件手机号" prop="receiverPhone"><el-input v-model="form.receiverPhone" maxlength="20" /></el-form-item>
      <el-form-item label="省份" prop="province"><el-input v-model="form.province" maxlength="32" /></el-form-item>
      <el-form-item label="城市" prop="city"><el-input v-model="form.city" maxlength="32" /></el-form-item>
      <el-form-item label="区县" prop="district"><el-input v-model="form.district" maxlength="32" /></el-form-item>
      <el-form-item label="详细地址" prop="detail"><el-input v-model="form.detail" type="textarea" :rows="3" maxlength="255" /></el-form-item>
      <el-form-item label="默认地址"><el-switch v-model="form.isDefault" /></el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { createBrandApi, updateBrandApi } from '../api/brand'
import type { Brand } from '../types'

const props = defineProps<{
  modelValue: boolean
  brand?: Brand | null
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
  name: '',
  englishName: '',
  logoUrl: '',
  firstLetter: '',
  description: '',
  sort: 0,
  status: 'ENABLED' as 'ENABLED' | 'DISABLED',
})
const rules: FormRules = {
  name: [{ required: true, message: '请输入品牌名称', trigger: 'blur' }],
  englishName: [{ required: true, message: '请输入英文品牌名', trigger: 'blur' }],
  firstLetter: [
    { required: true, message: '请输入首字母', trigger: 'blur' },
    { pattern: /^[A-Z]$/, message: '首字母必须是一个大写英文字母', trigger: 'blur' },
  ],
}

watch(visible, (value) => {
  if (!value) return
  form.name = props.brand?.name || ''
  form.englishName = props.brand?.englishName || ''
  form.logoUrl = props.brand?.logoUrl || ''
  form.firstLetter = props.brand?.firstLetter || ''
  form.description = props.brand?.description || ''
  form.sort = props.brand?.sort || 0
  form.status = props.brand?.status || 'ENABLED'
  formRef.value?.clearValidate()
})

watch(() => form.englishName, (value) => {
  if (!props.brand && value.trim() && !form.firstLetter) {
    form.firstLetter = value.trim().charAt(0).toUpperCase()
  }
})

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate()
  const englishName = form.englishName.trim()
  if (form.firstLetter !== englishName.charAt(0).toUpperCase()) {
    ElMessage.warning('品牌首字母应与英文品牌名首字母一致')
    return
  }
  const payload = {
    name: form.name.trim(),
    englishName,
    logoUrl: form.logoUrl.trim() || null,
    firstLetter: form.firstLetter,
    description: form.description.trim() || null,
    sort: form.sort,
    status: form.status,
  }
  saving.value = true
  try {
    if (props.brand) {
      await updateBrandApi(props.brand.id, { ...payload, version: props.brand.version })
      ElMessage.success('品牌已更新')
    } else {
      await createBrandApi(payload)
      ElMessage.success('品牌已创建')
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
  <el-dialog v-model="visible" :title="brand ? '编辑品牌' : '创建品牌'" width="600px" destroy-on-close>
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
      <el-form-item label="品牌名称" prop="name">
        <el-input v-model="form.name" maxlength="64" placeholder="例如：华为" />
      </el-form-item>
      <el-form-item label="英文品牌名" prop="englishName">
        <el-input v-model="form.englishName" maxlength="100" placeholder="例如：HUAWEI" />
      </el-form-item>
      <el-form-item label="Logo 地址">
        <el-input v-model="form.logoUrl" maxlength="512" placeholder="选填" />
      </el-form-item>
      <el-form-item label="品牌首字母" prop="firstLetter">
        <el-input v-model="form.firstLetter" maxlength="1" placeholder="A" />
      </el-form-item>
      <el-form-item label="品牌描述">
        <el-input v-model="form.description" type="textarea" :rows="4" maxlength="500" />
      </el-form-item>
      <el-form-item label="排序">
        <el-input-number v-model="form.sort" :min="0" :max="9999" style="width: 100%" />
      </el-form-item>
      <el-form-item label="状态">
        <el-radio-group v-model="form.status">
          <el-radio value="ENABLED">启用</el-radio>
          <el-radio value="DISABLED">停用</el-radio>
        </el-radio-group>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
    </template>
  </el-dialog>
</template>

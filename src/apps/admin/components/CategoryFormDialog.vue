<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { createCategoryApi, updateCategoryApi } from '../api/category'
import type { CategoryNode } from '../types'

const props = defineProps<{
  modelValue: boolean
  parent?: CategoryNode | null
  category?: CategoryNode | null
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
const form = reactive({ name: '', sort: 0, status: 'ENABLED' as 'ENABLED' | 'DISABLED' })
const rules: FormRules = {
  name: [
    { required: true, message: '请输入分类名称', trigger: 'blur' },
    { max: 64, message: '分类名称不能超过64个字符', trigger: 'blur' },
  ],
  sort: [{ required: true, message: '请输入排序值', trigger: 'change' }],
}
const title = computed(() => {
  if (props.category) return '编辑分类'
  return props.parent ? '新增子分类' : '新增一级分类'
})

watch(visible, (value) => {
  if (!value) return
  form.name = props.category?.name || ''
  form.sort = props.category?.sort || 0
  form.status = props.category?.status || 'ENABLED'
  formRef.value?.clearValidate()
})

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate()
  saving.value = true
  try {
    if (props.category) {
      await updateCategoryApi(props.category.id, {
        parentId: props.category.parentId,
        name: form.name.trim(),
        sort: form.sort,
        status: form.status,
        version: props.category.version,
      })
      ElMessage.success('分类已更新')
    } else {
      await createCategoryApi({
        parentId: props.parent?.id || '0',
        name: form.name.trim(),
        sort: form.sort,
        status: form.status,
      })
      ElMessage.success('分类已创建')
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
  <el-dialog v-model="visible" :title="title" width="480px" destroy-on-close>
    <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
      <el-form-item v-if="parent && !category" label="上级分类">
        <el-input :model-value="`${parent.name}（${parent.level}级）`" disabled />
      </el-form-item>
      <el-form-item label="分类名称" prop="name">
        <el-input v-model="form.name" maxlength="64" placeholder="请输入分类名称" />
      </el-form-item>
      <el-form-item label="排序" prop="sort">
        <el-input-number v-model="form.sort" :min="0" :max="9999" style="width: 100%" />
      </el-form-item>
      <el-form-item label="状态" prop="status">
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

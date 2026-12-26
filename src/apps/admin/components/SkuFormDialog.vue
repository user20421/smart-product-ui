<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { createSkuApi, updateSkuApi } from '../api/product'
import type { Sku } from '../types'
import ImageUploadField from './ImageUploadField.vue'

const props = defineProps<{
  modelValue: boolean
  spuId: string
  sku?: Sku | null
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
  specs: [] as { specName: string; specValue: string }[],
  price: undefined as number | undefined,
  marketPrice: undefined as number | undefined,
  barcode: '',
  imageUrl: '',
  status: 'ENABLED' as 'ENABLED' | 'DISABLED',
})
const rules: FormRules = {
  price: [{ required: true, message: '请输入销售价格', trigger: 'blur' }],
}

watch(visible, (value) => {
  if (!value) return
  form.specs = props.sku?.specs.map((spec) => ({ specName: spec.specName, specValue: spec.specValue })) || [
    { specName: '颜色', specValue: '' },
  ]
  form.price = props.sku?.price
  form.marketPrice = props.sku?.marketPrice ?? undefined
  form.barcode = props.sku?.barcode || ''
  form.imageUrl = props.sku?.imageUrl || ''
  form.status = props.sku?.status || 'ENABLED'
  formRef.value?.clearValidate()
})

function addSpec() {
  form.specs.push({ specName: '', specValue: '' })
}

function removeSpec(index: number) {
  if (form.specs.length === 1) return
  form.specs.splice(index, 1)
}

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate()
  if (form.specs.some((spec) => !spec.specName.trim() || !spec.specValue.trim())) {
    ElMessage.warning('请完整填写规格名称和规格值')
    return
  }
  if (form.marketPrice !== undefined && form.price !== undefined && form.marketPrice < form.price) {
    ElMessage.warning('市场价不能低于销售价格')
    return
  }

  const payload = {
    specs: form.specs.map((spec) => ({
      specName: spec.specName.trim(),
      specValue: spec.specValue.trim(),
    })),
    price: form.price!,
    marketPrice: form.marketPrice ?? null,
    barcode: form.barcode.trim() || null,
    imageUrl: form.imageUrl.trim() || null,
    status: form.status,
  }
  saving.value = true
  try {
    if (props.sku) {
      await updateSkuApi(props.sku.id, { ...payload, version: props.sku.version })
      ElMessage.success('SKU 已更新')
    } else {
      await createSkuApi(props.spuId, payload)
      ElMessage.success('SKU 已创建')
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
  <el-dialog
    v-model="visible"
    :title="sku ? '编辑 SKU' : '添加 SKU'"
    width="650px"
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-form-item label="商品规格" required>
        <div style="width: 100%">
          <div v-for="(spec, index) in form.specs" :key="index" class="spec-row">
            <el-input v-model="spec.specName" maxlength="32" placeholder="规格名称，如：颜色" />
            <el-input v-model="spec.specValue" maxlength="64" placeholder="规格值，如：白色" />
            <el-button :disabled="form.specs.length === 1" @click="removeSpec(index)">删除</el-button>
          </div>
          <el-button plain @click="addSpec">添加规格项</el-button>
        </div>
      </el-form-item>
      <el-form-item label="销售价格" prop="price">
        <el-input-number v-model="form.price" :min="0.01" :precision="2" :step="10" style="width: 100%" />
      </el-form-item>
      <el-form-item label="市场价格">
        <el-input-number v-model="form.marketPrice" :min="0.01" :precision="2" :step="10" style="width: 100%" />
      </el-form-item>
      <el-form-item label="商品条码">
        <el-input v-model="form.barcode" maxlength="32" placeholder="选填，且不能与其他 SKU 重复" />
      </el-form-item>
      <el-form-item label="SKU 图片">
        <ImageUploadField v-model="form.imageUrl" :spu-id="spuId" />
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
      <el-button type="primary" :loading="saving" @click="submit">
        {{ sku ? '保存修改' : '创建 SKU' }}
      </el-button>
    </template>
  </el-dialog>
</template>

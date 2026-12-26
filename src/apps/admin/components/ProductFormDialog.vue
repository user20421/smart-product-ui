<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { createProductApi, updateProductApi } from '../api/product'
import type { Brand, CategoryNode, Product } from '../types'
import ImageUploadField from './ImageUploadField.vue'

interface CategoryOption {
  value: string
  label: string
  children?: CategoryOption[]
}

const props = defineProps<{
  modelValue: boolean
  product?: Product | null
  categories: CategoryNode[]
  brands: Brand[]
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
  categoryPath: [] as string[],
  brandId: undefined as string | undefined,
  name: '',
  subTitle: '',
  mainImage: '',
  detailHtml: '',
})
const rules: FormRules = {
  categoryPath: [{ required: true, type: 'array', min: 1, message: '请选择商品分类', trigger: 'change' }],
  brandId: [{ required: true, message: '请选择商品品牌', trigger: 'change' }],
  name: [
    { required: true, message: '请输入商品名称', trigger: 'blur' },
    { max: 128, message: '商品名称不能超过128个字符', trigger: 'blur' },
  ],
}

const categoryOptions = computed<CategoryOption[]>(() => toOptions(props.categories))

function toOptions(nodes: CategoryNode[]): CategoryOption[] {
  return nodes
    .filter((node) => node.status === 'ENABLED')
    .map((node) => ({
      value: node.id,
      label: node.name,
      children: node.children.length > 0 ? toOptions(node.children) : undefined,
    }))
}

watch(visible, (value) => {
  if (!value) return
  form.categoryPath = props.product ? pathToCategory(props.categories, props.product.categoryId) : []
  form.brandId = props.product?.brandId
  form.name = props.product?.name || ''
  form.subTitle = props.product?.subTitle || ''
  form.mainImage = props.product?.mainImage || ''
  form.detailHtml = props.product?.detailHtml || ''
  formRef.value?.clearValidate()
})

function pathToCategory(nodes: CategoryNode[], id: string, parents: string[] = []): string[] {
  for (const node of nodes) {
    const path = [...parents, node.id]
    if (node.id === id) return path
    const matched = pathToCategory(node.children, id, path)
    if (matched.length > 0) return matched
  }
  return []
}

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate()
  if (form.categoryPath.length === 0) return
  const payload = {
    categoryId: form.categoryPath[form.categoryPath.length - 1],
    brandId: form.brandId!,
    name: form.name.trim(),
    subTitle: form.subTitle.trim() || null,
    mainImage: form.mainImage.trim() || null,
    detailHtml: form.detailHtml.trim() || null,
  }
  saving.value = true
  try {
    if (props.product) {
      await updateProductApi(props.product.id, { ...payload, version: props.product.version })
      ElMessage.success('商品已更新')
    } else {
      await createProductApi(payload)
      ElMessage.success('商品草稿已创建')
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
    :title="product ? '编辑商品' : '创建商品草稿'"
    width="620px"
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-form-item label="商品分类" prop="categoryPath">
        <el-cascader
          v-model="form.categoryPath"
          :options="categoryOptions"
          :props="{ checkStrictly: false, expandTrigger: 'hover' }"
          placeholder="请选择三级分类"
          clearable
          style="width: 100%"
        />
      </el-form-item>
      <el-form-item label="商品品牌" prop="brandId">
        <el-select v-model="form.brandId" placeholder="请选择品牌" clearable filterable style="width: 100%">
          <el-option
            v-for="brand in brands.filter((item) => item.status === 'ENABLED')"
            :key="brand.id"
            :label="`${brand.name} / ${brand.englishName}`"
            :value="brand.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="商品名称" prop="name">
        <el-input v-model="form.name" maxlength="128" show-word-limit placeholder="例如：华为 Mate 80" />
      </el-form-item>
      <el-form-item label="副标题">
        <el-input v-model="form.subTitle" maxlength="255" placeholder="一句话介绍商品特点" />
      </el-form-item>
      <el-form-item label="商品主图">
        <ImageUploadField v-model="form.mainImage" :spu-id="product?.id" />
        <div class="form-tip">上架前需要设置主图；未设置时列表会显示图片占位面板。</div>
      </el-form-item>
      <el-form-item label="商品详情">
        <el-input
          v-model="form.detailHtml"
          type="textarea"
          :rows="5"
          maxlength="65535"
          placeholder="输入商品详情或简单的 HTML 内容"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="submit">
        {{ product ? '保存修改' : '创建草稿' }}
      </el-button>
    </template>
  </el-dialog>
</template>

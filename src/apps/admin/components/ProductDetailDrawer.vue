<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getSkusApi } from '../api/product'
import { formatDateTime, formatSpecs, productStatusMeta } from '../utils/product'
import { useAuthStore } from '../stores/auth'
import AppImage from '../../../shared/components/AppImage.vue'
import SkuFormDialog from './SkuFormDialog.vue'
import type { Product, Sku } from '../types'

const props = defineProps<{
  modelValue: boolean
  product?: Product | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  changed: []
}>()

const auth = useAuthStore()
const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})
const loading = ref(false)
const skus = ref<Sku[]>([])
const skuDialogVisible = ref(false)
const currentSku = ref<Sku | null>(null)
const canEditSkus = computed(() => auth.canManageProducts && props.product?.status !== 'ON_SHELF')

watch([visible, () => props.product?.id], async ([isVisible]) => {
  if (isVisible && props.product) {
    await loadSkus()
  }
})

async function loadSkus() {
  if (!props.product) return
  loading.value = true
  try {
    skus.value = await getSkusApi(props.product.id)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : 'SKU 加载失败')
  } finally {
    loading.value = false
  }
}

function openCreate() {
  currentSku.value = null
  skuDialogVisible.value = true
}

function openEdit(sku: Sku) {
  currentSku.value = sku
  skuDialogVisible.value = true
}

async function handleSaved() {
  await loadSkus()
  emit('changed')
}
</script>

<template>
  <el-drawer v-model="visible" title="商品详情" size="720px" destroy-on-close>
    <div v-if="product" class="product-detail" v-loading="loading">
      <div class="detail-section-header">
        <h3>基础信息</h3>
        <el-tag :type="productStatusMeta[product.status].type">
          {{ productStatusMeta[product.status].label }}
        </el-tag>
      </div>

      <div style="display: flex; gap: 20px; margin-bottom: 24px">
        <AppImage :src="product.mainImage" :width="128" :height="128" :alt="product.name" />
        <el-descriptions :column="2" border class="detail-description" style="flex: 1">
          <el-descriptions-item label="商品名称" :span="2">{{ product.name }}</el-descriptions-item>
          <el-descriptions-item label="商品编号" :span="2">{{ product.spuNo }}</el-descriptions-item>
          <el-descriptions-item label="分类">{{ product.categoryName }}</el-descriptions-item>
          <el-descriptions-item label="品牌">{{ product.brandName }}</el-descriptions-item>
          <el-descriptions-item label="副标题" :span="2">{{ product.subTitle || '—' }}</el-descriptions-item>
          <el-descriptions-item label="上架时间">{{ formatDateTime(product.publishedAt) }}</el-descriptions-item>
          <el-descriptions-item label="更新时间">{{ formatDateTime(product.updatedAt) }}</el-descriptions-item>
          <el-descriptions-item label="商品详情" :span="2">{{ product.detailHtml || '—' }}</el-descriptions-item>
        </el-descriptions>
      </div>

      <section class="sku-section">
        <div class="sku-section-header">
          <h3>SKU 规格</h3>
          <el-button v-if="canEditSkus" type="primary" @click="openCreate">添加 SKU</el-button>
        </div>

        <el-table :data="skus" border stripe empty-text="暂无 SKU，请先添加商品规格">
          <el-table-column label="SKU 信息" min-width="220">
            <template #default="{ row }">
              <strong>{{ row.skuName }}</strong>
              <div class="form-tip" style="margin: 4px 0 0">{{ row.skuNo }}</div>
            </template>
          </el-table-column>
          <el-table-column label="规格" min-width="170">
            <template #default="{ row }">{{ formatSpecs(row) }}</template>
          </el-table-column>
          <el-table-column label="销售价" width="100" align="right">
            <template #default="{ row }">¥{{ row.price.toFixed(2) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="85" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status === 'ENABLED' ? 'success' : 'info'">
                {{ row.status === 'ENABLED' ? '启用' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column v-if="canEditSkus" label="操作" width="85" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            </template>
          </el-table-column>
        </el-table>
      </section>
    </div>

    <SkuFormDialog
      v-if="product"
      v-model="skuDialogVisible"
      :spu-id="product.id"
      :sku="currentSku"
      @saved="handleSaved"
    />
  </el-drawer>
</template>

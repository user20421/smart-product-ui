<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getBrandsApi, getCategoryTreeApi } from '../api/catalog'
import { getProductApi, getProductsApi, offShelfApi, onShelfApi } from '../api/product'
import { formatDateTime, getProductStatusMeta } from '../utils/product'
import { useAuthStore } from '../stores/auth'
import AppImage from '../../../shared/components/AppImage.vue'
import ProductFormDialog from '../components/ProductFormDialog.vue'
import ProductDetailDrawer from '../components/ProductDetailDrawer.vue'
import type { Brand, CategoryNode, Product } from '../types'

interface CategoryOption {
  value: string
  label: string
  children?: CategoryOption[]
}

const auth = useAuthStore()
const loading = ref(false)
const products = ref<Product[]>([])
const total = ref(0)
const categories = ref<CategoryNode[]>([])
const brands = ref<Brand[]>([])
const categoryPath = ref<string[]>([])
const formVisible = ref(false)
const detailVisible = ref(false)
const currentProduct = ref<Product | null>(null)
const query = reactive({
  pageNum: 1,
  pageSize: 10,
  keyword: '',
  categoryId: undefined as string | undefined,
  brandId: undefined as string | undefined,
  status: undefined as string | undefined,
})

const categoryOptions = computed<CategoryOption[]>(() => toOptions(categories.value))
const canManage = computed(() => auth.canManageProducts)

function toOptions(nodes: CategoryNode[]): CategoryOption[] {
  return nodes
    .filter((node) => node.status === 'ENABLED')
    .map((node) => ({
      value: node.id,
      label: node.name,
      children: node.children.length > 0 ? toOptions(node.children) : undefined,
    }))
}

onMounted(async () => {
  await Promise.all([loadDependencies(), loadProducts()])
})

async function loadDependencies() {
  const [categoryData, brandData] = await Promise.all([getCategoryTreeApi(), getBrandsApi()])
  categories.value = categoryData
  brands.value = brandData.records
}

async function loadProducts() {
  loading.value = true
  try {
    const result = await getProductsApi(query)
    products.value = result.records
    total.value = result.total
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '商品列表加载失败')
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageNum = 1
  query.categoryId = categoryPath.value.length > 0 ? categoryPath.value[categoryPath.value.length - 1] : undefined
  loadProducts()
}

function reset() {
  query.keyword = ''
  query.categoryId = undefined
  query.brandId = undefined
  query.status = undefined
  categoryPath.value = []
  query.pageNum = 1
  loadProducts()
}

function openCreate() {
  currentProduct.value = null
  formVisible.value = true
}

function openEdit(product: Product) {
  currentProduct.value = product
  formVisible.value = true
}

function openDetail(product: Product) {
  currentProduct.value = product
  detailVisible.value = true
}

async function handleSaved() {
  await loadProducts()
}

async function handleDetailChanged() {
  if (currentProduct.value) {
    currentProduct.value = await getProductApi(currentProduct.value.id)
  }
  await loadProducts()
}

async function toggleShelf(product: Product) {
  const onShelf = product.status !== 'ON_SHELF'
  const actionText = onShelf ? '上架' : '下架'
  try {
    await ElMessageBox.confirm(
      `确定要将商品“${product.name}”${actionText}吗？`,
      `${actionText}确认`,
      { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' },
    )
    if (onShelf) {
      await onShelfApi(product.id, product.version)
    } else {
      await offShelfApi(product.id, product.version)
    }
    ElMessage.success(`${actionText}成功`)
    await loadProducts()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : `${actionText}失败`)
    }
  }
}
</script>

<template>
  <div class="products-page">
    <div class="page-toolbar">
      <div>
        <h2>商品管理</h2>
        <p>维护商品资料、规格、价格以及上下架状态</p>
      </div>
      <el-button v-if="canManage" type="primary" @click="openCreate">创建商品</el-button>
    </div>

    <section class="page-card filter-card">
      <el-form inline @submit.prevent="search">
        <el-form-item label="关键词">
          <el-input
            v-model="query.keyword"
            placeholder="商品名称或编号"
            clearable
            style="width: 220px"
            @keyup.enter="search"
          />
        </el-form-item>
        <el-form-item label="分类">
          <el-cascader
            v-model="categoryPath"
            :options="categoryOptions"
            placeholder="全部分类"
            clearable
            style="width: 220px"
          />
        </el-form-item>
        <el-form-item label="品牌">
          <el-select v-model="query.brandId" placeholder="全部品牌" clearable filterable style="width: 170px">
            <el-option
              v-for="brand in brands"
              :key="brand.id"
              :label="brand.name"
              :value="brand.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px">
            <el-option label="草稿" value="DRAFT" />
            <el-option label="已上架" value="ON_SHELF" />
            <el-option label="已下架" value="OFF_SHELF" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
    </section>

    <section class="page-card product-table-card">
      <el-table v-loading="loading" :data="products" row-key="id" stripe>
        <el-table-column label="商品信息" min-width="300">
          <template #default="{ row }">
            <div class="product-name-cell">
              <AppImage :src="row.mainImage" :width="64" :height="64" :alt="row.name" />
              <div class="product-name-text">
                <strong>{{ row.name }}</strong>
                <small>{{ row.spuNo }}</small>
                <small>{{ row.subTitle || '暂无副标题' }}</small>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="categoryName" label="分类" min-width="130" />
        <el-table-column prop="brandName" label="品牌" min-width="110" />
        <el-table-column label="状态" width="105" align="center">
          <template #default="{ row }">
            <el-tag :type="getProductStatusMeta(row.status).type">
              {{ getProductStatusMeta(row.status).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="175">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="245" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button v-if="canManage && row.status !== 'ON_SHELF'" link type="primary" @click="openEdit(row)">
              编辑
            </el-button>
            <el-button v-if="canManage" link :type="row.status === 'ON_SHELF' ? 'warning' : 'success'" @click="toggleShelf(row)">
              {{ row.status === 'ON_SHELF' ? '下架' : '上架' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="total"
          :current-page="query.pageNum"
          :page-size="query.pageSize"
          @current-change="(page: number) => { query.pageNum = page; loadProducts() }"
        />
      </div>
    </section>

    <ProductFormDialog
      v-model="formVisible"
      :product="currentProduct"
      :categories="categories"
      :brands="brands"
      @saved="handleSaved"
    />
    <ProductDetailDrawer
      v-model="detailVisible"
      :product="currentProduct"
      @changed="handleDetailChanged"
    />
  </div>
</template>

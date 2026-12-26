<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getPublicBrandsApi, getPublicCategoryTreeApi, getStorefrontProductApi, searchProductsApi } from '../api/product'
import { useRouter } from 'vue-router'
import AppImage from '../../../shared/components/AppImage.vue'
import StorefrontHeader from '../components/StorefrontHeader.vue'
import { useMemberStore } from '../../member/stores/auth'
import { useCartStore } from '../../member/stores/cart'
import type { Brand, CategoryNode } from '../../admin/types'
import type { StorefrontProduct, StorefrontSku } from '../types'

const router = useRouter()
const member = useMemberStore()
const cart = useCartStore()
const loading = ref(false)
const detailLoading = ref(false)
const products = ref<StorefrontProduct[]>([])
const total = ref(0)
const categories = ref<CategoryNode[]>([])
const brands = ref<Brand[]>([])
const detailVisible = ref(false)
const currentProduct = ref<StorefrontProduct | null>(null)
const query = reactive({
  pageNum: 1,
  pageSize: 8,
  keyword: '',
  categoryId: undefined as string | undefined,
  brandId: undefined as string | undefined,
  minPrice: undefined as number | undefined,
  maxPrice: undefined as number | undefined,
})

onMounted(async () => {
  try {
    const [categoryData, brandData] = await Promise.all([getPublicCategoryTreeApi(), getPublicBrandsApi()])
    categories.value = categoryData
    brands.value = brandData
    await loadProducts()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '商城数据加载失败')
  }
})

function flattenCategories(nodes: CategoryNode[], prefix = ''): { value: string; label: string }[] {
  return nodes.flatMap((node) => {
    const label = prefix ? `${prefix} / ${node.name}` : node.name
    return [{ value: node.id, label }, ...flattenCategories(node.children, label)]
  })
}

async function loadProducts() {
  loading.value = true
  try {
    const result = await searchProductsApi(query)
    products.value = result.records
    total.value = result.total
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '商品加载失败')
  } finally {
    loading.value = false
  }
}

function search() {
  if (query.minPrice !== undefined && query.maxPrice !== undefined && query.minPrice > query.maxPrice) {
    ElMessage.warning('最低价格不能高于最高价格')
    return
  }
  query.pageNum = 1
  loadProducts()
}

function reset() {
  query.keyword = ''
  query.categoryId = undefined
  query.brandId = undefined
  query.minPrice = undefined
  query.maxPrice = undefined
  query.pageNum = 1
  loadProducts()
}

function formatPrice(product: StorefrontProduct) {
  return product.minPrice === product.maxPrice
    ? `¥${product.minPrice.toFixed(2)}`
    : `¥${product.minPrice.toFixed(2)} - ¥${product.maxPrice.toFixed(2)}`
}

async function addToCart(sku: StorefrontSku) {
  if (!member.isLoggedIn) {
    ElMessage.warning('请先登录会员账号')
    await router.push({ path: '/member/login', query: { redirect: '/storefront' } })
    return
  }
  try {
    await cart.addItem(sku.id, 1)
    ElMessage.success('已加入购物车')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '加入购物车失败')
  }
}

async function openDetail(product: StorefrontProduct) {
  detailVisible.value = true
  detailLoading.value = true
  try {
    currentProduct.value = await getStorefrontProductApi(product.id)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '商品详情加载失败')
    detailVisible.value = false
  } finally {
    detailLoading.value = false
  }
}
</script>

<template>
  <div class="storefront-page">
    <StorefrontHeader />

    <section class="storefront-hero">
      <span>SMART SHOPPING</span>
      <h1>找到适合你的商品</h1>
      <p>按关键词、分类、品牌和价格，快速筛选心仪商品。</p>
      <div class="hero-search">
        <el-input
          v-model="query.keyword"
          placeholder="搜索商品名称或编号"
          clearable
          @keyup.enter="search"
        />
        <el-button type="primary" @click="search">搜索商品</el-button>
      </div>
    </section>

    <main class="storefront-main">
      <section class="storefront-filter-card">
        <el-form inline @submit.prevent="search">
          <el-form-item label="分类">
            <el-select v-model="query.categoryId" placeholder="全部分类" clearable filterable style="width: 210px">
              <el-option
                v-for="category in flattenCategories(categories)"
                :key="category.value"
                :label="category.label"
                :value="category.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="品牌">
            <el-select v-model="query.brandId" placeholder="全部品牌" clearable filterable style="width: 180px">
              <el-option v-for="brand in brands" :key="brand.id" :label="brand.name" :value="brand.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="价格">
            <el-input-number v-model="query.minPrice" :min="0" :controls="false" placeholder="最低价" style="width: 120px" />
            <span style="margin: 0 8px">-</span>
            <el-input-number v-model="query.maxPrice" :min="0" :controls="false" placeholder="最高价" style="width: 120px" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="search">筛选</el-button>
            <el-button @click="reset">重置</el-button>
          </el-form-item>
        </el-form>
      </section>

      <div class="storefront-result-header">
        <div>
          <h2>商品列表</h2>
          <p>共 {{ total }} 件已上架商品</p>
        </div>
      </div>

      <section v-loading="loading" class="storefront-product-grid">
        <el-empty v-if="!loading && products.length === 0" description="暂无符合条件的已上架商品" />
        <button
          v-for="product in products"
          :key="product.id"
          class="storefront-product-card"
          @click="openDetail(product)"
        >
          <AppImage :src="product.mainImage" :width="400" :height="220" :alt="product.name" />
          <div class="storefront-product-body">
            <div class="product-tags">
              <span>{{ product.categoryName }}</span>
              <span>{{ product.brandName }}</span>
            </div>
            <h3>{{ product.name }}</h3>
            <p>{{ product.subTitle || '查看商品详情与规格价格' }}</p>
            <div class="product-card-footer">
              <strong>{{ formatPrice(product) }}</strong>
              <span>{{ product.skus.length }} 个 SKU</span>
            </div>
          </div>
        </button>
      </section>

      <div class="table-pagination" style="margin-bottom: 30px">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="total"
          :current-page="query.pageNum"
          :page-size="query.pageSize"
          @current-change="(page: number) => { query.pageNum = page; loadProducts() }"
        />
      </div>
    </main>

    <el-dialog v-model="detailVisible" title="商品详情" width="820px" destroy-on-close>
      <div v-loading="detailLoading">
        <div v-if="currentProduct" class="storefront-detail">
          <div class="storefront-detail-main">
            <AppImage :src="currentProduct.mainImage" :width="320" :height="300" :alt="currentProduct.name" />
            <div>
              <span class="detail-category">{{ currentProduct.categoryName }} / {{ currentProduct.brandName }}</span>
              <h2>{{ currentProduct.name }}</h2>
              <p>{{ currentProduct.subTitle }}</p>
              <strong class="detail-price">{{ formatPrice(currentProduct) }}</strong>
              <div class="detail-meta">商品编号：{{ currentProduct.spuNo }}</div>
            </div>
          </div>
          <el-divider />
          <h3>可选规格</h3>
          <el-table :data="currentProduct.skus" stripe>
            <el-table-column prop="skuName" label="SKU" min-width="220" />
            <el-table-column label="规格" min-width="190">
              <template #default="{ row }">
                {{ row.specs.map((spec: { name: string; value: string }) => `${spec.name}：${spec.value}`).join(' / ') }}
              </template>
            </el-table-column>
            <el-table-column label="价格" width="110" align="right">
              <template #default="{ row }">¥{{ row.price.toFixed(2) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="130" align="center">
              <template #default="{ row }">
                <el-button link type="primary" @click="addToCart(row)">加入购物车</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

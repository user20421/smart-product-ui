<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getPublicBrandsApi, getPublicCategoryTreeApi, getStorefrontProductApi, searchProductsApi } from '../api/product'
import { getCurrentPromotionApi } from '../api/promotion'
import AppImage from '../../../shared/components/AppImage.vue'
import StorefrontHeader from '../components/StorefrontHeader.vue'
import { useMemberStore } from '../../member/stores/auth'
import { useCartStore } from '../../member/stores/cart'
import { useIdentityStore } from '../../../shared/stores/identity'
import type { Brand, CategoryNode } from '../../admin/types'
import type { StorefrontProduct, StorefrontSku } from '../types'
import type { PromotionProduct, PromotionWindow } from '../types/promotion'

const route = useRoute()
const member = useMemberStore()
const cart = useCartStore()
const identity = useIdentityStore()
const canPurchase = computed(() => identity.role === 'member' && member.isLoggedIn)
const loading = ref(false)
const detailLoading = ref(false)
const products = ref<StorefrontProduct[]>([])
const nextCursor = ref<string | null>(null)
const hasMore = ref(false)
const previousCursors = ref<string[]>([])
const currentPage = computed(() => previousCursors.value.length + 1)
const categories = ref<CategoryNode[]>([])
const brands = ref<Brand[]>([])
const detailVisible = ref(false)
const currentProduct = ref<StorefrontProduct | null>(null)
const promotion = ref<PromotionWindow | null>(null)
const remainingSeconds = ref(0)
let countdownTimer: ReturnType<typeof setInterval> | undefined
const remainingText = computed(() => {
  const hours = Math.floor(remainingSeconds.value / 3600).toString().padStart(2, '0')
  const minutes = Math.floor((remainingSeconds.value % 3600) / 60).toString().padStart(2, '0')
  const seconds = (remainingSeconds.value % 60).toString().padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
})
const query = reactive({
  cursor: undefined as string | undefined,
  pageSize: 8,
  keyword: '',
  categoryId: undefined as string | undefined,
  brandId: undefined as string | undefined,
  minPrice: undefined as number | undefined,
  maxPrice: undefined as number | undefined,
})

onMounted(async () => {
  query.keyword = typeof route.query.keyword === 'string' ? route.query.keyword : ''
  try {
    const [categoryData, brandData] = await Promise.all([getPublicCategoryTreeApi(), getPublicBrandsApi()])
    categories.value = categoryData
    brands.value = brandData
    await Promise.all([loadProducts(), loadPromotion()])
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '商城数据加载失败')
  }
})

onUnmounted(stopCountdown)

watch(() => route.query.keyword, keyword => {
  query.keyword = typeof keyword === 'string' ? keyword : ''
  query.categoryId = undefined
  query.brandId = undefined
  query.minPrice = undefined
  query.maxPrice = undefined
  resetCursor()
  void loadProducts()
})

async function loadPromotion() {
  try {
    promotion.value = await getCurrentPromotionApi()
    startCountdown()
  } catch (error) {
    stopCountdown()
    throw error
  }
}

function stopCountdown() {
  if (countdownTimer !== undefined) {
    clearInterval(countdownTimer)
    countdownTimer = undefined
  }
}

function startCountdown() {
  stopCountdown()
  if (!promotion.value) return
  remainingSeconds.value = Math.max(0, Math.floor((new Date(promotion.value.endAt).getTime() - Date.now()) / 1000))
  countdownTimer = setInterval(async () => {
    if (remainingSeconds.value <= 0) {
      try {
        await loadPromotion()
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '活动加载失败')
      }
      return
    }
    remainingSeconds.value -= 1
  }, 1000)
}

function flattenCategories(nodes: CategoryNode[], prefix = ''): { value: string; label: string }[] {
  return nodes.flatMap((node) => {
    const label = prefix ? `${prefix} / ${node.name}` : node.name
    return [{ value: node.id, label }, ...flattenCategories(node.children, label)]
  })
}

async function loadProducts(cursor?: string) {
  loading.value = true
  try {
    const result = await searchProductsApi({ ...query, cursor })
    products.value = result.records
    query.cursor = cursor
    nextCursor.value = result.nextCursor
    hasMore.value = result.hasMore
    return true
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '商品加载失败')
    return false
  } finally {
    loading.value = false
  }
}

function resetCursor() {
  previousCursors.value = []
  query.cursor = undefined
  nextCursor.value = null
  hasMore.value = false
}

async function nextPage() {
  if (!hasMore.value || !nextCursor.value) return
  const currentCursor = query.cursor || ''
  if (await loadProducts(nextCursor.value)) {
    previousCursors.value.push(currentCursor)
  }
}

async function previousPage() {
  if (previousCursors.value.length === 0) return
  const cursor = previousCursors.value.at(-1)
  if (await loadProducts(cursor || undefined)) {
    previousCursors.value.pop()
  }
}

function search() {
  if (query.minPrice !== undefined && query.maxPrice !== undefined && query.minPrice > query.maxPrice) {
    ElMessage.warning('最低价格不能高于最高价格')
    return
  }
  resetCursor()
  loadProducts()
}

function reset() {
  query.keyword = ''
  query.categoryId = undefined
  query.brandId = undefined
  query.minPrice = undefined
  query.maxPrice = undefined
  resetCursor()
  loadProducts()
}

function formatPrice(product: StorefrontProduct) {
  return product.minPrice === product.maxPrice
    ? `¥${product.minPrice.toFixed(2)}`
    : `¥${product.minPrice.toFixed(2)} - ¥${product.maxPrice.toFixed(2)}`
}

function promotionProduct(productId: string) {
  return promotion.value?.products.find(product => product.id === productId)
}

function formatPromotionPrice(product: PromotionProduct) {
  return product.minPromotionPrice === product.maxPromotionPrice
    ? `¥${product.minPromotionPrice.toFixed(2)}`
    : `¥${product.minPromotionPrice.toFixed(2)} - ¥${product.maxPromotionPrice.toFixed(2)}`
}

function formatOriginalPrice(product: PromotionProduct) {
  return product.minOriginalPrice === product.maxOriginalPrice
    ? `¥${product.minOriginalPrice.toFixed(2)}`
    : `¥${product.minOriginalPrice.toFixed(2)} - ¥${product.maxOriginalPrice.toFixed(2)}`
}

function formatDetailPrice(product: StorefrontProduct) {
  const promotion = promotionProduct(product.id)
  return promotion ? formatPromotionPrice(promotion) : formatPrice(product)
}

function formatCurrentOriginalPrice(product: StorefrontProduct) {
  const promotion = promotionProduct(product.id)
  return promotion ? formatOriginalPrice(promotion) : ''
}

function promotionSku(skuId: string) {
  return promotion.value?.products
    .flatMap(product => product.skus)
    .find(item => item.id === skuId)
}

function effectiveSkuPrice(sku: StorefrontSku) {
  return promotionSku(sku.id)?.promotionPrice ?? sku.price
}

async function addToCart(sku: StorefrontSku) {
  if (!canPurchase.value) return
  try {
    await cart.addItem(sku.id, 1)
    ElMessage.success('已加入购物车')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '加入购物车失败')
  }
}

async function openDetail(product: { id: string }) {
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
      <section v-if="promotion" class="page-card promotion-section">
        <div class="storefront-result-header">
          <div>
            <h2>限时抢购</h2>
            <p>当前时段精选商品，全部 SKU 7 折</p>
          </div>
          <el-tag type="warning" size="large">距结束 {{ remainingText }}</el-tag>
        </div>
        <el-empty v-if="promotion.products.length === 0" description="当前时段暂无活动商品" />
        <section v-else class="storefront-product-grid">
          <button
            v-for="product in promotion.products"
            :key="product.id"
            class="storefront-product-card"
            @click="openDetail(product)"
          >
            <AppImage :src="product.mainImage" :width="400" :height="220" :alt="product.name" />
            <div class="storefront-product-body">
              <div class="product-tags">
                <span>限时 7 折</span>
                <span>{{ product.brandName }}</span>
              </div>
              <h3>{{ product.name }}</h3>
              <p>{{ product.subTitle || '查看活动商品详情与规格价格' }}</p>
              <div class="product-card-footer">
                <div>
                  <span class="original-price">{{ formatOriginalPrice(product) }}</span>
                  <strong class="promotion-price">{{ formatPromotionPrice(product) }}</strong>
                </div>
                <span>立即抢购</span>
              </div>
            </div>
          </button>
        </section>
      </section>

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
          <p>已上架商品 · 第 {{ currentPage }} 页</p>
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
        <el-button :disabled="previousCursors.length === 0 || loading" @click="previousPage">上一页</el-button>
        <span>第 {{ currentPage }} 页</span>
        <el-button :disabled="!hasMore || loading" @click="nextPage">下一页</el-button>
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
              <div>
                <span v-if="promotionProduct(currentProduct.id)" class="original-price">
                  {{ formatCurrentOriginalPrice(currentProduct) }}
                </span>
                <strong class="detail-price">{{ formatDetailPrice(currentProduct) }}</strong>
              </div>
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
            <el-table-column label="价格" width="150" align="right">
              <template #default="{ row }">
                <span v-if="promotionSku(row.id)" class="original-price">¥{{ row.price.toFixed(2) }}</span>
                <strong :class="{ 'promotion-price': promotionSku(row.id) }">
                  ¥{{ effectiveSkuPrice(row).toFixed(2) }}
                </strong>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="130" align="center">
              <template #default="{ row }">
                <el-button link type="primary" :disabled="!canPurchase" @click="addToCart(row)">加入购物车</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

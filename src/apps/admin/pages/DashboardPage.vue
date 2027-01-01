<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getProductsApi } from '../api/product'
import { getBrandsApi, getCategoryTreeApi } from '../api/catalog'
import { useAuthStore } from '../stores/auth'
import InspectionCard from '../components/InspectionCard.vue'
import ReindexActionCard from '../components/ReindexActionCard.vue'

const auth = useAuthStore()
const loading = ref(true)
const productTotal = ref(0)
const brandTotal = ref(0)
const categoryTotal = ref(0)

onMounted(async () => {
  try {
    const [products, brands, categories] = await Promise.all([
      getProductsApi({ pageNum: 1, pageSize: 1 }),
      getBrandsApi(),
      getCategoryTreeApi(),
    ])
    productTotal.value = products.total
    brandTotal.value = brands.total
    categoryTotal.value = categories.length
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div v-loading="loading" class="dashboard-page">
    <section class="welcome-card">
      <div>
        <span class="eyebrow">WORKSPACE</span>
        <h2>你好，{{ auth.user?.nickname }}</h2>
        <p>从商品资料到库存和搜索，在这里完成日常商品管理。</p>
      </div>
      <el-button type="primary" @click="$router.push('/admin/products')">管理商品</el-button>
    </section>

    <section class="stat-grid">
      <div class="stat-card">
        <span class="stat-label">商品 SPU</span>
        <strong>{{ productTotal }}</strong>
        <span class="stat-description">统一维护商品基础资料</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">合作品牌</span>
        <strong>{{ brandTotal }}</strong>
        <span class="stat-description">品牌信息集中管理</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">一级分类</span>
        <strong>{{ categoryTotal }}</strong>
        <span class="stat-description">清晰的三级分类体系</span>
      </div>
    </section>

    <InspectionCard />
    <ReindexActionCard />

    <section class="page-card quick-start-card">
      <div class="card-title-row">
        <div>
          <h3>快捷入口</h3>
          <p>常用商品管理功能</p>
        </div>
      </div>
      <div class="quick-actions">
        <el-button type="primary" plain @click="$router.push('/admin/products')">商品列表</el-button>
        <el-button plain @click="$router.push('/storefront')">商城首页</el-button>
      </div>
    </section>
  </div>
</template>

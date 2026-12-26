<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getBrandPageApi, updateBrandApi } from '../api/brand'
import { formatDateTime } from '../utils/product'
import { useAuthStore } from '../stores/auth'
import AppImage from '../../../shared/components/AppImage.vue'
import BrandFormDialog from '../components/BrandFormDialog.vue'
import type { Brand } from '../types'

const auth = useAuthStore()
const loading = ref(false)
const brands = ref<Brand[]>([])
const total = ref(0)
const dialogVisible = ref(false)
const currentBrand = ref<Brand | null>(null)
const query = reactive({
  pageNum: 1,
  pageSize: 10,
  keyword: '',
  status: undefined as string | undefined,
})
const canManage = computed(() => auth.hasPermission('brand:manage'))

onMounted(load)

async function load() {
  loading.value = true
  try {
    const result = await getBrandPageApi(query)
    brands.value = result.records
    total.value = result.total
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '品牌加载失败')
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageNum = 1
  load()
}

function reset() {
  query.keyword = ''
  query.status = undefined
  query.pageNum = 1
  load()
}

function openCreate() {
  currentBrand.value = null
  dialogVisible.value = true
}

function openEdit(brand: Brand) {
  currentBrand.value = brand
  dialogVisible.value = true
}

async function toggleStatus(brand: Brand) {
  const disable = brand.status === 'ENABLED'
  try {
    await ElMessageBox.confirm(
      `确定${disable ? '停用' : '启用'}品牌“${brand.name}”吗？`,
      '状态变更确认',
      { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' },
    )
    await updateBrandApi(brand.id, {
      name: brand.name,
      englishName: brand.englishName,
      logoUrl: brand.logoUrl,
      firstLetter: brand.firstLetter,
      description: brand.description,
      sort: brand.sort,
      status: disable ? 'DISABLED' : 'ENABLED',
      version: brand.version,
    })
    ElMessage.success('品牌状态已更新')
    await load()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '状态更新失败')
    }
  }
}
</script>

<template>
  <div>
    <div class="page-toolbar">
      <div>
        <h2>品牌管理</h2>
        <p>维护品牌名称、Logo、首字母及启停状态</p>
      </div>
      <el-button v-if="canManage" type="primary" @click="openCreate">创建品牌</el-button>
    </div>

    <section class="page-card filter-card">
      <el-form inline @submit.prevent="search">
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" placeholder="中文或英文品牌名" clearable style="width: 240px" @keyup.enter="search" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 150px">
            <el-option label="启用" value="ENABLED" />
            <el-option label="停用" value="DISABLED" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
    </section>

    <section class="page-card product-table-card">
      <el-table v-loading="loading" :data="brands" stripe>
        <el-table-column label="品牌" min-width="220">
          <template #default="{ row }">
            <div class="product-name-cell">
              <AppImage :src="row.logoUrl" :width="56" :height="56" :alt="row.name" />
              <div class="product-name-text">
                <strong>{{ row.name }}</strong>
                <small>{{ row.description || '暂无品牌描述' }}</small>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="englishName" label="英文品牌名" min-width="150" />
        <el-table-column prop="firstLetter" label="首字母" width="90" align="center" />
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'ENABLED' ? 'success' : 'info'">
              {{ row.status === 'ENABLED' ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" width="170" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link :type="row.status === 'ENABLED' ? 'warning' : 'success'" @click="toggleStatus(row)">
              {{ row.status === 'ENABLED' ? '停用' : '启用' }}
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
          @current-change="(page: number) => { query.pageNum = page; load() }"
        />
      </div>
    </section>

    <BrandFormDialog v-model="dialogVisible" :brand="currentBrand" @saved="load" />
  </div>
</template>

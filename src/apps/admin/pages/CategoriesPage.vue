<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getCategoryTreeApi } from '../api/catalog'
import { updateCategoryApi } from '../api/category'
import { useAuthStore } from '../stores/auth'
import CategoryFormDialog from '../components/CategoryFormDialog.vue'
import type { CategoryNode } from '../types'

const auth = useAuthStore()
const loading = ref(false)
const categories = ref<CategoryNode[]>([])
const dialogVisible = ref(false)
const currentCategory = ref<CategoryNode | null>(null)
const currentParent = ref<CategoryNode | null>(null)
const canManage = computed(() => auth.hasPermission('category:manage'))

onMounted(load)

async function load() {
  loading.value = true
  try {
    categories.value = await getCategoryTreeApi()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '分类加载失败')
  } finally {
    loading.value = false
  }
}

function openCreate(parent?: CategoryNode) {
  currentCategory.value = null
  currentParent.value = parent || null
  dialogVisible.value = true
}

function openEdit(category: CategoryNode) {
  currentParent.value = null
  currentCategory.value = category
  dialogVisible.value = true
}

async function toggleStatus(category: CategoryNode) {
  const disable = category.status === 'ENABLED'
  try {
    await ElMessageBox.confirm(
      `确定${disable ? '停用' : '启用'}分类“${category.name}”吗？`,
      '状态变更确认',
      { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' },
    )
    await updateCategoryApi(category.id, {
      parentId: category.parentId,
      name: category.name,
      sort: category.sort,
      status: disable ? 'DISABLED' : 'ENABLED',
      version: category.version,
    })
    ElMessage.success('分类状态已更新')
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
        <h2>分类管理</h2>
        <p>维护三级商品分类树及分类启停状态</p>
      </div>
      <el-button v-if="canManage" type="primary" @click="openCreate()">新增一级分类</el-button>
    </div>

    <section class="page-card product-table-card">
      <el-table
        v-loading="loading"
        :data="categories"
        row-key="id"
        default-expand-all
        :tree-props="{ children: 'children' }"
        stripe
      >
        <el-table-column prop="name" label="分类名称" min-width="240" />
        <el-table-column label="层级" width="100" align="center">
          <template #default="{ row }">
            <el-tag type="info">{{ row.level }}级</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="path" label="分类路径" min-width="220" />
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'ENABLED' ? 'success' : 'info'">
              {{ row.status === 'ENABLED' ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" width="260" fixed="right" align="center">
          <template #default="{ row }">
            <el-button v-if="row.level < 3" link type="primary" @click="openCreate(row)">添加子分类</el-button>
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link :type="row.status === 'ENABLED' ? 'warning' : 'success'" @click="toggleStatus(row)">
              {{ row.status === 'ENABLED' ? '停用' : '启用' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <CategoryFormDialog
      v-model="dialogVisible"
      :parent="currentParent"
      :category="currentCategory"
      @saved="load"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowDown, Box, Collection, Folder, Goods, House, Shop, SwitchButton, User } from '@element-plus/icons-vue'
import { useAuthStore } from '../stores/auth'
import { logoutSession } from '../../../shared/stores/session'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const pageTitle = computed(() => route.meta.title || '商品管理后台')
const roleName = computed(() => '系统管理员')

async function handleCommand(command: string) {
  if (command === 'logout') {
    await logoutSession()
    ElMessage.success('已退出登录')
    await router.replace({ path: '/login', query: { role: 'admin' } })
  } else if (command === 'storefront') {
    await router.push('/storefront')
  }
}
</script>

<template>
  <el-container class="admin-layout">
    <el-aside width="232px" class="admin-aside">
      <div class="admin-brand">
        <div class="admin-brand-logo">SP</div>
        <div>
          <strong>Smart Product</strong>
          <span>商品管理中心</span>
        </div>
      </div>

      <el-menu :default-active="route.path" router class="admin-menu">
        <el-menu-item index="/admin">
          <el-icon><House /></el-icon>
          <span>工作台</span>
        </el-menu-item>
        <el-menu-item index="/admin/products">
          <el-icon><Goods /></el-icon>
          <span>商品管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/categories">
          <el-icon><Folder /></el-icon>
          <span>分类管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/brands">
          <el-icon><Collection /></el-icon>
          <span>品牌管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/inventory">
          <el-icon><Box /></el-icon>
          <span>库存管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/orders">
          <el-icon><Goods /></el-icon>
          <span>订单管理</span>
        </el-menu-item>
        <el-menu-item index="/admin/after-sales">
          <el-icon><Collection /></el-icon>
          <span>售后审核</span>
        </el-menu-item>
        <el-menu-item index="/storefront">
          <el-icon><Shop /></el-icon>
          <span>商城首页</span>
        </el-menu-item>
      </el-menu>

      <div class="aside-footer">
        <span>Vue 3 · Spring Cloud</span>
      </div>
    </el-aside>

    <el-container>
      <el-header class="admin-header" height="68px">
        <div>
          <h1>{{ pageTitle }}</h1>
          <p>商品全生命周期管理</p>
        </div>

        <el-dropdown trigger="click" @command="handleCommand">
          <button class="user-menu-trigger">
            <span class="user-avatar"><el-icon><User /></el-icon></span>
            <span class="user-summary">
              <strong>{{ auth.user?.nickname }}</strong>
              <small>{{ roleName }}</small>
            </span>
            <el-icon><ArrowDown /></el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="storefront">
                <el-icon><Shop /></el-icon>商城首页
              </el-dropdown-item>
              <el-dropdown-item command="logout" divided>
                <el-icon><SwitchButton /></el-icon>退出登录
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </el-header>

      <el-main class="admin-main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

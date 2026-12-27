<script setup lang="ts">
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useIdentityStore } from '../../../shared/stores/identity'
import { logoutSession } from '../../../shared/stores/session'

const router = useRouter()
const identity = useIdentityStore()

async function logout() {
  await logoutSession()
  ElMessage.success('已退出登录')
  await router.push('/login')
}
</script>

<template>
  <header class="storefront-header">
    <button class="storefront-logo" @click="router.push('/storefront')">Smart Product</button>
    <nav>
      <button @click="router.push('/storefront')">首页</button>
      <template v-if="identity.role === 'member'">
        <button @click="router.push('/cart')">购物车</button>
        <button @click="router.push('/orders')">我的订单</button>
        <button @click="router.push('/member/center')">会员中心</button>
      </template>
      <button v-if="identity.role === 'admin'" @click="router.push('/admin')">后台管理</button>
      <button v-if="identity.role === 'guest'" @click="router.push('/login')">登录 / 注册</button>
      <button v-else @click="logout">退出登录</button>
    </nav>
  </header>
</template>

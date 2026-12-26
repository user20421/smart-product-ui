<script setup lang="ts">
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useMemberStore } from '../../member/stores/auth'

const router = useRouter()
const member = useMemberStore()

async function logout() {
  await member.logout()
  ElMessage.success('已退出会员账号')
  await router.push('/storefront')
}
</script>

<template>
  <header class="storefront-header">
    <button class="storefront-logo" @click="router.push('/storefront')">Smart Product</button>
    <nav>
      <button @click="router.push('/storefront')">首页</button>
      <button @click="router.push('/cart')">购物车</button>
      <button v-if="member.isLoggedIn" @click="router.push('/orders')">我的订单</button>
      <button v-if="member.isLoggedIn" @click="router.push('/member/center')">会员中心</button>
      <button v-else @click="router.push('/member/login')">登录 / 注册</button>
      <button @click="router.push('/admin/login')">后台管理</button>
      <button v-if="member.isLoggedIn" @click="logout">退出</button>
    </nav>
  </header>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import StorefrontHeader from '../../storefront/components/StorefrontHeader.vue'
import { useMemberStore } from '../stores/auth'

const router = useRouter()
const route = useRoute()
const member = useMemberStore()
const form = reactive({ account: '', password: '' })
const errorMessage = ref('')

async function submit() {
  errorMessage.value = ''
  if (!form.account.trim() || !form.password) {
    errorMessage.value = '请输入用户名或手机号和密码'
    return
  }
  try {
    await member.login(form.account.trim(), form.password)
    ElMessage.success('登录成功')
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/storefront'
    await router.push(redirect)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登录失败'
  }
}
</script>

<template>
  <div>
    <StorefrontHeader />
    <main class="member-page">
      <section class="member-auth-card">
        <div class="member-auth-header">
          <span class="member-logo">SP</span>
          <div>
            <h1>会员登录</h1>
            <p>登录后加入购物车并管理收货地址</p>
          </div>
        </div>
        <el-alert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon style="margin-bottom: 18px" />
        <el-form :model="form" size="large" @keyup.enter="submit">
          <el-form-item>
            <el-input v-model="form.account" placeholder="用户名或手机号" autocomplete="username" />
          </el-form-item>
          <el-form-item>
            <el-input v-model="form.password" type="password" placeholder="密码" show-password autocomplete="current-password" />
          </el-form-item>
          <el-button type="primary" class="member-submit" :loading="member.loading" @click="submit">登录</el-button>
        </el-form>
        <div class="member-links">
          <el-button text @click="router.push('/member/register')">注册新账号</el-button>
          <el-button text @click="router.push('/storefront')">继续浏览商品</el-button>
        </div>
      </section>
    </main>
  </div>
</template>

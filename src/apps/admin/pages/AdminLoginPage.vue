<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const formRef = ref<FormInstance>()
const errorMessage = ref('')
const form = reactive({
  username: 'admin',
  password: 'Admin@123456',
})

const rules: FormRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

function fillAccount(type: 'admin' | 'viewer') {
  if (type === 'admin') {
    form.username = 'admin'
    form.password = 'Admin@123456'
  } else {
    form.username = 'viewer'
    form.password = 'Viewer@123456'
  }
  errorMessage.value = ''
}

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate()
  errorMessage.value = ''
  try {
    await auth.login(form.username.trim(), form.password)
    ElMessage.success('登录成功')
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/admin'
    await router.replace(redirect)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登录失败，请稍后重试'
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-intro">
      <div class="intro-brand">SMART PRODUCT</div>
      <h1>让商品管理<br>更清晰、更高效</h1>
      <p>统一管理分类、品牌、商品规格、库存和搜索，为业务提供可靠支持。</p>
      <div class="intro-tags">
        <span>微服务架构</span>
        <span>权限控制</span>
        <span>实时搜索</span>
      </div>
    </section>

    <section class="login-panel">
      <div class="login-card">
        <div class="login-card-header">
          <div class="login-logo">SP</div>
          <div>
            <h2>欢迎回来</h2>
            <p>登录商品管理后台</p>
          </div>
        </div>

        <el-alert
          v-if="errorMessage"
          :title="errorMessage"
          type="error"
          show-icon
          :closable="false"
          class="login-alert"
        />

        <el-form ref="formRef" :model="form" :rules="rules" size="large" @keyup.enter="submit">
          <el-form-item prop="username">
            <el-input v-model="form.username" placeholder="用户名" autocomplete="username" />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="密码"
              autocomplete="current-password"
              show-password
            />
          </el-form-item>
          <el-button type="primary" class="login-button" :loading="auth.loading" @click="submit">
            登 录
          </el-button>
        </el-form>

        <div class="demo-accounts">
          <span>本地体验账号</span>
          <div class="demo-account-buttons">
            <el-button text @click="fillAccount('admin')">管理员</el-button>
            <el-button text @click="fillAccount('viewer')">只读用户</el-button>
          </div>
        </div>

        <el-button text class="storefront-link" @click="router.push('/storefront')">
          返回商城首页
        </el-button>
      </div>
    </section>
  </main>
</template>

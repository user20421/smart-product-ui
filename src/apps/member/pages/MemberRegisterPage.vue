<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import StorefrontHeader from '../../storefront/components/StorefrontHeader.vue'
import { useMemberStore } from '../stores/auth'
import { registerMember } from '../../../shared/stores/session'

const router = useRouter()
const member = useMemberStore()
const errorMessage = ref('')
const form = reactive({
  username: '',
  phone: '',
  nickname: '',
  password: '',
  confirmPassword: '',
})

async function submit() {
  errorMessage.value = ''
  if (!form.username.trim() || !form.phone.trim() || !form.nickname.trim() || !form.password) {
    errorMessage.value = '请完整填写注册信息'
    return
  }
  if (form.password !== form.confirmPassword) {
    errorMessage.value = '两次输入的密码不一致'
    return
  }
  try {
    await registerMember({
      username: form.username.trim(),
      phone: form.phone.trim(),
      nickname: form.nickname.trim(),
      password: form.password,
      confirmPassword: form.confirmPassword,
    })
    ElMessage.success('注册成功，已自动登录')
    await router.push('/storefront')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '注册失败'
  }
}
</script>

<template>
  <div>
    <StorefrontHeader />
    <main class="member-page">
      <section class="member-auth-card member-register-card">
        <div class="member-auth-header">
          <span class="member-logo">SP</span>
          <div>
            <h1>注册会员</h1>
            <p>创建账号后即可使用购物车</p>
          </div>
        </div>
        <el-alert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon style="margin-bottom: 18px" />
        <el-form :model="form" size="large">
          <el-form-item><el-input v-model="form.username" placeholder="用户名（字母开头，4-32位）" /></el-form-item>
          <el-form-item><el-input v-model="form.phone" placeholder="手机号" /></el-form-item>
          <el-form-item><el-input v-model="form.nickname" placeholder="昵称" /></el-form-item>
          <el-form-item><el-input v-model="form.password" type="password" placeholder="密码（8-64位）" show-password /></el-form-item>
          <el-form-item><el-input v-model="form.confirmPassword" type="password" placeholder="确认密码" show-password /></el-form-item>
          <el-button type="primary" class="member-submit" :loading="member.loading" @click="submit">注册并登录</el-button>
        </el-form>
        <div class="member-links">
          <el-button text @click="router.push({ path: '/login', query: { role: 'member' } })">已有账号，去登录</el-button>
          <el-button text @click="router.push('/storefront')">继续浏览商品</el-button>
        </div>
      </section>
    </main>
  </div>
</template>

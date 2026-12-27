<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import StorefrontHeader from '../../storefront/components/StorefrontHeader.vue'
import { loginAsAdmin, loginAsMember, logoutSession } from '../../../shared/stores/session'
import { useAuthStore } from '../../admin/stores/auth'
import { useMemberStore } from '../../member/stores/auth'

const router = useRouter()
const route = useRoute()
const member = useMemberStore()
const admin = useAuthStore()
const selectedRole = ref<'member' | 'admin'>(route.query.role === 'admin' ? 'admin' : 'member')
const form = reactive({ account: '', password: '' })
const errorMessage = ref('')
const title = computed(() => selectedRole.value === 'member' ? '会员登录' : '管理员登录')
const subtitle = computed(() => selectedRole.value === 'member'
  ? '登录后加入购物车并管理订单'
  : '登录后进入商品管理后台')
const accountPlaceholder = computed(() => selectedRole.value === 'member' ? '用户名或手机号' : '管理员用户名')
const loading = computed(() => selectedRole.value === 'member' ? member.loading : admin.loading)

function selectRole(role: 'member' | 'admin') {
  selectedRole.value = role
  errorMessage.value = ''
  form.account = ''
  form.password = ''
  router.replace({ query: { ...route.query, role } })
}

function fillAdminAccount() {
  form.account = 'admin'
  form.password = 'Admin@123456'
}

async function submit() {
  errorMessage.value = ''
  if (!form.account.trim() || !form.password) {
    errorMessage.value = '请输入账号和密码'
    return
  }
  try {
    if (selectedRole.value === 'member') {
      await loginAsMember(form.account.trim(), form.password)
      ElMessage.success('会员登录成功')
      const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
        ? route.query.redirect
        : '/storefront'
      await router.push(redirect)
    } else {
      await loginAsAdmin(form.account.trim(), form.password)
      ElMessage.success('管理员登录成功')
      await router.push('/admin')
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登录失败'
  }
}

async function browseAsGuest() {
  await logoutSession()
  await router.push('/storefront')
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
            <h1>{{ title }}</h1>
            <p>{{ subtitle }}</p>
          </div>
        </div>

        <div class="login-role-actions">
          <el-button :type="selectedRole === 'member' ? 'primary' : 'default'" @click="selectRole('member')">
            会员登录
          </el-button>
          <el-button text @click="selectRole('admin')">管理员登录</el-button>
        </div>

        <el-alert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon style="margin-bottom: 18px" />
        <el-form :model="form" size="large" @keyup.enter="submit">
          <el-form-item>
            <el-input v-model="form.account" :placeholder="accountPlaceholder" autocomplete="username" />
          </el-form-item>
          <el-form-item>
            <el-input v-model="form.password" type="password" placeholder="密码" show-password autocomplete="current-password" />
          </el-form-item>
          <el-button type="primary" class="member-submit" :loading="loading" @click="submit">登录</el-button>
        </el-form>

        <div class="member-links">
          <el-button v-if="selectedRole === 'member'" text @click="router.push('/member/register')">注册新账号</el-button>
          <el-button v-else text @click="fillAdminAccount">使用演示管理员账号</el-button>
          <el-button text @click="browseAsGuest">游客浏览</el-button>
        </div>
      </section>
    </main>
  </div>
</template>

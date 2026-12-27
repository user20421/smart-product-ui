import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getCurrentUserApi, loginApi, logoutApi } from '../api/auth'
import type { UserProfile } from '../types'

export const ADMIN_TOKEN_KEY = 'smart-product-token'
export const ADMIN_USER_KEY = 'smart-product-user'
const TOKEN_KEY = ADMIN_TOKEN_KEY
const USER_KEY = ADMIN_USER_KEY

function readUser(): UserProfile | null {
  const value = localStorage.getItem(USER_KEY)
  if (!value) return null
  try {
    return JSON.parse(value) as UserProfile
  } catch {
    localStorage.removeItem(USER_KEY)
    return null
  }
}

export const useAuthStore = defineStore('admin-auth', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) || '')
  const user = ref<UserProfile | null>(readUser())
  const loading = ref(false)

  const isLoggedIn = computed(() => Boolean(token.value && user.value))
  const canManageProducts = computed(() => hasPermission('product:manage'))

  function hasPermission(permission: string) {
    const permissions = user.value?.permissions || []
    return permissions.includes('*') || permissions.includes(permission)
  }

  function syncFromStorage() {
    token.value = localStorage.getItem(TOKEN_KEY) || ''
    user.value = readUser()
  }

  function saveSession(accessToken: string, profile: UserProfile) {
    token.value = accessToken
    user.value = profile
    localStorage.setItem(TOKEN_KEY, accessToken)
    localStorage.setItem(USER_KEY, JSON.stringify(profile))
  }

  function clearSession() {
    token.value = ''
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  }

  async function login(username: string, password: string) {
    loading.value = true
    try {
      const result = await loginApi(username, password)
      saveSession(result.accessToken, result.user)
    } finally {
      loading.value = false
    }
  }

  async function refreshUser() {
    if (!token.value) return
    user.value = await getCurrentUserApi()
    localStorage.setItem(USER_KEY, JSON.stringify(user.value))
  }

  async function logout() {
    if (token.value) {
      try {
        await logoutApi()
      } catch {
        clearSession()
        return
      }
    }
    clearSession()
  }

  return {
    token,
    user,
    loading,
    isLoggedIn,
    canManageProducts,
    hasPermission,
    login,
    logout,
    refreshUser,
    clearSession,
    syncFromStorage,
  }
})

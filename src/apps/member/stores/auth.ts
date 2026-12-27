import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getCurrentMemberApi, memberLoginApi, memberLogoutApi, memberRegisterApi, updateMemberProfileApi } from '../api/auth'
import type { MemberProfile } from '../types'

export const MEMBER_TOKEN_KEY = 'smart-product-member-token'
export const MEMBER_USER_KEY = 'smart-product-member-user'
const TOKEN_KEY = MEMBER_TOKEN_KEY
const USER_KEY = MEMBER_USER_KEY

function readUser(): MemberProfile | null {
  const value = localStorage.getItem(USER_KEY)
  if (!value) return null
  try {
    return JSON.parse(value) as MemberProfile
  } catch {
    localStorage.removeItem(USER_KEY)
    return null
  }
}

export const useMemberStore = defineStore('member-auth', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) || '')
  const user = ref<MemberProfile | null>(readUser())
  const loading = ref(false)
  const isLoggedIn = computed(() => Boolean(token.value && user.value))

  function syncFromStorage() {
    token.value = localStorage.getItem(TOKEN_KEY) || ''
    user.value = readUser()
  }

  function saveSession(accessToken: string, profile: MemberProfile) {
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

  async function login(account: string, password: string) {
    loading.value = true
    try {
      const result = await memberLoginApi(account, password)
      saveSession(result.accessToken, result.user)
    } finally {
      loading.value = false
    }
  }

  async function register(data: { username: string; phone: string; nickname: string; password: string; confirmPassword: string }) {
    loading.value = true
    try {
      const result = await memberRegisterApi(data)
      saveSession(result.accessToken, result.user)
    } finally {
      loading.value = false
    }
  }

  async function refreshUser() {
    if (!token.value) return
    user.value = await getCurrentMemberApi()
    localStorage.setItem(USER_KEY, JSON.stringify(user.value))
  }

  async function updateNickname(nickname: string, version: number) {
    user.value = await updateMemberProfileApi(nickname, version)
    localStorage.setItem(USER_KEY, JSON.stringify(user.value))
  }

  async function logout() {
    if (token.value) {
      try {
        await memberLogoutApi()
      } catch {
        clearSession()
        return
      }
    }
    clearSession()
  }

  return { token, user, loading, isLoggedIn, login, register, logout, refreshUser, updateNickname, clearSession, syncFromStorage }
})

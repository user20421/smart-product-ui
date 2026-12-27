import type { RouteLocationNormalized } from 'vue-router'
import { useAuthStore, ADMIN_TOKEN_KEY, ADMIN_USER_KEY } from '../../apps/admin/stores/auth'
import { useMemberStore, MEMBER_TOKEN_KEY, MEMBER_USER_KEY } from '../../apps/member/stores/auth'
import { IDENTITY_STORAGE_KEY, useIdentityStore, type ActiveRole } from './identity'
import { clearAiConversationApi } from '../../apps/member/api/ai'

let listening = false

export function initializeSession(route: RouteLocationNormalized) {
  const identity = useIdentityStore()
  const member = useMemberStore()
  const admin = useAuthStore()
  member.syncFromStorage()
  admin.syncFromStorage()

  if (!localStorage.getItem(IDENTITY_STORAGE_KEY)) {
    if (route.path.startsWith('/admin')) {
      identity.setRole(admin.isLoggedIn ? 'admin' : member.isLoggedIn ? 'member' : 'guest')
    } else if (member.isLoggedIn) {
      identity.setRole('member')
    } else {
      identity.setRole(admin.isLoggedIn ? 'admin' : 'guest')
    }
  }

  if (!listening) {
    window.addEventListener('storage', event => {
      if (event.key === IDENTITY_STORAGE_KEY) {
        identity.syncRole()
      } else if (event.key === MEMBER_TOKEN_KEY || event.key === MEMBER_USER_KEY) {
        member.syncFromStorage()
      } else if (event.key === ADMIN_TOKEN_KEY || event.key === ADMIN_USER_KEY) {
        admin.syncFromStorage()
      }
    })
    listening = true
  }
}

export function hasSession(role: ActiveRole) {
  if (role === 'guest') return true
  if (role === 'member') return useMemberStore().isLoggedIn
  return useAuthStore().isLoggedIn
}

export async function loginAsMember(account: string, password: string) {
  await logoutSession()
  await useMemberStore().login(account, password)
  useIdentityStore().setRole('member')
}

export async function loginAsAdmin(username: string, password: string) {
  await logoutSession()
  await useAuthStore().login(username, password)
  useIdentityStore().setRole('admin')
}

export async function registerMember(data: {
  username: string
  phone: string
  nickname: string
  password: string
  confirmPassword: string
}) {
  await logoutSession()
  await useMemberStore().register(data)
  useIdentityStore().setRole('member')
}

export async function logoutSession() {
  const identity = useIdentityStore()
  const member = useMemberStore()
  const conversationId = member.user ? sessionStorage.getItem(`smart-product-ai-conversation:${member.user.id}`) : null
  if (member.user && conversationId) {
    sessionStorage.removeItem(`smart-product-ai-conversation:${member.user.id}`)
    try {
      await clearAiConversationApi(conversationId)
    } catch {
    }
  }
  await Promise.allSettled([member.logout(), useAuthStore().logout()])
  identity.setRole('guest')
}

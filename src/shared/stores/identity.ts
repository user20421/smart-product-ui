import { ref } from 'vue'
import { defineStore } from 'pinia'

export type ActiveRole = 'guest' | 'member' | 'admin'
export const IDENTITY_STORAGE_KEY = 'smart-product-active-role'

function readRole(): ActiveRole {
  const value = localStorage.getItem(IDENTITY_STORAGE_KEY)
  return value === 'member' || value === 'admin' ? value : 'guest'
}

export const useIdentityStore = defineStore('active-identity', () => {
  const role = ref<ActiveRole>(readRole())

  function setRole(value: ActiveRole) {
    role.value = value
    localStorage.setItem(IDENTITY_STORAGE_KEY, value)
  }

  function syncRole() {
    role.value = readRole()
  }

  return { role, setRole, syncRole }
})

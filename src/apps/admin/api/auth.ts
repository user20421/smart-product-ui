import { get, post } from '../../../shared/api/http'
import type { LoginResponse, UserProfile } from '../types'

export function loginApi(username: string, password: string) {
  return post<LoginResponse>('/auth/login', { username, password })
}

export function getCurrentUserApi() {
  return get<UserProfile>('/auth/me')
}

export function logoutApi() {
  return post<void>('/auth/logout')
}

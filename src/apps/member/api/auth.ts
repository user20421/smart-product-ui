import { get, post, put } from '../../../shared/api/http'
import type { MemberLoginResponse, MemberProfile } from '../types'

export function memberLoginApi(account: string, password: string) {
  return post<MemberLoginResponse>('/member/auth/login', { account, password })
}

export function memberRegisterApi(data: {
  username: string
  phone: string
  nickname: string
  password: string
  confirmPassword: string
}) {
  return post<MemberLoginResponse>('/member/auth/register', data)
}

export function memberLogoutApi() {
  return post<void>('/member/auth/logout')
}

export function getCurrentMemberApi() {
  return get<MemberProfile>('/member/me')
}

export function updateMemberProfileApi(nickname: string, version: number) {
  return put<MemberProfile>('/member/me', { nickname, version })
}

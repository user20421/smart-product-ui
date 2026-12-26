import { get, post, put } from '../../../shared/api/http'
import http from '../../../shared/api/http'
import type { MemberAddress, AddressPayload, AddressUpdatePayload } from '../types'

export function getAddressesApi() {
  return get<MemberAddress[]>('/member/addresses')
}

export function createAddressApi(data: AddressPayload) {
  return post<MemberAddress>('/member/addresses', data)
}

export function updateAddressApi(id: string, data: AddressUpdatePayload) {
  return put<MemberAddress>(`/member/addresses/${id}`, data)
}

export function setDefaultAddressApi(id: string) {
  return post<MemberAddress>(`/member/addresses/${id}/default`)
}

export function deleteAddressApi(id: string) {
  return http.delete(`/member/addresses/${id}`)
}

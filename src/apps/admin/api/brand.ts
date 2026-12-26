import { get, post, put } from '../../../shared/api/http'
import type { PageResponse } from '../../../shared/types/api'
import type { Brand, EnableStatus } from '../types'

export interface BrandQuery extends Record<string, unknown> {
  pageNum: number
  pageSize: number
  keyword?: string
  status?: string
}

export interface BrandPayload {
  name: string
  englishName: string
  logoUrl: string | null
  firstLetter: string
  description: string | null
  sort: number
  status: EnableStatus
}

export interface BrandUpdatePayload extends BrandPayload {
  version: number
}

export function getBrandPageApi(params: BrandQuery) {
  return get<PageResponse<Brand>>('/admin/brands', params)
}

export function createBrandApi(data: BrandPayload) {
  return post<Brand>('/admin/brands', data)
}

export function updateBrandApi(id: string, data: BrandUpdatePayload) {
  return put<Brand>(`/admin/brands/${id}`, data)
}

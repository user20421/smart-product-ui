import { get, post, put } from '../../../shared/api/http'
import type { PageResponse } from '../../../shared/types/api'
import type { Product, ProductPayload, ProductUpdatePayload, Sku, SkuPayload, SkuUpdatePayload } from '../types'

export interface ProductQuery extends Record<string, unknown> {
  pageNum: number
  pageSize: number
  keyword?: string
  categoryId?: string
  brandId?: string
  status?: string
}

export function getProductsApi(params: ProductQuery) {
  return get<PageResponse<Product>>('/admin/products', params)
}

export function getProductApi(id: string) {
  return get<Product>(`/admin/products/${id}`)
}

export function createProductApi(data: ProductPayload) {
  return post<Product>('/admin/products', data)
}

export function updateProductApi(id: string, data: ProductUpdatePayload) {
  return put<Product>(`/admin/products/${id}`, data)
}

export function onShelfApi(id: string, version: number) {
  return post<Product>(`/admin/products/${id}/on-shelf`, { version })
}

export function offShelfApi(id: string, version: number) {
  return post<Product>(`/admin/products/${id}/off-shelf`, { version })
}

export function getSkusApi(spuId: string) {
  return get<Sku[]>(`/admin/products/${spuId}/skus`)
}

export function createSkuApi(spuId: string, data: SkuPayload) {
  return post<Sku>(`/admin/products/${spuId}/skus`, data)
}

export function updateSkuApi(skuId: string, data: SkuUpdatePayload) {
  return put<Sku>(`/admin/skus/${skuId}`, data)
}

import { get } from '../../../shared/api/http'
import type { PageResponse } from '../../../shared/types/api'
import type { Brand, CategoryNode } from '../../admin/types'
import type { StorefrontProduct, StorefrontSearchQuery } from '../types'

export function searchProductsApi(params: StorefrontSearchQuery) {
  return get<PageResponse<StorefrontProduct>>('/open/products/search', params)
}

export function getStorefrontProductApi(id: string) {
  return get<StorefrontProduct>(`/open/products/${id}`)
}

export function getPublicCategoryTreeApi() {
  return get<CategoryNode[]>('/open/categories/tree')
}

export function getPublicBrandsApi() {
  return get<Brand[]>('/open/brands')
}

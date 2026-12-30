import { get } from '../../../shared/api/http'
import type { CursorPageResponse } from '../../../shared/types/api'
import type { Brand, CategoryNode } from '../../admin/types'
import type { StorefrontProduct, StorefrontSearchQuery } from '../types'

export function searchProductsApi(params: StorefrontSearchQuery) {
  return get<CursorPageResponse<StorefrontProduct>>('/open/products/search/cursor', params)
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

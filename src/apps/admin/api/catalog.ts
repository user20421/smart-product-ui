import { get } from '../../../shared/api/http'
import type { PageResponse } from '../../../shared/types/api'
import type { Brand, CategoryNode } from '../types'

export function getCategoryTreeApi() {
  return get<CategoryNode[]>('/admin/categories/tree')
}

export function getBrandsApi(keyword?: string) {
  return get<PageResponse<Brand>>('/admin/brands', { pageNum: 1, pageSize: 100, keyword })
}

import { post, put } from '../../../shared/api/http'
import type { CategoryNode, EnableStatus } from '../types'

export interface CategoryPayload {
  parentId: string
  name: string
  sort: number
  status: EnableStatus
}

export interface CategoryUpdatePayload extends CategoryPayload {
  version: number
}

export function createCategoryApi(data: CategoryPayload) {
  return post<CategoryNode>('/admin/categories', data)
}

export function updateCategoryApi(id: string, data: CategoryUpdatePayload) {
  return put<CategoryNode>(`/admin/categories/${id}`, data)
}

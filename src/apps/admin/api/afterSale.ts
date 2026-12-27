import { get, post } from '../../../shared/api/http'
import type { PageResponse } from '../../../shared/types/api'
import type { AfterSale, AfterSaleStatus } from '../../member/types/order'

export function getAfterSalesApi(params: {
  pageNum: number
  pageSize: number
  status?: AfterSaleStatus
  orderNo?: string
}) {
  return get<PageResponse<AfterSale>>('/admin/after-sales', params)
}

export function approveAfterSaleApi(id: string) {
  return post<AfterSale>(`/admin/after-sales/${id}/approve`)
}

export function rejectAfterSaleApi(id: string) {
  return post<AfterSale>(`/admin/after-sales/${id}/reject`)
}

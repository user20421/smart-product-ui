import { get, post } from '../../../shared/api/http'
import type { PageResponse } from '../../../shared/types/api'
import type { Order, OrderStatus } from '../../member/types/order'

export function getAdminOrdersApi(params: {
  pageNum: number
  pageSize: number
  status?: OrderStatus
  orderNo?: string
}) {
  return get<PageResponse<Order>>('/admin/orders', params)
}

export function shipOrderApi(id: string) {
  return post<Order>(`/admin/orders/${id}/ship`)
}

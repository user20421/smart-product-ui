import { get, post } from '../../../shared/api/http'
import type { PageResponse } from '../../../shared/types/api'
import type { CreateOrderPayload, Order, OrderStatus } from '../types/order'

export function createOrderApi(data: CreateOrderPayload) {
  return post<Order>('/orders', data)
}

export function getOrdersApi(params: { pageNum: number; pageSize: number; status?: OrderStatus }) {
  return get<PageResponse<Order>>('/orders', params)
}

export function getOrderApi(id: string) {
  return get<Order>(`/orders/${id}`)
}

export function payOrderApi(id: string, requestNo = crypto.randomUUID()) {
  return post<Order>(`/orders/${id}/pay`, { requestNo })
}

export function cancelOrderApi(id: string) {
  return post<Order>(`/orders/${id}/cancel`)
}

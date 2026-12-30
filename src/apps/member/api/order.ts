import { get, post } from '../../../shared/api/http'
import type { CursorPageResponse } from '../../../shared/types/api'
import type { AfterSale, AfterSaleCreatePayload, CreateOrderPayload, Order, OrderStatus } from '../types/order'

export function createOrderApi(data: CreateOrderPayload) {
  return post<Order>('/orders', data)
}

export function getOrdersApi(params: { cursor?: string; pageSize: number; status?: OrderStatus }) {
  return get<CursorPageResponse<Order>>('/orders/cursor', params)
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

export function confirmOrderApi(id: string) {
  return post<Order>(`/orders/${id}/confirm`)
}

export function applyAfterSaleApi(orderId: string, data: AfterSaleCreatePayload) {
  return post<AfterSale>(`/orders/${orderId}/after-sales`, data)
}

export function getAfterSalesApi(orderId: string) {
  return get<AfterSale[]>(`/orders/${orderId}/after-sales`)
}

import { get, post, put } from '../../../shared/api/http'
import http from '../../../shared/api/http'
import type { AddCartItemPayload, Cart, UpdateCartItemPayload } from '../types/cart'

export function getCartApi() {
  return get<Cart>('/cart')
}

export function addCartItemApi(data: AddCartItemPayload) {
  return post<Cart>('/cart/items', data)
}

export function updateCartItemApi(id: string, data: UpdateCartItemPayload) {
  return put<Cart>(`/cart/items/${id}`, data)
}

export function deleteCartItemApi(id: string) {
  return http.delete<Cart>(`/cart/items/${id}`).then((response) => response.data)
}

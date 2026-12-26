export type OrderStatus = 'PENDING_PAYMENT' | 'PAYING' | 'PAID' | 'CANCELLING' | 'CANCELLED'

export interface OrderItem {
  id: string
  skuId: string
  spuId: string
  skuNo: string
  skuName: string
  specs: { name: string; value: string }[]
  imageUrl: string | null
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface Order {
  id: string
  orderNo: string
  status: OrderStatus
  totalQuantity: number
  totalAmount: number
  receiverName: string
  receiverPhone: string
  fullAddress: string
  createdAt: string
  cancelledAt: string | null
  paidAt: string | null
  expiresAt: string
  version: number
  items: OrderItem[]
}

export interface CreateOrderPayload {
  addressId: string
  requestNo: string
}

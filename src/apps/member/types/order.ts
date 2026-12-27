export type OrderStatus = 'PENDING_PAYMENT' | 'PAYING' | 'PAID' | 'SHIPPED' | 'COMPLETED' | 'CANCELLING' | 'CANCELLED'
export type OrderAfterSaleStatus = 'NONE' | 'PENDING' | 'PARTIAL_REFUNDED' | 'REFUNDED' | 'REJECTED'
export type AfterSaleStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED'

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
  refundedQuantity: number
  availableAfterSaleQuantity: number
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
  carrier: string | null
  trackingNo: string | null
  shippedAt: string | null
  receivedAt: string | null
  afterSaleStatus: OrderAfterSaleStatus
  refundedQuantity: number
  refundAmount: number
  expiresAt: string
  version: number
  items: OrderItem[]
}

export interface AfterSaleItem {
  orderItemId: string
  skuId: string
  skuName: string
  quantity: number
  unitPrice: number
  refundAmount: number
}

export interface AfterSale {
  id: string
  afterSaleNo: string
  orderId: string
  orderNo: string
  status: AfterSaleStatus
  reason: string | null
  totalQuantity: number
  refundAmount: number
  createdAt: string
  reviewedAt: string | null
  completedAt: string | null
  items: AfterSaleItem[]
}

export interface AfterSaleCreatePayload {
  requestNo: string
  reason: string
  items: { orderItemId: string; quantity: number }[]
}

export interface CreateOrderPayload {
  addressId: string
  requestNo: string
}

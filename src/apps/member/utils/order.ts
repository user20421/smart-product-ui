import type { OrderStatus } from '../types/order'

export const orderStatusMeta: Record<OrderStatus, { label: string; type: 'warning' | 'info' }> = {
  PENDING_PAYMENT: { label: '待支付', type: 'warning' },
  CANCELLED: { label: '已取消', type: 'info' },
}

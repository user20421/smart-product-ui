import type { OrderStatus } from '../types/order'

export const orderStatusMeta: Record<OrderStatus, { label: string; type: 'warning' | 'info' | 'success' | 'primary' }> = {
  PENDING_PAYMENT: { label: '待支付', type: 'warning' },
  PAYING: { label: '支付中', type: 'primary' },
  PAID: { label: '已支付', type: 'success' },
  CANCELLING: { label: '取消中', type: 'warning' },
  CANCELLED: { label: '已取消', type: 'info' },
}

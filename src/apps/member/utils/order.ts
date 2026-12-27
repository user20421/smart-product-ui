import type { AfterSaleStatus, OrderAfterSaleStatus, OrderStatus } from '../types/order'

export const orderStatusMeta: Record<OrderStatus, { label: string; type: 'warning' | 'info' | 'success' | 'primary' }> = {
  PENDING_PAYMENT: { label: '待支付', type: 'warning' },
  PAYING: { label: '支付中', type: 'primary' },
  PAID: { label: '已支付', type: 'success' },
  SHIPPED: { label: '已发货', type: 'primary' },
  COMPLETED: { label: '已完成', type: 'success' },
  CANCELLING: { label: '取消中', type: 'warning' },
  CANCELLED: { label: '已取消', type: 'info' },
}

export const orderAfterSaleStatusMeta: Record<OrderAfterSaleStatus, { label: string; type: 'warning' | 'info' | 'success' | 'primary' }> = {
  NONE: { label: '无售后', type: 'info' },
  PENDING: { label: '售后审核中', type: 'warning' },
  PARTIAL_REFUNDED: { label: '部分退款', type: 'primary' },
  REFUNDED: { label: '全部退款', type: 'success' },
  REJECTED: { label: '售后已拒绝', type: 'info' },
}

export const afterSaleStatusMeta: Record<AfterSaleStatus, { label: string; type: 'warning' | 'info' | 'success' | 'primary' }> = {
  PENDING: { label: '待审核', type: 'warning' },
  APPROVED: { label: '处理中', type: 'primary' },
  REJECTED: { label: '已拒绝', type: 'info' },
  COMPLETED: { label: '退款完成', type: 'success' },
}

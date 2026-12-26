import type { ProductStatus, Sku } from '../types'

export const productStatusMeta: Record<ProductStatus, { label: string; type: 'success' | 'info' | 'warning' | 'danger' }> = {
  DRAFT: { label: '草稿', type: 'info' },
  PENDING: { label: '待审核', type: 'warning' },
  APPROVED: { label: '审核通过', type: 'success' },
  ON_SHELF: { label: '已上架', type: 'success' },
  OFF_SHELF: { label: '已下架', type: 'warning' },
  REJECTED: { label: '审核驳回', type: 'danger' },
}

export function getProductStatusMeta(status: ProductStatus) {
  return productStatusMeta[status]
}

export function formatDateTime(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('zh-CN', { hour12: false })
}

export function formatSpecs(sku: Sku) {
  return sku.specs.map((spec) => `${spec.specName}：${spec.specValue}`).join(' / ')
}

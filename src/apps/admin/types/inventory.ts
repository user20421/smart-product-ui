import type { EnableStatus } from './index'

export interface Warehouse {
  id: string
  code: string
  name: string
  status: EnableStatus
}

export interface InventoryStock {
  id: string
  warehouseId: string
  skuId: string
  availableQty: number
  lockedQty: number
  version: number
  updatedAt: string
}

export interface InventoryFlow {
  id: string
  flowNo: string
  requestNo: string
  warehouseId: string
  skuId: string
  bizType: string
  operationType: 'INBOUND' | 'OUTBOUND' | 'RESERVE' | 'RELEASE' | 'DEDUCT' | 'RESTOCK'
  changeQty: number
  beforeQty: number
  afterQty: number
  operatorId: string
  remark: string | null
  createdAt: string
}

export interface StockAdjustPayload {
  warehouseId: string
  skuId: string
  quantity: number
  requestNo: string
  remark: string | null
}

export interface StockAdjustResponse extends StockAdjustPayload {
  flowNo: string
  operationType: 'INBOUND' | 'OUTBOUND'
  changeQty: number
  beforeQty: number
  afterQty: number
  availableQty: number
  lockedQty: number
  version: number
}

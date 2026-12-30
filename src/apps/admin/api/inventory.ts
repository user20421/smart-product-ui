import { get, post } from '../../../shared/api/http'
import type { PageResponse } from '../../../shared/types/api'
import type { InventoryFlow, InventoryStock, StockAdjustPayload, StockAdjustResponse, Warehouse } from '../types/inventory'

export function getWarehousesApi() {
  return get<Warehouse[]>('/admin/warehouses')
}

export function getStocksApi(params: Record<string, unknown>) {
  return get<PageResponse<InventoryStock>>('/admin/inventory/stocks', params)
}

export function getFlowsApi(params: Record<string, unknown>) {
  return get<PageResponse<InventoryFlow>>('/admin/inventory/flows', params)
}

export function inboundStockApi(data: StockAdjustPayload) {
  return post<StockAdjustResponse>('/admin/inventory/stocks/inbound', data)
}

export function outboundStockApi(data: StockAdjustPayload) {
  return post<StockAdjustResponse>('/admin/inventory/stocks/outbound', data)
}

import { get, post } from '../../../shared/api/http'

export type InspectionSeverity = 'INFO' | 'WARNING' | 'CRITICAL'
export type InspectionStatus = 'SUCCESS' | 'PARTIAL' | 'FAILED'

export interface InspectionFinding {
  id: string
  type: string
  severity: InspectionSeverity
  title: string
  evidence: Record<string, unknown>
  recommendation: string
}

export interface InspectionSourceReport {
  source: string
  status: 'SUCCESS' | 'FAILED'
  error: string | null
  findings: InspectionFinding[]
}

export interface InspectionReport {
  status: InspectionStatus
  riskLevel: 'NONE' | InspectionSeverity
  generatedAt: string
  requestedBy: string
  summary: string | null
  sources: InspectionSourceReport[]
}

export function runInspectionApi() {
  return post<InspectionReport>('/admin/inspections/run')
}

export function getLatestInspectionApi() {
  return get<InspectionReport | null>('/admin/inspections/latest')
}

export type InspectionActionStatus = 'NO_ACTION' | 'PENDING' | 'EXECUTING' | 'SUCCEEDED' | 'FAILED' | 'UNKNOWN' | 'CANCELLED' | 'EXPIRED'

export interface InspectionAction {
  actionId: string
  type: 'REINDEX'
  status: InspectionActionStatus
  message: string
  preview: {
    backend?: string
    mysqlOnShelfCount?: number
    elasticsearchDocumentCount?: number
    difference?: number
    outboxPendingCount?: number
  }
  createdAt: string
  expiresAt: string
}

export function prepareReindexApi() {
  return post<InspectionAction>('/admin/inspections/actions/reindex/prepare')
}

export function confirmInspectionActionApi(actionId: string) {
  return post<InspectionAction>(`/admin/inspections/actions/${actionId}/confirm`, undefined, { timeout: 120000 })
}

export function cancelInspectionActionApi(actionId: string) {
  return post<InspectionAction>(`/admin/inspections/actions/${actionId}/cancel`)
}

export function refreshInspectionActionApi(actionId: string) {
  return get<InspectionAction>(`/admin/inspections/actions/${actionId}`)
}

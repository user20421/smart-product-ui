export interface ApiResponse<T> {
  code: string
  message: string
  data: T
  timestamp: string
}

export interface PageResponse<T> {
  records: T[]
  total: number
  pageNum: number
  pageSize: number
  pages: number
}

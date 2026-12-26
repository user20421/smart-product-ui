import axios, { AxiosError } from 'axios'
import type { AxiosRequestConfig } from 'axios'
import type { ApiResponse } from '../types/api'

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

function isMemberRequest(url?: string) {
  return Boolean(url?.startsWith('/member') || url?.startsWith('/cart') || url?.startsWith('/orders'))
}

http.interceptors.request.use((config) => {
  const tokenKey = isMemberRequest(config.url) ? 'smart-product-member-token' : 'smart-product-token'
  const token = localStorage.getItem(tokenKey)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response) => {
    const body = response.data as ApiResponse<unknown>
    if (body.code !== 'SUCCESS') {
      return Promise.reject(new Error(body.message || '请求失败'))
    }
    return response
  },
  (error: AxiosError<ApiResponse<unknown>>) => {
    if (error.response?.status === 401) {
      const memberRequest = isMemberRequest(error.config?.url)
      const prefix = memberRequest ? 'smart-product-member' : 'smart-product'
      const loginPath = memberRequest ? '/member/login' : '/admin/login'
      localStorage.removeItem(`${prefix}-token`)
      localStorage.removeItem(`${prefix}-user`)
      if (window.location.pathname !== loginPath) {
        window.location.assign(loginPath)
      }
    }
    const message = error.response?.data?.message || error.message || '网络请求失败'
    return Promise.reject(new Error(message))
  },
)

export async function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const response = await http.get<ApiResponse<T>>(url, { params })
  return response.data.data
}

export async function post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const response = await http.post<ApiResponse<T>>(url, data, config)
  return response.data.data
}

export async function put<T>(url: string, data?: unknown): Promise<T> {
  const response = await http.put<ApiResponse<T>>(url, data)
  return response.data.data
}

export default http

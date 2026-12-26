import { post } from '../../../shared/api/http'

export interface ImageUploadResult {
  objectKey: string
  url: string
  originalFilename: string
  size: number
  contentType: string
}

export function uploadImageApi(file: File, spuId?: string) {
  const data = new FormData()
  data.append('file', file)
  if (spuId) data.append('spuId', spuId)
  return post<ImageUploadResult>('/admin/files/images', data, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

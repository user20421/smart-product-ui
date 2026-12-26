export interface UserProfile {
  id: string
  username: string
  nickname: string
  roles: string[]
  permissions: string[]
}

export interface LoginResponse {
  tokenType: string
  accessToken: string
  expiresIn: number
  user: UserProfile
}

export type ProductStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'ON_SHELF' | 'OFF_SHELF' | 'REJECTED'
export type EnableStatus = 'ENABLED' | 'DISABLED'

export interface CategoryNode {
  id: string
  parentId: string
  name: string
  level: number
  path: string
  sort: number
  status: EnableStatus
  createdAt: string
  updatedAt: string
  version: number
  children: CategoryNode[]
}

export interface Brand {
  id: string
  name: string
  englishName: string
  logoUrl: string | null
  firstLetter: string
  description: string | null
  sort: number
  status: EnableStatus
  createdAt: string
  updatedAt: string
  version: number
}

export interface Product {
  id: string
  spuNo: string
  categoryId: string
  categoryName: string
  brandId: string
  brandName: string
  name: string
  subTitle: string | null
  mainImage: string | null
  detailHtml: string | null
  status: ProductStatus
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  version: number
}

export interface ProductPayload {
  categoryId: string
  brandId: string
  name: string
  subTitle: string | null
  mainImage: string | null
  detailHtml: string | null
}

export interface ProductUpdatePayload extends ProductPayload {
  version: number
}

export interface SkuSpec {
  specName: string
  specValue: string
  sort?: number
}

export interface Sku {
  id: string
  spuId: string
  skuNo: string
  skuName: string
  specs: SkuSpec[]
  price: number
  marketPrice: number | null
  barcode: string | null
  imageUrl: string | null
  status: EnableStatus
  createdAt: string
  updatedAt: string
  version: number
}

export interface SkuPayload {
  specs: SkuSpec[]
  price: number
  marketPrice: number | null
  barcode: string | null
  imageUrl: string | null
  status: EnableStatus
}

export interface SkuUpdatePayload extends SkuPayload {
  version: number
}

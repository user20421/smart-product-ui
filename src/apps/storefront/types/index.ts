export interface StorefrontSpec {
  name: string
  value: string
}

export interface StorefrontSku {
  id: string
  skuNo: string
  skuName: string
  price: number
  marketPrice: number | null
  barcode: string | null
  imageUrl: string | null
  status: string
  specs: StorefrontSpec[]
}

export interface StorefrontProduct {
  id: string
  spuNo: string
  name: string
  subTitle: string | null
  mainImage: string | null
  categoryId: string
  categoryName: string
  categoryPath: string[]
  brandId: string
  brandName: string
  minPrice: number
  maxPrice: number
  updatedAt: string
  skus: StorefrontSku[]
}

export interface StorefrontSearchQuery extends Record<string, unknown> {
  pageNum: number
  pageSize: number
  keyword?: string
  categoryId?: string
  brandId?: string
  minPrice?: number
  maxPrice?: number
}

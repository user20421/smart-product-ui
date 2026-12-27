export interface PromotionSku {
  id: string
  skuNo: string
  skuName: string
  originalPrice: number
  promotionPrice: number
  imageUrl: string | null
  specs: { name: string; value: string }[]
}

export interface PromotionProduct {
  id: string
  spuNo: string
  name: string
  subTitle: string | null
  mainImage: string | null
  categoryName: string
  brandName: string
  minOriginalPrice: number
  maxOriginalPrice: number
  minPromotionPrice: number
  maxPromotionPrice: number
  skus: PromotionSku[]
}

export interface PromotionWindow {
  startAt: string
  endAt: string
  products: PromotionProduct[]
}

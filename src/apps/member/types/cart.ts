export interface CartItem {
  id: string
  skuId: string
  skuName: string
  skuPrice: number
  imageUrl: string | null
  quantity: number
  selected: boolean
  lineTotal: number
  version: number
}

export interface Cart {
  items: CartItem[]
  totalQuantity: number
  totalAmount: number
  selectedQuantity: number
  selectedAmount: number
}

export interface AddCartItemPayload {
  skuId: string
  quantity: number
}

export interface UpdateCartItemPayload {
  quantity: number
  selected: boolean
  version: number
}

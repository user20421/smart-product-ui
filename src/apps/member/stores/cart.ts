import { ref } from 'vue'
import { defineStore } from 'pinia'
import { addCartItemApi, deleteCartItemApi, getCartApi, updateCartItemApi } from '../api/cart'
import type { Cart } from '../types/cart'

export const useCartStore = defineStore('member-cart', () => {
  const cart = ref<Cart>({ items: [], totalQuantity: 0, totalAmount: 0, selectedQuantity: 0, selectedAmount: 0 })
  const loading = ref(false)

  async function load() {
    loading.value = true
    try {
      cart.value = await getCartApi()
    } finally {
      loading.value = false
    }
  }

  async function addItem(skuId: string, quantity: number) {
    cart.value = await addCartItemApi({ skuId, quantity })
  }

  async function updateItem(id: string, quantity: number, selected: boolean, version: number) {
    cart.value = await updateCartItemApi(id, { quantity, selected, version })
  }

  async function deleteItem(id: string) {
    await deleteCartItemApi(id)
    await load()
  }

  return { cart, loading, load, addItem, updateItem, deleteItem }
})

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import StorefrontHeader from '../../storefront/components/StorefrontHeader.vue'
import AppImage from '../../../shared/components/AppImage.vue'
import { useCartStore } from '../stores/cart'
import type { CartItem } from '../types/cart'

const router = useRouter()
const cartStore = useCartStore()

onMounted(load)

async function load() {
  try {
    await cartStore.load()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '购物车加载失败')
  }
}

async function update(item: CartItem, quantity: number, selected: boolean) {
  try {
    await cartStore.updateItem(item.id, quantity, selected, item.version)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '购物车更新失败')
    await load()
  }
}

async function remove(item: CartItem) {
  try {
    await ElMessageBox.confirm(`确定删除“${item.skuName}”吗？`, '删除确认', {
      type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消',
    })
    await cartStore.deleteItem(item.id)
    ElMessage.success('已从购物车删除')
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '删除失败')
    }
  }
}

function checkout() {
  if (cartStore.cart.selectedQuantity === 0) {
    ElMessage.warning('请先选择要结算的商品')
    return
  }
  router.push('/checkout')
}
</script>

<template>
  <div>
    <StorefrontHeader />
    <main class="cart-page">
      <div class="page-toolbar">
        <div>
          <h2>我的购物车</h2>
          <p>管理商品数量，选择需要结算的 SKU</p>
        </div>
        <el-button @click="$router.push('/storefront')">继续选购</el-button>
      </div>

      <section class="page-card product-table-card">
        <el-table v-loading="cartStore.loading" :data="cartStore.cart.items" stripe>
          <el-table-column label="选择" width="65" align="center">
            <template #default="{ row }">
              <el-checkbox
                :model-value="row.selected"
                @change="(value: boolean) => update(row, row.quantity, value)"
              />
            </template>
          </el-table-column>
          <el-table-column label="商品" min-width="330">
            <template #default="{ row }">
              <div class="product-name-cell">
                <AppImage :src="row.imageUrl" :width="56" :height="56" :alt="row.skuName" />
                <div class="product-name-text">
                  <strong>{{ row.skuName }}</strong>
                  <small>SKU：{{ row.skuId }}</small>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="单价" width="120" align="right">
            <template #default="{ row }">¥{{ row.skuPrice.toFixed(2) }}</template>
          </el-table-column>
          <el-table-column label="数量" width="160" align="center">
            <template #default="{ row }">
              <el-input-number
                :model-value="row.quantity"
                :min="1"
                :max="99"
                @change="(value: number) => update(row, value, row.selected)"
              />
            </template>
          </el-table-column>
          <el-table-column label="小计" width="130" align="right">
            <template #default="{ row }">¥{{ row.lineTotal.toFixed(2) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="90" align="center">
            <template #default="{ row }">
              <el-button link type="danger" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-if="!cartStore.loading && cartStore.cart.items.length === 0" description="购物车暂无商品" />
      </section>

      <section class="page-card cart-summary">
        <div>
          <span>商品总数：<strong>{{ cartStore.cart.totalQuantity }}</strong></span>
          <span>已选数量：<strong>{{ cartStore.cart.selectedQuantity }}</strong></span>
          <span>已选金额：<strong class="cart-price">¥{{ cartStore.cart.selectedAmount.toFixed(2) }}</strong></span>
        </div>
        <el-button type="primary" :disabled="cartStore.cart.selectedQuantity === 0" @click="checkout">去结算</el-button>
      </section>
    </main>
  </div>
</template>

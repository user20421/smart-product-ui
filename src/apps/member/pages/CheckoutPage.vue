<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import StorefrontHeader from '../../storefront/components/StorefrontHeader.vue'
import AppImage from '../../../shared/components/AppImage.vue'
import { getAddressesApi } from '../api/address'
import { createOrderApi } from '../api/order'
import { useCartStore } from '../stores/cart'
import type { MemberAddress } from '../types'

const router = useRouter()
const cartStore = useCartStore()
const addresses = ref<MemberAddress[]>([])
const addressId = ref('')
const loading = ref(false)
const submitting = ref(false)
const requestNo = crypto.randomUUID()
const selectedItems = computed(() => cartStore.cart.items.filter((item) => item.selected))

onMounted(async () => {
  loading.value = true
  try {
    const [addressData] = await Promise.all([getAddressesApi(), cartStore.load()])
    addresses.value = addressData
    addressId.value = addressData.find((address) => address.isDefault)?.id || addressData[0]?.id || ''
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '结算信息加载失败')
  } finally {
    loading.value = false
  }
})

async function submit() {
  if (!addressId.value) {
    ElMessage.warning('请先选择收货地址')
    return
  }
  if (selectedItems.value.length === 0) {
    ElMessage.warning('请先选择要结算的商品')
    return
  }
  submitting.value = true
  try {
    const order = await createOrderApi({ addressId: addressId.value, requestNo })
    await cartStore.load()
    ElMessage.success('订单创建成功')
    await router.replace(`/orders/${order.id}`)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '订单创建失败')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div>
    <StorefrontHeader />
    <main v-loading="loading" class="checkout-page">
      <div class="page-toolbar">
        <div>
          <h2>确认订单</h2>
          <p>选择收货地址，确认本次购买的 SKU</p>
        </div>
        <el-button @click="router.push('/cart')">返回购物车</el-button>
      </div>

      <div class="checkout-grid">
        <section class="page-card">
          <div class="detail-section-header">
            <h3>收货地址</h3>
            <el-button link type="primary" @click="router.push('/member/center')">管理地址</el-button>
          </div>
          <el-radio-group v-if="addresses.length" v-model="addressId" class="address-list">
            <el-radio v-for="address in addresses" :key="address.id" :value="address.id" class="address-option">
              <div class="address-content">
                <strong>{{ address.receiverName }} · {{ address.receiverPhone }}</strong>
                <p>{{ address.province }}{{ address.city }}{{ address.district }}{{ address.detail }}</p>
                <el-tag v-if="address.isDefault" type="success" size="small">默认地址</el-tag>
              </div>
            </el-radio>
          </el-radio-group>
          <el-empty v-else description="请先添加收货地址">
            <el-button type="primary" @click="router.push('/member/center')">添加地址</el-button>
          </el-empty>
        </section>

        <section class="page-card">
          <h3>商品清单</h3>
          <el-table :data="selectedItems">
            <el-table-column label="商品" min-width="240">
              <template #default="{ row }">
                <div class="product-name-cell">
                  <AppImage :src="row.imageUrl" :width="56" :height="56" :alt="row.skuName" />
                  <strong>{{ row.skuName }}</strong>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="单价" width="110" align="right">
              <template #default="{ row }">¥{{ row.skuPrice.toFixed(2) }}</template>
            </el-table-column>
            <el-table-column prop="quantity" label="数量" width="70" align="center" />
            <el-table-column label="小计" width="120" align="right">
              <template #default="{ row }">¥{{ row.lineTotal.toFixed(2) }}</template>
            </el-table-column>
          </el-table>
          <el-empty v-if="!loading && selectedItems.length === 0" description="暂无选中的商品" />
          <div class="checkout-summary">
            <span>共 {{ cartStore.cart.selectedQuantity }} 件商品</span>
            <strong>¥{{ cartStore.cart.selectedAmount.toFixed(2) }}</strong>
          </div>
          <el-button
            type="primary"
            size="large"
            class="member-submit"
            :loading="submitting"
            :disabled="!addressId || selectedItems.length === 0"
            @click="submit"
          >提交订单</el-button>
        </section>
      </div>
    </main>
  </div>
</template>

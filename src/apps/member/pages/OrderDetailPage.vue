<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import StorefrontHeader from '../../storefront/components/StorefrontHeader.vue'
import AppImage from '../../../shared/components/AppImage.vue'
import { cancelOrderApi, getOrderApi, payOrderApi } from '../api/order'
import { orderStatusMeta } from '../utils/order'
import { formatDateTime } from '../../admin/utils/product'
import type { Order, OrderStatus } from '../types/order'

const route = useRoute()
const router = useRouter()
const order = ref<Order | null>(null)
const loading = ref(false)
const cancelling = ref(false)
const paying = ref(false)

onMounted(load)

async function load() {
  loading.value = true
  try {
    order.value = await getOrderApi(String(route.params.id))
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '订单加载失败')
  } finally {
    loading.value = false
  }
}

async function pay() {
  if (!order.value) return
  try {
    await ElMessageBox.confirm(`使用模拟支付完成订单，支付金额为 ¥${order.value.totalAmount.toFixed(2)}。`, '模拟支付', {
      type: 'info', confirmButtonText: '确认支付', cancelButtonText: '取消',
    })
    paying.value = true
    order.value = await payOrderApi(order.value.id)
    ElMessage.success('支付成功')
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '支付失败')
    }
  } finally {
    paying.value = false
  }
}

async function cancel() {
  if (!order.value) return
  try {
    await ElMessageBox.confirm('确定取消该订单吗？已预占的库存将自动释放。', '取消订单', {
      type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消',
    })
    cancelling.value = true
    order.value = await cancelOrderApi(order.value.id)
    ElMessage.success('订单已取消，库存已释放')
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '取消订单失败')
    }
  } finally {
    cancelling.value = false
  }
}
</script>

<template>
  <div>
    <StorefrontHeader />
    <main v-loading="loading" class="order-detail-page">
      <div class="page-toolbar">
        <div>
          <h2>订单详情</h2>
          <p v-if="order">订单号：{{ order.orderNo }}</p>
        </div>
        <div>
          <el-button @click="router.push('/orders')">返回订单列表</el-button>
          <el-button
            v-if="order?.status === 'PENDING_PAYMENT' || order?.status === 'PAYING'"
            type="primary"
            :loading="paying"
            @click="pay"
          >{{ order.status === 'PAYING' ? '继续支付' : '模拟支付' }}</el-button>
          <el-button
            v-if="order?.status === 'PENDING_PAYMENT'"
            type="danger"
            :loading="cancelling"
            @click="cancel"
          >取消订单</el-button>
        </div>
      </div>

      <template v-if="order">
        <section class="page-card order-overview">
          <div class="order-detail-header">
            <div>
              <span class="form-tip">订单状态</span>
              <h3>{{ orderStatusMeta[order.status as OrderStatus].label }}</h3>
            </div>
            <el-tag :type="orderStatusMeta[order.status as OrderStatus].type" size="large">
              {{ orderStatusMeta[order.status as OrderStatus].label }}
            </el-tag>
          </div>
          <el-descriptions :column="2" border>
            <el-descriptions-item label="下单时间">{{ formatDateTime(order.createdAt) }}</el-descriptions-item>
            <el-descriptions-item label="支付截止">{{ formatDateTime(order.expiresAt) }}</el-descriptions-item>
            <el-descriptions-item label="支付时间">{{ formatDateTime(order.paidAt) }}</el-descriptions-item>
            <el-descriptions-item label="取消时间">{{ formatDateTime(order.cancelledAt) }}</el-descriptions-item>
            <el-descriptions-item label="收件人">{{ order.receiverName }} · {{ order.receiverPhone }}</el-descriptions-item>
            <el-descriptions-item label="收货地址">{{ order.fullAddress }}</el-descriptions-item>
          </el-descriptions>
        </section>

        <section class="page-card product-table-card">
          <h3>商品明细</h3>
          <el-table :data="order.items" stripe>
            <el-table-column label="商品" min-width="290">
              <template #default="{ row }">
                <div class="product-name-cell">
                  <AppImage :src="row.imageUrl" :width="64" :height="64" :alt="row.skuName" />
                  <div class="product-name-text">
                    <strong>{{ row.skuName }}</strong>
                    <small>{{ row.skuNo }}</small>
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="规格" min-width="190">
              <template #default="{ row }">
                {{ row.specs.map((spec: { name: string; value: string }) => `${spec.name}：${spec.value}`).join(' / ') }}
              </template>
            </el-table-column>
            <el-table-column label="单价" width="110" align="right">
              <template #default="{ row }">¥{{ row.unitPrice.toFixed(2) }}</template>
            </el-table-column>
            <el-table-column prop="quantity" label="数量" width="80" align="center" />
            <el-table-column label="小计" width="120" align="right">
              <template #default="{ row }">¥{{ row.lineTotal.toFixed(2) }}</template>
            </el-table-column>
          </el-table>
          <div class="checkout-summary">
            <span>共 {{ order.totalQuantity }} 件商品</span>
            <strong>订单总额：¥{{ order.totalAmount.toFixed(2) }}</strong>
          </div>
        </section>
      </template>
      <el-empty v-else-if="!loading" description="订单加载失败" />
    </main>
  </div>
</template>

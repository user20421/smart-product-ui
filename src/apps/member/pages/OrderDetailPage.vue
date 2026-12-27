<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import StorefrontHeader from '../../storefront/components/StorefrontHeader.vue'
import AppImage from '../../../shared/components/AppImage.vue'
import {
  applyAfterSaleApi,
  cancelOrderApi,
  confirmOrderApi,
  getAfterSalesApi,
  getOrderApi,
  payOrderApi,
} from '../api/order'
import { afterSaleStatusMeta, orderAfterSaleStatusMeta, orderStatusMeta } from '../utils/order'
import { formatDateTime } from '../../admin/utils/product'
import type { AfterSale, Order, OrderStatus } from '../types/order'

const route = useRoute()
const router = useRouter()
const order = ref<Order | null>(null)
const afterSales = ref<AfterSale[]>([])
const loading = ref(false)
const cancelling = ref(false)
const paying = ref(false)
const confirming = ref(false)
const afterSaleDialogVisible = ref(false)
const afterSaleSubmitting = ref(false)
const afterSaleReason = ref('')
const afterSaleQuantities = reactive<Record<string, number>>({})
const afterSaleAmount = computed(() => order.value?.items.reduce(
  (total, item) => total + item.unitPrice * (afterSaleQuantities[item.id] || 0), 0,
) || 0)
const afterSaleEligibleItems = computed(() => order.value?.items.filter(item => item.availableAfterSaleQuantity > 0) || [])
const canApplyAfterSale = computed(() => order.value?.status === 'COMPLETED' && afterSaleEligibleItems.value.length > 0)

onMounted(load)

async function load() {
  loading.value = true
  try {
    const [orderResult, afterSaleResult] = await Promise.all([
      getOrderApi(String(route.params.id)),
      getAfterSalesApi(String(route.params.id)),
    ])
    order.value = orderResult
    afterSales.value = afterSaleResult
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

async function confirmReceipt() {
  if (!order.value) return
  try {
    await ElMessageBox.confirm('确认已经收到商品吗？确认后即可申请售后。', '确认收货', {
      type: 'info', confirmButtonText: '确认收货', cancelButtonText: '取消',
    })
    confirming.value = true
    order.value = await confirmOrderApi(order.value.id)
    ElMessage.success('已确认收货')
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '确认收货失败')
    }
  } finally {
    confirming.value = false
  }
}

function openAfterSaleDialog() {
  if (!order.value) return
  Object.keys(afterSaleQuantities).forEach(key => delete afterSaleQuantities[key])
  afterSaleEligibleItems.value.forEach(item => {
    afterSaleQuantities[item.id] = item.availableAfterSaleQuantity
  })
  afterSaleReason.value = ''
  afterSaleDialogVisible.value = true
}

async function submitAfterSale() {
  if (!order.value) return
  const items = afterSaleEligibleItems.value
    .filter(item => (afterSaleQuantities[item.id] || 0) > 0)
    .map(item => ({ orderItemId: item.id, quantity: afterSaleQuantities[item.id] }))
  if (items.length === 0) {
    ElMessage.warning('请至少选择一件退货商品')
    return
  }
  try {
    await ElMessageBox.confirm(`本次申请退款 ¥${afterSaleAmount.value.toFixed(2)}，确定提交吗？`, '申请售后', {
      type: 'info', confirmButtonText: '提交申请', cancelButtonText: '取消',
    })
    afterSaleSubmitting.value = true
    const created = await applyAfterSaleApi(order.value.id, {
      requestNo: crypto.randomUUID(),
      reason: afterSaleReason.value.trim(),
      items,
    })
    afterSales.value = [created, ...afterSales.value.filter(item => item.id !== created.id)]
    order.value = await getOrderApi(order.value.id)
    afterSaleDialogVisible.value = false
    ElMessage.success('售后申请已提交，请等待管理员审核')
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '提交售后申请失败')
    }
  } finally {
    afterSaleSubmitting.value = false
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
            v-if="order?.status === 'SHIPPED'"
            type="success"
            :loading="confirming"
            @click="confirmReceipt"
          >确认收货</el-button>
          <el-button v-if="canApplyAfterSale" type="warning" @click="openAfterSaleDialog">申请售后</el-button>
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
            <div>
              <el-tag :type="orderStatusMeta[order.status as OrderStatus].type" size="large">
                {{ orderStatusMeta[order.status as OrderStatus].label }}
              </el-tag>
              <el-tag
                v-if="order.afterSaleStatus !== 'NONE'"
                :type="orderAfterSaleStatusMeta[order.afterSaleStatus].type"
                size="large"
                style="margin-left: 8px"
              >{{ orderAfterSaleStatusMeta[order.afterSaleStatus].label }}</el-tag>
            </div>
          </div>
          <el-descriptions :column="2" border>
            <el-descriptions-item label="下单时间">{{ formatDateTime(order.createdAt) }}</el-descriptions-item>
            <el-descriptions-item label="支付截止">{{ formatDateTime(order.expiresAt) }}</el-descriptions-item>
            <el-descriptions-item label="支付时间">{{ formatDateTime(order.paidAt) }}</el-descriptions-item>
            <el-descriptions-item label="取消时间">{{ formatDateTime(order.cancelledAt) }}</el-descriptions-item>
            <el-descriptions-item label="物流公司">{{ order.carrier || '—' }}</el-descriptions-item>
            <el-descriptions-item label="运单号">{{ order.trackingNo || '—' }}</el-descriptions-item>
            <el-descriptions-item label="发货时间">{{ formatDateTime(order.shippedAt) }}</el-descriptions-item>
            <el-descriptions-item label="收货时间">{{ formatDateTime(order.receivedAt) }}</el-descriptions-item>
            <el-descriptions-item label="收件人">{{ order.receiverName }} · {{ order.receiverPhone }}</el-descriptions-item>
            <el-descriptions-item label="收货地址">{{ order.fullAddress }}</el-descriptions-item>
          </el-descriptions>
        </section>

        <section class="page-card product-table-card">
          <h3>商品明细</h3>
          <el-table :data="order.items" stripe>
            <el-table-column label="商品" min-width="250">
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
            <el-table-column label="规格" min-width="170">
              <template #default="{ row }">
                {{ row.specs.map((spec: { name: string; value: string }) => `${spec.name}：${spec.value}`).join(' / ') }}
              </template>
            </el-table-column>
            <el-table-column label="单价" width="105" align="right">
              <template #default="{ row }">¥{{ row.unitPrice.toFixed(2) }}</template>
            </el-table-column>
            <el-table-column prop="quantity" label="数量" width="75" align="center" />
            <el-table-column label="可退 / 已退" width="110" align="center">
              <template #default="{ row }">{{ row.availableAfterSaleQuantity }} / {{ row.refundedQuantity }}</template>
            </el-table-column>
            <el-table-column label="小计" width="115" align="right">
              <template #default="{ row }">¥{{ row.lineTotal.toFixed(2) }}</template>
            </el-table-column>
          </el-table>
          <div class="checkout-summary">
            <span>共 {{ order.totalQuantity }} 件商品</span>
            <span v-if="order.refundedQuantity > 0" style="margin-left: 20px">
              已退 {{ order.refundedQuantity }} 件，退款 ¥{{ order.refundAmount.toFixed(2) }}
            </span>
            <strong>订单总额：¥{{ order.totalAmount.toFixed(2) }}</strong>
          </div>
        </section>

        <section v-if="afterSales.length > 0" class="page-card product-table-card">
          <h3>售后记录</h3>
          <el-table :data="afterSales" stripe>
            <el-table-column type="expand">
              <template #default="{ row }">
                <div v-for="item in row.items" :key="item.orderItemId" class="checkout-summary">
                  <span>{{ item.skuName }} × {{ item.quantity }}</span>
                  <span>退款 ¥{{ item.refundAmount.toFixed(2) }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="afterSaleNo" label="售后单号" min-width="180" />
            <el-table-column prop="reason" label="申请原因" min-width="140">
              <template #default="{ row }">{{ row.reason || '—' }}</template>
            </el-table-column>
            <el-table-column prop="totalQuantity" label="退货数量" width="95" align="center" />
            <el-table-column label="退款金额" width="120" align="right">
              <template #default="{ row }">¥{{ row.refundAmount.toFixed(2) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="105" align="center">
              <template #default="{ row }">
                <el-tag :type="afterSaleStatusMeta[row.status as AfterSale['status']].type">
                  {{ afterSaleStatusMeta[row.status as AfterSale['status']].label }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="申请时间" width="165">
              <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
            </el-table-column>
          </el-table>
        </section>
      </template>
      <el-empty v-else-if="!loading" description="订单加载失败" />
    </main>

    <el-dialog v-model="afterSaleDialogVisible" title="申请退货退款" width="760px">
      <el-alert type="info" :closable="false" title="选择本次要退的商品和数量，管理员将审核整份申请。" />
      <el-table :data="afterSaleEligibleItems" style="margin-top: 16px">
        <el-table-column prop="skuName" label="商品" min-width="240" />
        <el-table-column label="可退数量" width="100" align="center">
          <template #default="{ row }">{{ row.availableAfterSaleQuantity }}</template>
        </el-table-column>
        <el-table-column label="本次退货" width="180" align="center">
          <template #default="{ row }">
            <el-input-number
              v-model="afterSaleQuantities[row.id]"
              :min="0"
              :max="row.availableAfterSaleQuantity"
              :step="1"
              step-strictly
              style="width: 140px"
            />
          </template>
        </el-table-column>
        <el-table-column label="退款小计" width="120" align="right">
          <template #default="{ row }">¥{{ (row.unitPrice * (afterSaleQuantities[row.id] || 0)).toFixed(2) }}</template>
        </el-table-column>
      </el-table>
      <el-input
        v-model="afterSaleReason"
        type="textarea"
        :rows="3"
        maxlength="500"
        show-word-limit
        placeholder="请填写退货原因（选填）"
        style="margin-top: 16px"
      />
      <div class="checkout-summary">
        <strong>预计退款：¥{{ afterSaleAmount.toFixed(2) }}</strong>
      </div>
      <template #footer>
        <el-button @click="afterSaleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="afterSaleSubmitting" @click="submitAfterSale">提交申请</el-button>
      </template>
    </el-dialog>
  </div>
</template>

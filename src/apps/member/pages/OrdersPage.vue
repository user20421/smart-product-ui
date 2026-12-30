<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import StorefrontHeader from '../../storefront/components/StorefrontHeader.vue'
import { cancelOrderApi, confirmOrderApi, getOrdersApi, payOrderApi } from '../api/order'
import { orderAfterSaleStatusMeta, orderStatusMeta } from '../utils/order'
import { formatDateTime } from '../../admin/utils/product'
import type { Order, OrderAfterSaleStatus, OrderStatus } from '../types/order'

const router = useRouter()
const orders = ref<Order[]>([])
const loading = ref(false)
const nextCursor = ref<string | null>(null)
const hasMore = ref(false)
const previousCursors = ref<string[]>([])
const currentPage = computed(() => previousCursors.value.length + 1)
const query = reactive({
  cursor: undefined as string | undefined,
  pageSize: 10,
  status: undefined as OrderStatus | undefined,
})

onMounted(() => load())

async function load(cursor?: string) {
  loading.value = true
  try {
    const result = await getOrdersApi({ ...query, cursor })
    orders.value = result.records
    query.cursor = cursor
    nextCursor.value = result.nextCursor
    hasMore.value = result.hasMore
    return true
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '订单加载失败')
    return false
  } finally {
    loading.value = false
  }
}

function resetCursor() {
  previousCursors.value = []
  query.cursor = undefined
  nextCursor.value = null
  hasMore.value = false
}

async function nextPage() {
  if (!hasMore.value || !nextCursor.value) return
  const currentCursor = query.cursor || ''
  if (await load(nextCursor.value)) {
    previousCursors.value.push(currentCursor)
  }
}

async function previousPage() {
  if (previousCursors.value.length === 0) return
  const cursor = previousCursors.value.at(-1)
  if (await load(cursor || undefined)) {
    previousCursors.value.pop()
  }
}

function search() {
  resetCursor()
  void load()
}

async function pay(order: Order) {
  try {
    await ElMessageBox.confirm(`使用模拟支付完成订单“${order.orderNo}”，支付金额为 ¥${order.totalAmount.toFixed(2)}。`, '模拟支付', {
      type: 'info', confirmButtonText: '确认支付', cancelButtonText: '取消',
    })
    await payOrderApi(order.id)
    ElMessage.success('支付成功')
    await load(query.cursor)
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '支付失败')
    }
  }
}

async function confirmReceipt(order: Order) {
  try {
    await ElMessageBox.confirm(`确认已收到订单“${order.orderNo}”的商品吗？`, '确认收货', {
      type: 'info', confirmButtonText: '确认收货', cancelButtonText: '取消',
    })
    await confirmOrderApi(order.id)
    ElMessage.success('已确认收货')
    await load(query.cursor)
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '确认收货失败')
    }
  }
}

async function cancel(order: Order) {
  try {
    await ElMessageBox.confirm(`确定取消订单“${order.orderNo}”吗？库存将自动释放。`, '取消订单', {
      type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消',
    })
    await cancelOrderApi(order.id)
    ElMessage.success('订单已取消，库存已释放')
    await load(query.cursor)
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '取消订单失败')
    }
  }
}
</script>

<template>
  <div>
    <StorefrontHeader />
    <main class="orders-page">
      <div class="page-toolbar">
        <div>
          <h2>我的订单</h2>
          <p>查看订单明细，管理待支付订单</p>
        </div>
        <el-button type="primary" @click="router.push('/storefront')">继续购物</el-button>
      </div>

      <section class="page-card filter-card">
        <el-form inline>
          <el-form-item label="订单状态">
            <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 180px">
              <el-option label="待支付" value="PENDING_PAYMENT" />
              <el-option label="支付中" value="PAYING" />
              <el-option label="已支付" value="PAID" />
              <el-option label="已发货" value="SHIPPED" />
              <el-option label="已完成" value="COMPLETED" />
              <el-option label="取消中" value="CANCELLING" />
              <el-option label="已取消" value="CANCELLED" />
            </el-select>
          </el-form-item>
          <el-button type="primary" @click="search">查询</el-button>
        </el-form>
      </section>

      <section class="page-card product-table-card">
        <el-table v-loading="loading" :data="orders" stripe>
          <el-table-column prop="orderNo" label="订单号" min-width="190" />
          <el-table-column label="商品" min-width="280">
            <template #default="{ row }">
              <span>{{ row.items[0]?.skuName }}</span>
              <span v-if="row.items.length > 1" class="form-tip"> 等 {{ row.items.length }} 种商品</span>
            </template>
          </el-table-column>
          <el-table-column prop="totalQuantity" label="数量" width="80" align="center" />
          <el-table-column label="订单金额" width="130" align="right">
            <template #default="{ row }"><strong class="cart-price">¥{{ row.totalAmount.toFixed(2) }}</strong></template>
          </el-table-column>
          <el-table-column label="状态" width="100" align="center">
            <template #default="{ row }">
              <div>
                <el-tag :type="orderStatusMeta[row.status as OrderStatus].type">
                  {{ orderStatusMeta[row.status as OrderStatus].label }}
                </el-tag>
              </div>
              <small v-if="row.afterSaleStatus !== 'NONE'" class="form-tip">
                {{ orderAfterSaleStatusMeta[row.afterSaleStatus as OrderAfterSaleStatus].label }}
              </small>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="170">
            <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="210" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="router.push(`/orders/${row.id}`)">详情</el-button>
              <el-button v-if="row.status === 'PENDING_PAYMENT' || row.status === 'PAYING'" link type="success" @click="pay(row)">
                {{ row.status === 'PAYING' ? '继续支付' : '支付' }}
              </el-button>
              <el-button v-if="row.status === 'SHIPPED'" link type="success" @click="confirmReceipt(row)">确认收货</el-button>
              <el-button v-if="row.status === 'PENDING_PAYMENT'" link type="danger" @click="cancel(row)">取消</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-if="!loading && orders.length === 0" description="暂无订单" />
        <div class="table-pagination">
          <el-button :disabled="previousCursors.length === 0 || loading" @click="previousPage">上一页</el-button>
          <span>第 {{ currentPage }} 页</span>
          <el-button :disabled="!hasMore || loading" @click="nextPage">下一页</el-button>
        </div>
      </section>
    </main>
  </div>
</template>

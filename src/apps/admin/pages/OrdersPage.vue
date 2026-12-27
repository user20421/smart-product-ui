<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAdminOrdersApi, shipOrderApi } from '../api/order'
import { orderAfterSaleStatusMeta, orderStatusMeta } from '../../member/utils/order'
import { formatDateTime } from '../utils/product'
import type { Order, OrderAfterSaleStatus, OrderStatus } from '../../member/types/order'

const orders = ref<Order[]>([])
const loading = ref(false)
const total = ref(0)
const shippingId = ref<string | null>(null)
const query = reactive({
  pageNum: 1,
  pageSize: 10,
  status: undefined as OrderStatus | undefined,
  orderNo: '',
})

onMounted(load)

async function load() {
  loading.value = true
  try {
    const result = await getAdminOrdersApi(query)
    orders.value = result.records
    total.value = result.total
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '订单加载失败')
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageNum = 1
  load()
}

async function ship(order: Order) {
  try {
    await ElMessageBox.confirm(`确定要为订单“${order.orderNo}”发货吗？系统将自动生成智能物流和运单号。`, '确认发货', {
      type: 'info', confirmButtonText: '确认发货', cancelButtonText: '取消',
    })
    shippingId.value = order.id
    const shipped = await shipOrderApi(order.id)
    ElMessage.success(`已发货，运单号：${shipped.trackingNo}`)
    await load()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '发货失败')
    }
  } finally {
    shippingId.value = null
  }
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h2>订单管理</h2>
        <p>查看订单履约状态并完成发货</p>
      </div>
    </div>

    <section class="page-card filter-card">
      <el-form inline @submit.prevent="search">
        <el-form-item label="订单号">
          <el-input v-model="query.orderNo" placeholder="输入订单号" clearable style="width: 230px" />
        </el-form-item>
        <el-form-item label="订单状态">
          <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 160px">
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
        <el-table-column type="expand">
          <template #default="{ row }">
            <el-descriptions :column="2" border>
              <el-descriptions-item label="收件人">{{ row.receiverName }} · {{ row.receiverPhone }}</el-descriptions-item>
              <el-descriptions-item label="收货地址">{{ row.fullAddress }}</el-descriptions-item>
              <el-descriptions-item label="物流公司">{{ row.carrier || '—' }}</el-descriptions-item>
              <el-descriptions-item label="运单号">{{ row.trackingNo || '—' }}</el-descriptions-item>
              <el-descriptions-item label="发货时间">{{ formatDateTime(row.shippedAt) }}</el-descriptions-item>
              <el-descriptions-item label="收货时间">{{ formatDateTime(row.receivedAt) }}</el-descriptions-item>
            </el-descriptions>
            <el-table :data="row.items" style="margin-top: 12px">
              <el-table-column prop="skuName" label="商品" min-width="240" />
              <el-table-column label="规格" min-width="150">
                <template #default="{ row: item }">
                  {{ item.specs.map((spec: { name: string; value: string }) => `${spec.name}：${spec.value}`).join(' / ') }}
                </template>
              </el-table-column>
              <el-table-column prop="quantity" label="数量" width="80" align="center" />
              <el-table-column label="单价" width="110" align="right">
                <template #default="{ row: item }">¥{{ item.unitPrice.toFixed(2) }}</template>
              </el-table-column>
            </el-table>
          </template>
        </el-table-column>
        <el-table-column prop="orderNo" label="订单号" min-width="180" />
        <el-table-column label="商品" min-width="190">
          <template #default="{ row }">
            <span>{{ row.items[0]?.skuName }}</span>
            <span v-if="row.items.length > 1" class="form-tip"> 等 {{ row.items.length }} 种商品</span>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="110" align="right">
          <template #default="{ row }">¥{{ row.totalAmount.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="orderStatusMeta[row.status as OrderStatus].type">
              {{ orderStatusMeta[row.status as OrderStatus].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="售后" width="110" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.afterSaleStatus !== 'NONE'" :type="orderAfterSaleStatusMeta[row.afterSaleStatus as OrderAfterSaleStatus].type">
              {{ orderAfterSaleStatusMeta[row.afterSaleStatus as OrderAfterSaleStatus].label }}
            </el-tag>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="165">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'PAID'"
              link
              type="primary"
              :loading="shippingId === row.id"
              @click="ship(row)"
            >发货</el-button>
            <span v-else>—</span>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && orders.length === 0" description="暂无订单" />
      <div class="table-pagination">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="total"
          :current-page="query.pageNum"
          :page-size="query.pageSize"
          @current-change="(page: number) => { query.pageNum = page; load() }"
        />
      </div>
    </section>
  </div>
</template>

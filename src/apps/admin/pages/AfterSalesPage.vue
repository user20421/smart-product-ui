<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { approveAfterSaleApi, getAfterSalesApi, rejectAfterSaleApi } from '../api/afterSale'
import { afterSaleStatusMeta } from '../../member/utils/order'
import { formatDateTime } from '../utils/product'
import PaginationBar from '../../../shared/components/PaginationBar.vue'
import AfterSaleAssistantSettings from '../components/AfterSaleAssistantSettings.vue'
import AfterSaleReviewDrawer from '../components/AfterSaleReviewDrawer.vue'
import { reviewAfterSaleApi } from '../api/afterSaleAssistant'
import type { AfterSaleReview } from '../api/afterSaleAssistant'
import type { AfterSale, AfterSaleStatus } from '../../member/types/order'

const afterSales = ref<AfterSale[]>([])
const loading = ref(false)
const total = ref(0)
const reviewingId = ref<string | null>(null)
const assistantStartingId = ref<string | null>(null)
const reviewDrawerVisible = ref(false)
const activeReview = ref<AfterSaleReview | null>(null)
const query = reactive({
  pageNum: 1,
  pageSize: 10,
  status: undefined as AfterSaleStatus | undefined,
  orderNo: '',
})

onMounted(load)

async function load() {
  loading.value = true
  try {
    const result = await getAfterSalesApi(query)
    afterSales.value = result.records
    total.value = result.total
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '售后申请加载失败')
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageNum = 1
  load()
}

async function smartReview(afterSale: AfterSale) {
  if (assistantStartingId.value) return
  assistantStartingId.value = afterSale.id
  try {
    activeReview.value = await reviewAfterSaleApi(afterSale.id)
    reviewDrawerVisible.value = true
    if (activeReview.value.status === 'SUCCEEDED') await load()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '智能审核失败')
  } finally {
    assistantStartingId.value = null
  }
}

async function review(afterSale: AfterSale, approved: boolean) {
  const action = approved ? '同意' : '拒绝'
  try {
    await ElMessageBox.confirm(`确定${action}售后申请“${afterSale.afterSaleNo}”吗？本次申请将按原内容处理。`, `${action}售后申请`, {
      type: approved ? 'info' : 'warning',
      confirmButtonText: `确定${action}`,
      cancelButtonText: '取消',
    })
    reviewingId.value = afterSale.id
    if (approved) {
      await approveAfterSaleApi(afterSale.id)
      ElMessage.success('已通过申请，模拟退款和库存回补已完成')
    } else {
      await rejectAfterSaleApi(afterSale.id)
      ElMessage.success('已拒绝该售后申请')
    }
    await load()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '审核失败')
    }
  } finally {
    reviewingId.value = null
  }
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h2>售后审核</h2>
        <p>按会员提交的原始申请整份审批</p>
      </div>
    </div>

    <AfterSaleAssistantSettings @updated="load" />

    <section class="page-card filter-card">
      <el-form inline @submit.prevent="search">
        <el-form-item label="订单号">
          <el-input v-model="query.orderNo" placeholder="输入订单号" clearable style="width: 230px" />
        </el-form-item>
        <el-form-item label="售后状态">
          <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 160px">
            <el-option label="待审核" value="PENDING" />
            <el-option label="处理中" value="APPROVED" />
            <el-option label="已拒绝" value="REJECTED" />
            <el-option label="退款完成" value="COMPLETED" />
          </el-select>
        </el-form-item>
        <el-button type="primary" @click="search">查询</el-button>
      </el-form>
    </section>

    <section class="page-card product-table-card">
      <el-table v-loading="loading" :data="afterSales" stripe>
        <el-table-column type="expand">
          <template #default="{ row }">
            <el-table :data="row.items">
              <el-table-column prop="skuName" label="退货商品" min-width="260" />
              <el-table-column prop="quantity" label="退货数量" width="100" align="center" />
              <el-table-column label="实付单价" width="120" align="right">
                <template #default="{ row: item }">¥{{ item.unitPrice.toFixed(2) }}</template>
              </el-table-column>
              <el-table-column label="退款小计" width="120" align="right">
                <template #default="{ row: item }">¥{{ item.refundAmount.toFixed(2) }}</template>
              </el-table-column>
            </el-table>
          </template>
        </el-table-column>
        <el-table-column prop="afterSaleNo" label="售后单号" min-width="170" />
        <el-table-column prop="orderNo" label="订单号" min-width="170" />
        <el-table-column prop="reason" label="申请原因" min-width="130">
          <template #default="{ row }">{{ row.reason || '—' }}</template>
        </el-table-column>
        <el-table-column prop="totalQuantity" label="数量" width="75" align="center" />
        <el-table-column label="退款金额" width="115" align="right">
          <template #default="{ row }">¥{{ row.refundAmount.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="105" align="center">
          <template #default="{ row }">
            <el-tag :type="afterSaleStatusMeta[row.status as AfterSaleStatus].type">
              {{ afterSaleStatusMeta[row.status as AfterSaleStatus].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="申请时间" width="160">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="235" align="center" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 'PENDING'">
              <el-button link type="primary" :loading="assistantStartingId === row.id" @click="smartReview(row)">智能审核</el-button>
              <el-button link type="success" :loading="reviewingId === row.id" @click="review(row, true)">同意</el-button>
              <el-button link type="danger" :loading="reviewingId === row.id" @click="review(row, false)">拒绝</el-button>
            </template>
            <span v-else>—</span>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && afterSales.length === 0" description="暂无售后申请" />
      <PaginationBar
        v-model:page-num="query.pageNum"
        v-model:page-size="query.pageSize"
        :total="total"
        :loading="loading"
        @change="load"
      />
    </section>

    <AfterSaleReviewDrawer v-model="reviewDrawerVisible" v-model:review="activeReview" @changed="load" />
  </div>
</template>

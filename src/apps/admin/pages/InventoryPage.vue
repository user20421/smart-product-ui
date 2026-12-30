<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getFlowsApi, getStocksApi, getWarehousesApi } from '../api/inventory'
import { formatDateTime } from '../utils/product'
import { useAuthStore } from '../stores/auth'
import StockAdjustDialog from '../components/StockAdjustDialog.vue'
import type { InventoryFlow, InventoryStock, Warehouse } from '../types/inventory'

const auth = useAuthStore()
const loading = ref(false)
const flowsLoading = ref(false)
const stocks = ref<InventoryStock[]>([])
const flows = ref<InventoryFlow[]>([])
const warehouses = ref<Warehouse[]>([])
const stockTotal = ref(0)
const flowTotal = ref(0)
const dialogVisible = ref(false)
const operationType = ref<'INBOUND' | 'OUTBOUND'>('INBOUND')
const query = reactive({
  warehouseId: undefined as string | undefined,
  skuId: '',
})
const stockQuery = reactive({
  pageNum: 1,
  pageSize: 10,
})
const flowQuery = reactive({
  pageNum: 1,
  pageSize: 10,
})
const canManage = computed(() => auth.hasPermission('inventory:manage'))
const operationMeta: Record<InventoryFlow['operationType'], { label: string; type: 'success' | 'warning' | 'primary' | 'info' }> = {
  INBOUND: { label: '入库', type: 'success' },
  OUTBOUND: { label: '出库', type: 'warning' },
  RESERVE: { label: '预占', type: 'primary' },
  RELEASE: { label: '释放', type: 'info' },
  DEDUCT: { label: '扣减', type: 'warning' },
  RESTOCK: { label: '售后回补', type: 'success' },
}

function getOperationMeta(type: InventoryFlow['operationType']) {
  return operationMeta[type] || { label: type, type: 'info' as const }
}

onMounted(async () => {
  try {
    warehouses.value = await getWarehousesApi()
    await Promise.all([loadStocks(), loadFlows()])
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '库存数据加载失败')
  }
})

async function loadStocks() {
  loading.value = true
  try {
    const result = await getStocksApi({
      warehouseId: query.warehouseId,
      skuId: query.skuId.trim() || undefined,
      pageNum: stockQuery.pageNum,
      pageSize: stockQuery.pageSize,
    })
    stocks.value = result.records
    stockTotal.value = result.total
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '库存加载失败')
  } finally {
    loading.value = false
  }
}

async function loadFlows() {
  flowsLoading.value = true
  try {
    const result = await getFlowsApi({
      warehouseId: query.warehouseId,
      skuId: query.skuId.trim() || undefined,
      pageNum: flowQuery.pageNum,
      pageSize: flowQuery.pageSize,
    })
    flows.value = result.records
    flowTotal.value = result.total
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '流水加载失败')
  } finally {
    flowsLoading.value = false
  }
}

function search() {
  stockQuery.pageNum = 1
  flowQuery.pageNum = 1
  void Promise.all([loadStocks(), loadFlows()])
}

function reset() {
  query.warehouseId = undefined
  query.skuId = ''
  stockQuery.pageNum = 1
  flowQuery.pageNum = 1
  void Promise.all([loadStocks(), loadFlows()])
}

function openAdjust(type: 'INBOUND' | 'OUTBOUND', stock?: InventoryStock) {
  operationType.value = type
  dialogVisible.value = true
  if (stock) {
    query.warehouseId = stock.warehouseId
    query.skuId = stock.skuId
  }
}

async function handleSaved() {
  await Promise.all([loadStocks(), loadFlows()])
}
</script>

<template>
  <div>
    <div class="page-toolbar">
      <div>
        <h2>库存管理</h2>
        <p>查询仓库库存，执行入库出库并追踪库存流水</p>
      </div>
      <div v-if="canManage">
        <el-button type="success" @click="openAdjust('INBOUND')">库存入库</el-button>
        <el-button type="warning" @click="openAdjust('OUTBOUND')">库存出库</el-button>
      </div>
    </div>

    <section class="page-card filter-card">
      <el-form inline @submit.prevent="search">
        <el-form-item label="仓库">
          <el-select v-model="query.warehouseId" placeholder="全部仓库" clearable filterable style="width: 190px">
            <el-option
              v-for="warehouse in warehouses"
              :key="warehouse.id"
              :label="`${warehouse.code} / ${warehouse.name}`"
              :value="warehouse.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="SKU ID">
          <el-input v-model="query.skuId" placeholder="输入 SKU ID" clearable style="width: 240px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
    </section>

    <section class="page-card product-table-card" style="margin-bottom: 24px">
      <div class="detail-section-header">
        <h3>库存列表</h3>
        <span class="form-tip">共 {{ stockTotal }} 条</span>
      </div>
      <el-table v-loading="loading" :data="stocks" stripe>
        <el-table-column prop="warehouseId" label="仓库 ID" min-width="140" />
        <el-table-column prop="skuId" label="SKU ID" min-width="200" />
        <el-table-column prop="availableQty" label="可用库存" width="120" align="right" />
        <el-table-column prop="lockedQty" label="锁定库存" width="120" align="right" />
        <el-table-column prop="version" label="版本" width="80" align="center" />
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" width="170" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="success" @click="openAdjust('INBOUND', row)">入库</el-button>
            <el-button link type="warning" @click="openAdjust('OUTBOUND', row)">出库</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="table-pagination">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="stockTotal"
          :current-page="stockQuery.pageNum"
          :page-size="stockQuery.pageSize"
          @current-change="(page: number) => { stockQuery.pageNum = page; loadStocks() }"
        />
      </div>
    </section>

    <section class="page-card product-table-card">
      <div class="detail-section-header">
        <h3>库存流水</h3>
        <span class="form-tip">记录每次库存变化</span>
      </div>
      <el-table v-loading="flowsLoading" :data="flows" stripe>
        <el-table-column prop="flowNo" label="流水号" min-width="180" />
        <el-table-column label="类型" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="getOperationMeta(row.operationType as InventoryFlow['operationType']).type">
              {{ getOperationMeta(row.operationType as InventoryFlow['operationType']).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="changeQty" label="变更数量" width="100" align="right" />
        <el-table-column prop="beforeQty" label="变更前" width="90" align="right" />
        <el-table-column prop="afterQty" label="变更后" width="90" align="right" />
        <el-table-column prop="operatorId" label="操作人" width="90" align="center" />
        <el-table-column prop="remark" label="备注" min-width="150" show-overflow-tooltip />
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
      </el-table>
      <div class="table-pagination">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="flowTotal"
          :current-page="flowQuery.pageNum"
          :page-size="flowQuery.pageSize"
          @current-change="(page: number) => { flowQuery.pageNum = page; loadFlows() }"
        />
      </div>
    </section>

    <StockAdjustDialog
      v-model="dialogVisible"
      :operation-type="operationType"
      :warehouse-id="query.warehouseId || '1'"
      :sku-id="query.skuId || '20000'"
      @saved="handleSaved"
    />
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  total: number
  pageNum: number
  pageSize: number
  loading?: boolean
  pageSizes?: number[]
}>(), {
  loading: false,
  pageSizes: () => [10, 20, 50, 100],
})

const emit = defineEmits<{
  'update:pageNum': [value: number]
  'update:pageSize': [value: number]
  change: []
}>()

function changePage(page: number) {
  emit('update:pageNum', page)
  emit('change')
}

function changeSize(size: number) {
  emit('update:pageSize', size)
  emit('update:pageNum', 1)
  emit('change')
}
</script>

<template>
  <div class="pagination-bar">
    <el-pagination
      background
      layout="total, sizes, prev, pager, next, jumper"
      :total="props.total"
      :current-page="props.pageNum"
      :page-size="props.pageSize"
      :page-sizes="props.pageSizes"
      :disabled="props.loading"
      @current-change="changePage"
      @size-change="changeSize"
    />
  </div>
</template>

<style scoped>
.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 18px;
  overflow-x: auto;
  padding-bottom: 2px;
}
</style>

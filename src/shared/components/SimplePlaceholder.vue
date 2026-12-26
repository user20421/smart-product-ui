<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  description: string
}>(), {
  description: '该区域将在后续迭代中开放',
})
</script>

<template>
  <div class="placeholder-page">
    <div class="placeholder-card">
      <div class="placeholder-icon">SP</div>
      <h1>{{ title }}</h1>
      <p>{{ description }}</p>
      <el-button type="primary" @click="$router.push('/admin/products')">进入商品管理</el-button>
    </div>
  </div>
</template>

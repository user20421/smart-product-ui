<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  src?: string | null
  alt?: string
  width?: number
  height?: number
  fit?: 'cover' | 'contain'
}>(), {
  alt: '商品图片',
  width: 72,
  height: 72,
  fit: 'cover',
})

const failed = ref(false)
const hasSource = computed(() => Boolean(props.src && !failed.value))

watch(() => props.src, () => {
  failed.value = false
})
</script>

<template>
  <div
    class="app-image"
    :style="{ width: `${width}px`, height: `${height}px` }"
  >
    <img
      v-if="hasSource"
      :src="src || undefined"
      :alt="alt"
      :style="{ objectFit: fit }"
      @error="failed = true"
    >
    <div v-else class="app-image-fallback">
      <span class="app-image-icon">▧</span>
      <span>{{ failed ? '图片加载失败' : '暂无图片' }}</span>
    </div>
  </div>
</template>

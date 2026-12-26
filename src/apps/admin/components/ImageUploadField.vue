<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadFile } from 'element-plus'
import AppImage from '../../../shared/components/AppImage.vue'
import { uploadImageApi } from '../api/file'

const props = defineProps<{
  modelValue: string
  spuId?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const uploading = ref(false)
const imageUrl = computed({
  get: () => props.modelValue,
  set: (value: string) => emit('update:modelValue', value),
})

async function handleChange(uploadFile: UploadFile) {
  const file = uploadFile.raw
  if (!file) return
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    ElMessage.warning('仅支持 JPG、PNG、WebP 图片')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.warning('图片大小不能超过5MB')
    return
  }
  uploading.value = true
  try {
    const result = await uploadImageApi(file, props.spuId)
    imageUrl.value = result.url
    ElMessage.success('图片上传成功')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '图片上传失败')
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <div class="image-upload-field">
    <AppImage :src="imageUrl || undefined" :width="120" :height="90" alt="商品图片预览" />
    <div class="image-upload-controls">
      <el-input v-model="imageUrl" maxlength="512" placeholder="上传图片或输入图片URL" />
      <div class="image-upload-actions">
        <el-upload
          :auto-upload="false"
          :show-file-list="false"
          accept=".jpg,.jpeg,.png,.webp"
          :on-change="handleChange"
        >
          <el-button type="primary" plain :loading="uploading">上传图片</el-button>
        </el-upload>
        <el-button v-if="imageUrl" link @click="imageUrl = ''">清除</el-button>
      </div>
      <span class="form-tip">支持 JPG、PNG、WebP，单张不超过5MB</span>
    </div>
  </div>
</template>

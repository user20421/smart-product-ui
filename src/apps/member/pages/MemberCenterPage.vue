<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import StorefrontHeader from '../../storefront/components/StorefrontHeader.vue'
import { useMemberStore } from '../stores/auth'
import { deleteAddressApi, getAddressesApi, setDefaultAddressApi } from '../api/address'
import AddressFormDialog from '../components/AddressFormDialog.vue'
import type { MemberAddress } from '../types'

const member = useMemberStore()
const loading = ref(false)
const addresses = ref<MemberAddress[]>([])
const dialogVisible = ref(false)
const currentAddress = ref<MemberAddress | null>(null)
const profileForm = reactive({ nickname: '' })

onMounted(async () => {
  await member.refreshUser()
  profileForm.nickname = member.user?.nickname || ''
  await loadAddresses()
})

async function loadAddresses() {
  loading.value = true
  try {
    addresses.value = await getAddressesApi()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '地址加载失败')
  } finally {
    loading.value = false
  }
}

async function saveProfile() {
  if (!member.user) return
  try {
    await member.updateNickname(profileForm.nickname, member.user.version)
    ElMessage.success('会员资料已更新')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '资料更新失败')
  }
}

function openCreate() {
  currentAddress.value = null
  dialogVisible.value = true
}

function openEdit(address: MemberAddress) {
  currentAddress.value = address
  dialogVisible.value = true
}

async function setDefault(address: MemberAddress) {
  try {
    await setDefaultAddressApi(address.id)
    ElMessage.success('默认地址已更新')
    await loadAddresses()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '设置失败')
  }
}

async function remove(address: MemberAddress) {
  try {
    await ElMessageBox.confirm(`确定删除“${address.receiverName}”的收货地址吗？`, '删除确认', {
      type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消',
    })
    await deleteAddressApi(address.id)
    ElMessage.success('地址已删除')
    await loadAddresses()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '删除失败')
    }
  }
}
</script>

<template>
  <div>
    <StorefrontHeader />
    <main class="member-center-page">
      <div class="page-toolbar">
        <div>
          <h2>会员中心</h2>
          <p>管理会员资料和收货地址</p>
        </div>
      </div>

      <section class="page-card member-profile-card">
        <h3>会员资料</h3>
        <el-descriptions :column="2" border>
          <el-descriptions-item label="用户名">{{ member.user?.username }}</el-descriptions-item>
          <el-descriptions-item label="手机号">{{ member.user?.phone }}</el-descriptions-item>
          <el-descriptions-item label="账号状态">{{ member.user?.status === 'ENABLED' ? '正常' : '停用' }}</el-descriptions-item>
        </el-descriptions>
        <el-form :model="profileForm" style="max-width: 480px; margin-top: 20px">
          <el-form-item label="昵称">
            <el-input v-model="profileForm.nickname" maxlength="64" />
          </el-form-item>
          <el-button type="primary" @click="saveProfile">保存资料</el-button>
        </el-form>
      </section>

      <section class="page-card product-table-card">
        <div class="detail-section-header">
          <h3>收货地址</h3>
          <el-button type="primary" @click="openCreate">新增地址</el-button>
        </div>
        <el-table v-loading="loading" :data="addresses" stripe>
          <el-table-column prop="receiverName" label="收件人" width="120" />
          <el-table-column prop="receiverPhone" label="手机号" width="150" />
          <el-table-column label="地址" min-width="300">
            <template #default="{ row }">{{ row.province }}{{ row.city }}{{ row.district }}{{ row.detail }}</template>
          </el-table-column>
          <el-table-column label="默认" width="90" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.isDefault" type="success">默认</el-tag>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="240" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="!row.isDefault" link type="success" @click="setDefault(row)">设为默认</el-button>
              <el-button link type="danger" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </section>
    </main>

    <AddressFormDialog v-model="dialogVisible" :address="currentAddress" @saved="loadAddresses" />
  </div>
</template>

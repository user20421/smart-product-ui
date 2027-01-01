<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Close, Promotion } from '@element-plus/icons-vue'
import {
  cancelAiActionApi,
  confirmAiActionApi,
  getCurrentAiActionApi,
  refreshAiActionApi,
  sendAiMessageApi,
} from '../api/ai'
import { useMemberStore } from '../stores/auth'
import { useCartStore } from '../stores/cart'
import { useAiStore } from '../stores/ai'
import { orderStatusMeta } from '../utils/order'
import { useIdentityStore } from '../../../shared/stores/identity'
import AppImage from '../../../shared/components/AppImage.vue'
import type { StorefrontProduct } from '../../storefront/types'
import type { AiCartAction, AiChatIntent, AiOrderSummary } from '../api/ai'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  intent?: AiChatIntent
  products?: StorefrontProduct[]
  orders?: AiOrderSummary[]
  truncated?: boolean
  viewAllUrl?: string
  action?: AiCartAction
}

const router = useRouter()
const member = useMemberStore()
const identity = useIdentityStore()
const ai = useAiStore()
const cart = useCartStore()
const input = ref('')
const sending = ref(false)
const actionBusy = ref(false)
const conversationId = ref('')
const messages = ref<ChatMessage[]>([])
const messageList = ref<HTMLElement | null>(null)
let activeRequest = 0
let activeActionRequest = 0

watch(() => member.user?.id, (memberId, previousId) => {
  if (previousId && previousId !== memberId) {
    sessionStorage.removeItem(conversationKey(previousId))
  }
  resetConversation()
}, { immediate: true })
watch(() => identity.role, role => {
  if (role !== 'member') ai.close()
}, { immediate: true })
watch(() => [ai.isOpen, messages.value.length, sending.value], scrollToBottom)
watch(() => ai.isOpen, isOpen => {
  if (isOpen) void restoreCurrentAction()
})

function resetConversation() {
  activeRequest += 1
  activeActionRequest += 1
  actionBusy.value = false
  sending.value = false
  input.value = ''
  ai.close()
  messages.value = [{
    id: crypto.randomUUID(),
    role: 'assistant',
    content: '你好，我是商城 AI 助手。可以陪你闲聊、查询商品和订单，也可以帮你确认加购。',
  }]
  if (!member.user) {
    conversationId.value = ''
    return
  }
  const key = conversationKey()
  conversationId.value = sessionStorage.getItem(key) || crypto.randomUUID()
  sessionStorage.setItem(key, conversationId.value)
}

function conversationKey(memberId = member.user?.id || '') {
  return `smart-product-ai-conversation:${memberId}`
}

async function restoreCurrentAction() {
  if (!member.user || !conversationId.value) return
  const memberId = member.user.id
  const conversation = conversationId.value
  const requestId = ++activeActionRequest
  try {
    const action = await getCurrentAiActionApi(conversation)
    if (requestId !== activeActionRequest || !action || member.user?.id !== memberId) return
    if (conversationId.value !== conversation) return
    const existing = messages.value.find(item => item.action?.actionId === action.actionId)
    if (existing) {
      existing.action = action
    } else {
      messages.value.push({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: action.message,
        intent: 'CART_ADD_PREVIEW',
        action,
      })
    }
  } catch {
  }
}

async function sendMessage(text = input.value) {
  const message = text.trim()
  if (!message || sending.value || identity.role !== 'member' || !member.user) return
  const memberId = member.user.id
  const requestId = ++activeRequest
  activeActionRequest += 1
  messages.value.push({ id: crypto.randomUUID(), role: 'user', content: message })
  input.value = ''
  sending.value = true
  try {
    const response = await sendAiMessageApi(conversationId.value, message)
    if (requestId !== activeRequest || member.user?.id !== memberId) return
    conversationId.value = response.conversationId
    sessionStorage.setItem(conversationKey(), response.conversationId)
    messages.value.push({
      id: crypto.randomUUID(),
      role: 'assistant',
      content: response.answer,
      intent: response.intent,
      products: response.products,
      orders: response.orders,
      truncated: response.truncated,
      viewAllUrl: response.viewAllUrl || undefined,
      action: response.action || undefined,
    })
  } catch {
    if (requestId === activeRequest && member.user?.id === memberId) {
      messages.value.push({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'AI 助手当前暂时不可用。你仍可在商城搜索商品、在购物车结算，或到“我的订单”处理订单。',
        intent: 'AI_UNAVAILABLE',
      })
    }
  } finally {
    if (requestId === activeRequest) sending.value = false
  }
}

async function scrollToBottom() {
  await nextTick()
  messageList.value?.scrollTo({ top: messageList.value.scrollHeight, behavior: 'smooth' })
}

async function viewProduct(product: StorefrontProduct) {
  ai.close()
  await router.push({ path: '/storefront', query: { keyword: product.name } })
}

async function viewOrder(order: AiOrderSummary) {
  ai.close()
  await router.push(`/orders/${order.id}`)
}

async function viewAll(url?: string) {
  if (!url) return
  ai.close()
  await router.push(url)
}

function isActionPending(action?: AiCartAction) {
  return Boolean(action && action.status === 'PENDING' && new Date(action.expiresAt).getTime() > Date.now())
}

function actionStatusText(action?: AiCartAction) {
  if (!action) return ''
  if (action.status === 'PENDING' && !isActionPending(action)) return '已过期'
  return {
    PENDING: '待确认',
    EXECUTING: '执行中',
    SUCCEEDED: '已完成',
    FAILED: '执行失败',
    UNKNOWN: '结果待确认',
    CANCELLED: '已取消',
    EXPIRED: '已过期',
  }[action.status]
}

function actionTime(value: string) {
  return new Date(value).toLocaleString('zh-CN', { hour12: false })
}

function confirmAction(action?: AiCartAction) {
  if (action) void resolveAction(action, 'confirm')
}

function cancelAction(action?: AiCartAction) {
  if (action) void resolveAction(action, 'cancel')
}

function refreshAction(action?: AiCartAction) {
  if (action) void resolveAction(action, 'refresh')
}

async function resolveAction(action: AiCartAction, type: 'confirm' | 'cancel' | 'refresh') {
  if (actionBusy.value || !member.user) return
  if (type === 'refresh' ? action.status !== 'UNKNOWN' : !isActionPending(action)) return
  const memberId = member.user.id
  const requestId = ++activeActionRequest
  actionBusy.value = true
  try {
    const response = type === 'confirm'
      ? await confirmAiActionApi(action.actionId, conversationId.value)
      : type === 'cancel'
        ? await cancelAiActionApi(action.actionId, conversationId.value)
        : await refreshAiActionApi(action.actionId, conversationId.value)
    if (requestId !== activeActionRequest || member.user?.id !== memberId) return
    const message = messages.value.find(item => item.action?.actionId === action.actionId)
    if (message) message.action = response
    messages.value.push({ id: crypto.randomUUID(), role: 'assistant', content: response.message })
    if (type !== 'cancel' && response.status === 'SUCCEEDED') {
      void cart.load().catch(() => undefined)
    }
  } catch {
    if (requestId === activeActionRequest && member.user?.id === memberId) {
      messages.value.push({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: type === 'cancel' ? '取消操作暂时无法完成，请稍后重试。' : '加购结果暂时无法确认，请稍后重试。',
      })
    }
  } finally {
    if (requestId === activeActionRequest) actionBusy.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="identity.role === 'member' && member.isLoggedIn" class="ai-chat-widget">
      <button v-if="!ai.isOpen" class="ai-chat-launcher" aria-label="打开 AI 助手" @click="ai.open">
        <span>AI</span>
        <span>助手</span>
      </button>
      <section v-else class="ai-chat-panel" role="dialog" aria-label="会员 AI 助手">
        <header class="ai-chat-header">
          <div>
            <strong>商城 AI 助手</strong>
            <span>你好，{{ member.user?.nickname || member.user?.username }}</span>
          </div>
          <button class="ai-chat-icon-button" aria-label="收起 AI 助手" @click="ai.close">
            <el-icon><Close /></el-icon>
          </button>
        </header>

        <div ref="messageList" class="ai-chat-messages" aria-live="polite">
          <div
            v-for="message in messages"
            :key="message.id"
            class="ai-chat-message"
            :class="`is-${message.role}`"
          >
            <span class="ai-chat-message-role">{{ message.role === 'user' ? '我' : 'AI' }}</span>
            <div class="ai-chat-message-body">
              <p class="ai-chat-message-content">{{ message.content }}</p>
              <div v-if="message.products?.length" class="ai-chat-products">
                <button
                  v-for="product in message.products"
                  :key="product.id"
                  class="ai-chat-product"
                  :aria-label="`查看商品：${product.name}`"
                  @click="viewProduct(product)"
                >
                  <AppImage :src="product.mainImage" :alt="product.name" :width="48" :height="48" />
                  <span>
                    <strong>{{ product.name }}</strong>
                    <small>{{ product.brandName }} · {{ product.categoryName }}</small>
                  </span>
                </button>
              </div>
              <div v-if="message.orders?.length" class="ai-chat-orders">
                <button
                  v-for="order in message.orders"
                  :key="order.id"
                  class="ai-chat-order"
                  :aria-label="`查看订单：${order.orderNo}`"
                  @click="viewOrder(order)"
                >
                  <span class="ai-chat-order-header">
                    <strong>{{ order.orderNo }}</strong>
                    <span class="ai-chat-order-status">{{ orderStatusMeta[order.status]?.label || order.status }}</span>
                  </span>
                  <span class="ai-chat-order-summary">{{ order.itemSummary }}</span>
                  <span class="ai-chat-order-meta">
                    ¥{{ order.totalAmount.toFixed(2) }} · 共 {{ order.totalQuantity }} 件 · {{ order.createdAt.slice(0, 16).replace('T', ' ') }}
                  </span>
                </button>
              </div>
              <button
                v-if="message.viewAllUrl && (message.truncated || message.intent === 'GUIDE')"
                class="ai-chat-view-all"
                @click="viewAll(message.viewAllUrl)"
              >{{ message.intent === 'GUIDE' ? '前往处理' : '查看完整信息' }}</button>
              <div v-if="message.intent === 'AI_UNAVAILABLE'">
                <button class="ai-chat-view-all" @click="viewAll('/storefront')">前往商城</button>
                <button class="ai-chat-view-all" @click="viewAll('/orders')">我的订单</button>
              </div>
              <div v-if="message.action" class="ai-action-card">
                <div class="ai-action-header">
                  <strong>加购确认</strong>
                  <span class="ai-action-status" :data-status="message.action.status">{{ actionStatusText(message.action) }}</span>
                </div>
                <p class="ai-action-product">{{ message.action.productName }}</p>
                <p class="ai-action-sku">{{ message.action.skuName }}</p>
                <div class="ai-action-meta">
                  数量 {{ message.action.quantity }} 件 · 单价 ¥{{ message.action.unitPrice.toFixed(2) }} · 合计 ¥{{ message.action.totalPrice.toFixed(2) }}
                </div>
                <small v-if="isActionPending(message.action)">请在 {{ actionTime(message.action.expiresAt) }} 前确认</small>
                <p v-else class="ai-action-result">{{ message.action.message }}</p>
                <div v-if="isActionPending(message.action)" class="ai-action-buttons">
                  <el-button type="primary" size="small" :loading="actionBusy" @click="confirmAction(message.action)">确认执行</el-button>
                  <el-button size="small" :disabled="actionBusy" @click="cancelAction(message.action)">取消操作</el-button>
                </div>
                <div v-if="message.action.status === 'UNKNOWN'" class="ai-action-buttons">
                  <el-button type="primary" size="small" :loading="actionBusy" @click="refreshAction(message.action)">刷新结果</el-button>
                  <el-button size="small" :disabled="actionBusy" @click="viewAll('/cart')">查看购物车</el-button>
                </div>
              </div>
            </div>
          </div>
          <div v-if="sending" class="ai-chat-message is-assistant">
            <span class="ai-chat-message-role">AI</span>
            <p class="ai-chat-message-content ai-chat-thinking">正在处理...</p>
          </div>
        </div>

        <div v-if="messages.length === 1 && !sending" class="ai-chat-suggestions">
          <button @click="sendMessage('推荐商品')">推荐商品</button>
          <button @click="sendMessage('华为 Mate 80 多少钱')">查询商品价格</button>
          <button @click="sendMessage('查询最近3个订单')">最近3个订单</button>
          <button @click="sendMessage('今天心情不错')">随便聊聊</button>
        </div>

        <footer class="ai-chat-composer">
          <el-input
            v-model="input"
            type="textarea"
            :rows="2"
            resize="none"
            maxlength="2000"
            :disabled="sending"
            placeholder="输入想聊的内容或商品名称"
            aria-label="AI 对话内容"
            @keydown.enter.exact.prevent="sendMessage()"
          />
          <div class="ai-chat-composer-footer">
            <span>Enter 发送，Shift + Enter 换行</span>
            <el-button
              type="primary"
              :icon="Promotion"
              :loading="sending"
              :disabled="!input.trim()"
              @click="sendMessage()"
            >发送</el-button>
          </div>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

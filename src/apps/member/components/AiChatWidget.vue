<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Close, Promotion } from '@element-plus/icons-vue'
import { sendAiMessageApi } from '../api/ai'
import { useMemberStore } from '../stores/auth'
import { useAiStore } from '../stores/ai'
import { orderAfterSaleStatusMeta, orderStatusMeta } from '../utils/order'
import { useIdentityStore } from '../../../shared/stores/identity'
import AppImage from '../../../shared/components/AppImage.vue'
import type { StorefrontProduct } from '../../storefront/types'
import type { AiOrderSummary } from '../api/ai'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  products?: StorefrontProduct[]
  orders?: AiOrderSummary[]
  truncated?: boolean
  viewAllUrl?: string
}

const router = useRouter()
const member = useMemberStore()
const identity = useIdentityStore()
const ai = useAiStore()
const input = ref('')
const sending = ref(false)
const conversationId = ref('')
const messages = ref<ChatMessage[]>([])
const messageList = ref<HTMLElement | null>(null)
let activeRequest = 0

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

function resetConversation() {
  activeRequest += 1
  sending.value = false
  input.value = ''
  ai.close()
  messages.value = [{
    id: crypto.randomUUID(),
    role: 'assistant',
    content: '你好，我是商城 AI 助手。可以陪你闲聊，也可以帮你查询商品和订单信息。',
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

async function sendMessage(text = input.value) {
  const message = text.trim()
  if (!message || sending.value || identity.role !== 'member' || !member.user) return
  const memberId = member.user.id
  const requestId = ++activeRequest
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
      products: response.products,
      orders: response.orders,
      truncated: response.truncated,
      viewAllUrl: response.viewAllUrl || undefined,
    })
  } catch {
    if (requestId === activeRequest && member.user?.id === memberId) {
      messages.value.push({
        id: crypto.randomUUID(),
        role: 'assistant',
        content: '暂时无法完成这次对话，请稍后重试。你也可以到商城首页直接搜索商品。',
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
                  <span class="ai-chat-order-meta">
                    {{ order.trackingNo ? `${order.carrier || '已发货'} · ${order.trackingNo}` : '暂未发货' }}
                    · {{ orderAfterSaleStatusMeta[order.afterSaleStatus]?.label || order.afterSaleStatus }}
                  </span>
                </button>
              </div>
              <button
                v-if="message.truncated && message.viewAllUrl"
                class="ai-chat-view-all"
                @click="viewAll(message.viewAllUrl)"
              >查看完整信息</button>
            </div>
          </div>
          <div v-if="sending" class="ai-chat-message is-assistant">
            <span class="ai-chat-message-role">AI</span>
            <p class="ai-chat-message-content ai-chat-thinking">正在思考...</p>
          </div>
        </div>

        <div v-if="messages.length === 1 && !sending" class="ai-chat-suggestions">
          <button @click="sendMessage('我是谁')">我是谁</button>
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

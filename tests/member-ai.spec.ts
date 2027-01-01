import { expect, test, type Page, type Route } from '@playwright/test'

const memberProfile = {
  id: '1001',
  username: 'deploy_user',
  phone: '13900000000',
  nickname: '部署练习用户',
  status: 'ENABLED',
  version: 0,
}

const product = {
  id: '10000',
  spuNo: 'SPU20260001',
  name: '华为 Mate 80',
  subTitle: '旗舰智能手机',
  mainImage: null,
  categoryId: '1110',
  categoryName: '智能手机',
  categoryPath: ['1000', '1100', '1110'],
  brandId: '200',
  brandName: '华为',
  minPrice: 4999,
  maxPrice: 5499,
  updatedAt: '2026-12-27T10:00:00',
  skus: [],
}

function success(data: unknown) {
  return { code: 'SUCCESS', message: 'success', data }
}

function json(route: Route, data: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(success(data)) })
}

async function mockStorefront(page: Page) {
  await page.route('**/api/member/ai/actions/current?*', route => json(route, null))
  await page.route('**/api/open/categories/tree', route => json(route, []))
  await page.route('**/api/open/brands', route => json(route, []))
  await page.route('**/api/open/promotions/current', route => json(route, {
    startAt: '2026-12-27T10:00:00',
    endAt: new Date(Date.now() + 1800000).toISOString().slice(0, 19),
    products: [],
  }))
  await page.route('**/api/open/products/search?*', route => json(route, {
    records: [product], total: 1, pageNum: 1, pageSize: 8, pages: 1,
  }))
}

async function loginAsMember(page: Page) {
  await page.addInitScript(profile => {
    localStorage.setItem('smart-product-active-role', 'member')
    localStorage.setItem('smart-product-member-token', 'test-member-token')
    localStorage.setItem('smart-product-member-user', JSON.stringify(profile))
  }, memberProfile)
}

test('会员可以查询和打开商品', async ({ page }) => {
  const requests: { message: string; conversationId: string }[] = []
  await loginAsMember(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/chat', async route => {
    expect(route.request().headers().authorization).toBe('Bearer test-member-token')
    const request = route.request().postDataJSON() as { message: string; conversationId: string }
    requests.push(request)
    await json(route, {
      conversationId: 'member-conversation',
      intent: 'PRODUCT_DETAIL',
      answer: '华为 Mate 80 的价格为 ¥4999.00 - ¥5499.00。',
      products: [product],
    })
  })
  await page.goto('/storefront')
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await expect(dialog).toBeVisible()
  const initialConversationId = await page.evaluate(() => sessionStorage.getItem('smart-product-ai-conversation:1001'))
  await dialog.getByRole('textbox', { name: 'AI 对话内容' }).fill('帮我查一下华为 Mate 80 多少钱')
  await dialog.getByRole('button', { name: '发送', exact: true }).click()
  await expect(dialog.getByText('华为 Mate 80 的价格为 ¥4999.00 - ¥5499.00。', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '查看商品：华为 Mate 80' })).toBeVisible()
  expect(requests.map(request => request.conversationId)).toHaveLength(1)
  expect(requests[0].conversationId).toBe(initialConversationId)
  expect(await page.evaluate(() => sessionStorage.getItem('smart-product-ai-conversation:1001'))).toBe('member-conversation')

  await dialog.getByRole('button', { name: '查看商品：华为 Mate 80' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(/\/storefront\?keyword=/)
  await expect(page.getByPlaceholder('搜索商品名称或编号')).toHaveValue('华为 Mate 80')
  await expect(page.locator('.storefront-product-card')).toHaveCount(1)
})

for (const role of ['guest', 'admin'] as const) {
  test(`${role === 'guest' ? '游客' : '管理员'}看不到会员 AI 入口`, async ({ page }) => {
    await page.addInitScript(activeRole => {
      localStorage.setItem('smart-product-active-role', activeRole)
    }, role)
    await mockStorefront(page)
    await page.goto('/storefront')
    await expect(page.getByRole('button', { name: 'AI 助手', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '打开 AI 助手' })).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: '会员 AI 助手' })).toHaveCount(0)
  })
}

test('桌面聊天窗口加宽且手机端不溢出', async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 960 })
  await loginAsMember(page)
  await mockStorefront(page)
  await page.goto('/storefront')
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  const desktop = await dialog.boundingBox()
  expect(desktop).not.toBeNull()
  expect(desktop!.width).toBe(900)
  expect(desktop!.height).toBe(620)
  expect(desktop!.x + desktop!.width).toBe(1512)
  expect(desktop!.y + desktop!.height).toBe(936)

  await page.setViewportSize({ width: 390, height: 844 })
  const mobile = await dialog.boundingBox()
  expect(mobile).not.toBeNull()
  expect(mobile!.width).toBe(358)
  expect(mobile!.height).toBe(812)
  expect(mobile!.x + mobile!.width).toBe(374)
  expect(mobile!.y + mobile!.height).toBe(828)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('AI 请求失败时显示兜底消息并允许重试', async ({ page }) => {
  await loginAsMember(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/chat', route => route.fulfill({
    status: 503,
    contentType: 'application/json',
    body: JSON.stringify({ code: 'AI_UNAVAILABLE', message: '服务暂不可用', data: null }),
  }))
  await page.goto('/storefront')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('button', { name: '随便聊聊', exact: true }).click()
  await expect(dialog.getByText('AI 助手当前暂时不可用。你仍可在商城搜索商品、在购物车结算，或到“我的订单”处理订单。', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '前往商城', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '我的订单', exact: true })).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: 'AI 对话内容' })).toBeEnabled()
  await expect(dialog.getByRole('button', { name: '发送', exact: true })).toBeDisabled()
})

test('会员可以查看精简订单结果并进入完整列表', async ({ page }) => {
  const orders = Array.from({ length: 5 }, (_, index) => ({
    id: String(index + 1),
    orderNo: `ORD2026000${index + 1}`,
    status: 'SHIPPED',
    totalQuantity: 1,
    totalAmount: 4999,
    createdAt: '2026-12-28T01:00:00',
    itemSummary: '华为 Mate 80 × 1',
  }))
  await loginAsMember(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/chat', route => json(route, {
    conversationId: 'member-conversation',
    intent: 'ORDER_SEARCH',
    answer: '你要查询最近20个订单，窗口先展示最近5个，完整结果请到“我的订单”页面查看。',
    products: [],
    orders,
    truncated: true,
    viewAllUrl: '/orders',
  }))
  await page.route('**/api/orders?*', route => json(route, {
    records: [], total: 0, pageNum: 1, pageSize: 10, pages: 0,
  }))
  await page.goto('/storefront')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('textbox', { name: 'AI 对话内容' }).fill('查询最近20个订单')
  await dialog.getByRole('button', { name: '发送', exact: true }).click()

  await expect(dialog.locator('.ai-chat-order')).toHaveCount(5)
  await expect(dialog.getByRole('button', { name: '查看订单：ORD20260001' })).toBeVisible()
  await expect(dialog.locator('.ai-chat-order-summary').first()).toHaveText('华为 Mate 80 × 1')
  await dialog.getByRole('button', { name: '查看完整信息', exact: true }).click()
  await expect(page).toHaveURL(/\/orders$/)
})

test('多意图只显示拆分提示而不展示业务卡片', async ({ page }) => {
  await loginAsMember(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/chat', route => json(route, {
    conversationId: 'member-conversation',
    intent: 'MULTIPLE_INTENT',
    answer: '检测到多个业务意图，请一次只发送一个指令。',
    products: [],
    orders: [],
    truncated: false,
    viewAllUrl: null,
  }))
  await page.goto('/storefront')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('textbox', { name: 'AI 对话内容' }).fill('查询订单并取消订单')
  await dialog.getByRole('button', { name: '发送', exact: true }).click()
  await expect(dialog.getByText('检测到多个业务意图，请一次只发送一个指令。', { exact: true })).toBeVisible()
  await expect(dialog.locator('.ai-chat-order')).toHaveCount(0)
  await expect(dialog.locator('.ai-chat-product')).toHaveCount(0)
})

test('退出并重新登录后开启空白 AI 会话', async ({ page }) => {
  let clearRequested = false
  await loginAsMember(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/chat', route => json(route, {
    conversationId: 'member-conversation',
    intent: 'GENERAL_CHAT',
    answer: '这次对话应该被清除',
    products: [],
    orders: [],
    truncated: false,
    viewAllUrl: null,
  }))
  await page.route('**/api/member/ai/conversations/*', async route => {
    if (route.request().method() === 'DELETE') {
      clearRequested = true
      await json(route, null)
    } else {
      await route.continue()
    }
  })
  await page.route('**/api/member/auth/logout', route => json(route, null))
  await page.route('**/api/member/auth/login', route => json(route, {
    tokenType: 'Bearer', accessToken: 'test-member-token', expiresIn: 7200, user: memberProfile,
  }))
  await page.goto('/storefront')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  let dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('button', { name: '随便聊聊', exact: true }).click()
  await expect(dialog.getByText('这次对话应该被清除', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '退出登录', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(clearRequested).toBe(true)
  expect(await page.evaluate(() => sessionStorage.getItem('smart-product-ai-conversation:1001'))).toBeNull()

  await page.getByPlaceholder('用户名或手机号').fill('deploy_user')
  await page.getByPlaceholder('密码', { exact: true }).fill('Deploy@123456')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page).toHaveURL(/\/storefront$/)
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await expect(dialog.getByText('你好，我是商城 AI 助手。可以陪你闲聊、查询商品和订单，也可以帮你确认加购。', { exact: true })).toBeVisible()
  await expect(dialog.getByText('这次对话应该被清除', { exact: true })).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('smart-product-ai-conversation:1001'))).not.toBe('member-conversation')
})


test('不支持的操作会引导用户到对应页面', async ({ page }) => {
  await loginAsMember(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/chat', route => json(route, {
    conversationId: 'member-conversation',
    intent: 'GUIDE',
    answer: '支付、取消、确认收货和售后请到“我的订单”处理。',
    products: [],
    orders: [],
    truncated: false,
    viewAllUrl: '/orders',
    action: null,
  }))
  await page.route('**/api/orders?*', route => json(route, {
    records: [], total: 0, pageNum: 1, pageSize: 10, pages: 0,
  }))
  await page.goto('/storefront')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('textbox', { name: 'AI 对话内容' }).fill('帮我取消订单')
  await dialog.getByRole('button', { name: '发送', exact: true }).click()

  await expect(dialog.getByText('支付、取消、确认收货和售后请到“我的订单”处理。', { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: '前往处理', exact: true }).click()
  await expect(page).toHaveURL(/\/orders$/)
})


test('模型额度耗尽时显示传统页面入口', async ({ page }) => {
  await loginAsMember(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/chat', route => json(route, {
    conversationId: 'member-conversation',
    intent: 'AI_UNAVAILABLE',
    answer: 'AI 助手当前暂时不可用。你仍可在商城搜索商品、在购物车结算，或到“我的订单”处理订单。',
    products: [],
    orders: [],
    truncated: false,
    viewAllUrl: null,
    action: null,
  }))
  await page.route('**/api/orders?*', route => json(route, {
    records: [], total: 0, pageNum: 1, pageSize: 10, pages: 0,
  }))
  await page.goto('/storefront')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('button', { name: '随便聊聊', exact: true }).click()

  await expect(dialog.getByText('AI 助手当前暂时不可用。你仍可在商城搜索商品、在购物车结算，或到“我的订单”处理订单。', { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: '我的订单', exact: true }).click()
  await expect(page).toHaveURL(/\/orders$/)
})

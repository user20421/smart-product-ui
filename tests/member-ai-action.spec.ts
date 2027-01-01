import { expect, test, type Page, type Route } from '@playwright/test'

const memberProfile = {
  id: '1001',
  username: 'deploy_user',
  phone: '13900000000',
  nickname: '部署练习用户',
  status: 'ENABLED',
  version: 0,
}

function success(data: unknown) {
  return { code: 'SUCCESS', message: 'success', data }
}

function json(route: Route, data: unknown) {
  return route.fulfill({ contentType: 'application/json', body: JSON.stringify(success(data)) })
}

function previewAction() {
  return {
    actionId: 'action-1',
    conversationId: 'member-conversation',
    status: 'PENDING',
    message: '请确认是否加购该商品。',
    added: null,
    productId: '10000',
    skuId: '20000',
    productName: '华为 Mate 80',
    skuName: '华为 Mate 80 256GB / 白色',
    quantity: 1,
    unitPrice: 3499.3,
    totalPrice: 3499.3,
    expiresAt: new Date(Date.now() + 300000).toISOString(),
  }
}

async function mockStorefront(page: Page) {
  await page.route('**/api/member/ai/actions/current?*', route => json(route, null))
  await page.route('**/api/open/categories/tree', route => json(route, []))
  await page.route('**/api/open/brands', route => json(route, []))
  await page.route('**/api/open/promotions/current', route => json(route, {
    startAt: '2026-12-28T01:00:00',
    endAt: new Date(Date.now() + 1800000).toISOString().slice(0, 19),
    products: [],
  }))
  await page.route('**/api/open/products/search?*', route => json(route, {
    records: [], total: 0, pageNum: 1, pageSize: 8, pages: 0,
  }))
}

async function mockMemberSession(page: Page) {
  await page.addInitScript(profile => {
    localStorage.setItem('smart-product-active-role', 'member')
    localStorage.setItem('smart-product-member-token', 'test-member-token')
    localStorage.setItem('smart-product-member-user', JSON.stringify(profile))
  }, memberProfile)
}

async function preparePage(page: Page) {
  await mockMemberSession(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/chat', route => json(route, {
    conversationId: 'member-conversation',
    intent: 'CART_ADD_PREVIEW',
    answer: '请确认是否将商品加入购物车。',
    products: [],
    orders: [],
    truncated: false,
    viewAllUrl: '/cart',
    action: previewAction(),
  }))
  await page.goto('/storefront')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('textbox', { name: 'AI 对话内容' }).fill('华为Mate80白色256GB加购一件')
  await dialog.getByRole('button', { name: '发送', exact: true }).click()
  await expect(dialog.locator('.ai-action-card')).toBeVisible()
  return dialog
}

test('用户通过按钮确认加购并看到真实结果', async ({ page }) => {
  let confirmCalls = 0
  await preparePage(page)
  await page.route('**/api/member/ai/actions/action-1/confirm', async route => {
    confirmCalls += 1
    expect(route.request().postDataJSON().conversationId).toBe('member-conversation')
    await json(route, {
      ...previewAction(),
      status: 'SUCCEEDED',
      message: '已将商品加入购物车，数量 1 件。',
      added: true,
    })
  })
  await page.route('**/api/cart', route => json(route, {
    items: [], totalQuantity: 1, totalAmount: 3499.3, selectedQuantity: 1, selectedAmount: 3499.3,
  }))
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('button', { name: '确认执行', exact: true }).click()

  await expect(dialog.locator('.ai-action-status')).toHaveText('已完成')
  await expect(dialog.locator('.ai-action-result')).toHaveText('已将商品加入购物车，数量 1 件。')
  await expect(dialog.locator('.ai-chat-message-content').last()).toHaveText('已将商品加入购物车，数量 1 件。')
  await expect(dialog.getByRole('button', { name: '确认执行', exact: true })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: '取消操作', exact: true })).toHaveCount(0)
  expect(confirmCalls).toBe(1)
})

test('用户取消预览后不显示执行按钮', async ({ page }) => {
  let confirmCalls = 0
  await preparePage(page)
  await page.route('**/api/member/ai/actions/action-1/confirm', async route => {
    confirmCalls += 1
    await json(route, previewAction())
  })
  await page.route('**/api/member/ai/actions/action-1/cancel', route => json(route, {
    ...previewAction(),
    status: 'CANCELLED',
    message: '操作已取消，未执行任何修改。',
  }))
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('button', { name: '取消操作', exact: true }).click()

  await expect(dialog.locator('.ai-action-status')).toHaveText('已取消')
  await expect(dialog.locator('.ai-action-result')).toHaveText('操作已取消，未执行任何修改。')
  await expect(dialog.locator('.ai-chat-message-content').last()).toHaveText('操作已取消，未执行任何修改。')
  await expect(dialog.getByRole('button', { name: '确认执行', exact: true })).toHaveCount(0)
  expect(confirmCalls).toBe(0)
})

test('过期预览不显示确认或取消按钮', async ({ page }) => {
  await mockMemberSession(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/chat', route => json(route, {
    conversationId: 'member-conversation',
    intent: 'CART_ADD_PREVIEW',
    answer: '请确认是否将商品加入购物车。',
    products: [],
    orders: [],
    truncated: false,
    viewAllUrl: '/cart',
    action: { ...previewAction(), expiresAt: new Date(Date.now() - 1000).toISOString() },
  }))
  await page.goto('/storefront')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('textbox', { name: 'AI 对话内容' }).fill('华为Mate80白色256GB加购一件')
  await dialog.getByRole('button', { name: '发送', exact: true }).click()

  await expect(dialog.locator('.ai-action-status')).toHaveText('已过期')
  await expect(dialog.getByRole('button', { name: '确认执行', exact: true })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: '取消操作', exact: true })).toHaveCount(0)
})


test('重新打开页面后恢复待确认面板', async ({ page }) => {
  await mockMemberSession(page)
  await mockStorefront(page)
  await page.route('**/api/member/ai/actions/current?*', route => json(route, previewAction()))
  await page.goto('/storefront')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()

  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await expect(dialog.locator('.ai-action-card')).toBeVisible()
  await expect(dialog.locator('.ai-action-status')).toHaveText('待确认')
  await expect(dialog.getByRole('button', { name: '确认执行', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '取消操作', exact: true })).toBeVisible()
})

test('结果未知时可以刷新对账且不重复确认', async ({ page }) => {
  let confirmCalls = 0
  let refreshCalls = 0
  await preparePage(page)
  await page.route('**/api/member/ai/actions/action-1/confirm', async route => {
    confirmCalls += 1
    await json(route, {
      ...previewAction(),
      status: 'UNKNOWN',
      message: '加购结果暂时无法确认，请刷新结果或到购物车核对。',
    })
  })
  await page.route('**/api/member/ai/actions/action-1/refresh', async route => {
    refreshCalls += 1
    await json(route, {
      ...previewAction(),
      status: 'SUCCEEDED',
      message: '该商品已在购物车，已核对且未重复添加。',
      added: null,
    })
  })
  await page.route('**/api/cart', route => json(route, {
    items: [], totalQuantity: 1, totalAmount: 3499.3, selectedQuantity: 1, selectedAmount: 3499.3,
  }))
  const dialog = page.getByRole('dialog', { name: '会员 AI 助手' })
  await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  await expect(dialog.locator('.ai-action-status')).toHaveText('结果待确认')
  await expect(dialog.getByRole('button', { name: '刷新结果', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '查看购物车', exact: true })).toBeVisible()

  await dialog.getByRole('button', { name: '刷新结果', exact: true }).click()

  await expect(dialog.locator('.ai-action-status')).toHaveText('已完成')
  await expect(dialog.locator('.ai-action-result')).toHaveText('该商品已在购物车，已核对且未重复添加。')
  await expect(dialog.getByRole('button', { name: '刷新结果', exact: true })).toHaveCount(0)
  expect(confirmCalls).toBe(1)
  expect(refreshCalls).toBe(1)
})

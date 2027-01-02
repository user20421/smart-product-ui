import { expect, test, type Page, type Route } from '@playwright/test'

const baseItem = {
  id: '10',
  skuId: '1001',
  spuId: '2001',
  skuNo: 'SKU-TEST',
  skuName: '测试手机',
  specs: [],
  imageUrl: null,
  unitPrice: 99,
  quantity: 2,
  lineTotal: 198,
  refundedQuantity: 0,
  availableAfterSaleQuantity: 2,
}

const baseOrder = {
  id: '1',
  orderNo: 'ORD-TEST-1',
  status: 'PAID',
  totalQuantity: 2,
  totalAmount: 198,
  receiverName: '测试收件人',
  receiverPhone: '13900000000',
  fullAddress: '浙江省杭州市西湖区测试地址',
  createdAt: '2026-12-27T10:00:00',
  cancelledAt: null,
  paidAt: '2026-12-27T10:05:00',
  carrier: null,
  trackingNo: null,
  shippedAt: null,
  receivedAt: null,
  afterSaleStatus: 'NONE',
  refundedQuantity: 0,
  refundAmount: 0,
  expiresAt: '2026-12-27T10:20:00',
  version: 0,
}

function makeOrder(status: string) {
  return { ...baseOrder, status, items: [{ ...baseItem }] }
}

function success(data: unknown) {
  return { code: 'SUCCESS', message: 'success', data }
}

function json(route: Route, data: unknown) {
  return route.fulfill({ contentType: 'application/json', body: JSON.stringify(success(data)) })
}

async function mockAdminSession(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('smart-product-token', 'test-admin-token')
    localStorage.setItem('smart-product-user', JSON.stringify({
      id: '1', username: 'admin', nickname: '系统管理员', roles: ['ROLE_ADMIN'], permissions: ['*'],
    }))
  })
}

async function mockMemberSession(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('smart-product-member-token', 'test-member-token')
    localStorage.setItem('smart-product-member-user', JSON.stringify({
      id: '1001', username: 'member', nickname: '测试会员', phone: '13900000000', roles: ['ROLE_MEMBER'], permissions: [],
    }))
  })
}

test('统一登录页提供会员和管理员入口', async ({ page }) => {
  await page.goto('/admin/login')

  await expect(page).toHaveURL(/\/login\?role=admin/)
  await expect(page.getByRole('button', { name: '会员登录', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '管理员登录', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '游客浏览', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '只读用户', exact: true })).toHaveCount(0)
})

test('管理员可以一键发货并查看运单信息', async ({ page }) => {
  await mockAdminSession(page)
  let order = makeOrder('PAID')
  await page.route('**/api/admin/orders?*', route => json(route, {
    records: [order], total: 1, pageNum: 1, pageSize: 10, pages: 1,
  }))
  await page.route('**/api/admin/orders/1/ship', async route => {
    expect(route.request().method()).toBe('POST')
    order = {
      ...order,
      status: 'SHIPPED',
      carrier: '智能物流',
      trackingNo: 'SP1234561',
      shippedAt: '2026-12-27T10:10:00',
    }
    await json(route, order)
  })

  await page.goto('/admin/orders')
  await expect(page.getByRole('heading', { name: '订单管理', exact: true, level: 2 })).toBeVisible()
  await page.getByRole('button', { name: '发货', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: '确认发货', exact: true }).click()

  await expect(page.getByText('已发货，运单号：SP1234561')).toBeVisible()
  await expect(page.getByText('已发货', { exact: true }).first()).toBeVisible()
  await page.locator('.el-table__expand-icon').click()
  await expect(page.getByText('SP1234561', { exact: true })).toBeVisible()
})

test('管理员按原申请审批整份售后', async ({ page }) => {
  await mockAdminSession(page)
  let afterSale = {
    id: '20',
    afterSaleNo: 'AS-TEST-1',
    orderId: '1',
    orderNo: 'ORD-TEST-1',
    status: 'PENDING',
    reason: '只退一件',
    totalQuantity: 1,
    refundAmount: 99,
    createdAt: '2026-12-27T10:20:00',
    reviewedAt: null,
    completedAt: null,
    items: [{
      orderItemId: '10', skuId: '1001', skuName: '测试手机', quantity: 1, unitPrice: 99, refundAmount: 99,
    }],
  }
  await page.route('**/api/admin/after-sales?*', route => json(route, {
    records: [afterSale], total: 1, pageNum: 1, pageSize: 10, pages: 1,
  }))
  await page.route('**/api/admin/after-sales/assistant/settings', route => json(route, {
    id: '1', mode: 'PREVIEW', autoApproveMaxAmount: 100, afterSaleMaxAgeDays: 7,
    autoRejectEnabled: true, version: 0, updatedAt: '2027-01-02T00:00:00Z',
  }))
  await page.route('**/api/admin/after-sales/assistant/auto/status', route => json(route, {
    mode: 'PREVIEW', schedulerEnabled: true, running: true, dailyUsed: 0, dailyLimit: 100,
    pendingCount: 1, totalToday: 0, succeededToday: 0, manualToday: 0, failedToday: 0,
    modelCalls: 0, failedModelCalls: 0, modelUsageAvailable: true, inputTokens: 0, outputTokens: 0,
  }))
  await page.route('**/api/admin/after-sales/20/approve', async route => {
    expect(route.request().method()).toBe('POST')
    afterSale = { ...afterSale, status: 'COMPLETED', completedAt: '2026-12-27T10:30:00' }
    await json(route, afterSale)
  })

  await page.goto('/admin/after-sales')
  await expect(page.getByRole('heading', { name: '售后审核', exact: true, level: 2 })).toBeVisible()
  await page.locator('.el-table__expand-icon').click()
  await expect(page.getByText('测试手机', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '同意', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: '确定同意', exact: true }).click()

  await expect(page.getByText('已通过申请，模拟退款和库存回补已完成')).toBeVisible()
  await expect(page.locator('.el-tag__content').getByText('退款完成', { exact: true })).toBeVisible()
})

test('会员确认收货后可以按数量申请部分退款', async ({ page }) => {
  await mockMemberSession(page)
  let order = {
    ...makeOrder('SHIPPED'),
    carrier: '智能物流',
    trackingNo: 'SP1234561',
    shippedAt: '2026-12-27T10:10:00',
  }
  let afterSales: unknown[] = []
  let submittedQuantity = 0
  await page.route('**/api/orders/1', route => json(route, order))
  await page.route('**/api/orders/1/after-sales', async route => {
    if (route.request().method() === 'GET') {
      await json(route, afterSales)
      return
    }
    const payload = route.request().postDataJSON()
    submittedQuantity = payload.items[0].quantity
    const afterSale = {
      id: '30',
      afterSaleNo: 'AS-MEMBER-1',
      orderId: '1',
      orderNo: 'ORD-TEST-1',
      status: 'PENDING',
      reason: payload.reason,
      totalQuantity: 1,
      refundAmount: 99,
      createdAt: '2026-12-27T10:30:00',
      reviewedAt: null,
      completedAt: null,
      items: [{ orderItemId: '10', skuId: '1001', skuName: '测试手机', quantity: 1, unitPrice: 99, refundAmount: 99 }],
    }
    afterSales = [afterSale]
    order = {
      ...order,
      afterSaleStatus: 'PENDING',
      items: [{ ...order.items[0], availableAfterSaleQuantity: 1 }],
    }
    await json(route, afterSale)
  })
  await page.route('**/api/orders/1/confirm', async route => {
    order = { ...order, status: 'COMPLETED', receivedAt: '2026-12-27T10:25:00' }
    await json(route, order)
  })

  await page.goto('/orders/1')
  await expect(page.getByText('SP1234561', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '确认收货', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: '确认收货', exact: true }).click()
  await page.getByRole('button', { name: '申请售后', exact: true }).click()
  await page.getByRole('spinbutton').fill('1')
  await page.getByRole('button', { name: '提交申请', exact: true }).click()
  await page.getByRole('dialog', { name: '申请售后', exact: true }).getByRole('button', { name: '提交申请', exact: true }).click()

  await expect(page.getByText('售后申请已提交，请等待管理员审核')).toBeVisible()
  await expect(page.getByText('售后记录', { exact: true })).toBeVisible()
  await expect(page.getByText('AS-MEMBER-1', { exact: true })).toBeVisible()
  expect(submittedQuantity).toBe(1)
})

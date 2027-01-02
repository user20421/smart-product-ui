import { expect, test, type Page, type Route } from '@playwright/test'

const admin = {
  id: '1', username: 'admin', nickname: '系统管理员', roles: ['ROLE_ADMIN'], permissions: ['*'],
}

function success(data: unknown) {
  return { code: 'SUCCESS', message: 'success', data }
}

function json(route: Route, data: unknown) {
  return route.fulfill({ contentType: 'application/json', body: JSON.stringify(success(data)) })
}

const settings = {
  id: '1', mode: 'PREVIEW', autoApproveMaxAmount: 100, afterSaleMaxAgeDays: 7,
  autoRejectEnabled: true, version: 0, updatedAt: '2027-01-02T00:00:00Z',
}

const autoStatus = {
  mode: 'PREVIEW', schedulerEnabled: true, running: true, dailyUsed: 8, dailyLimit: 100,
  pendingCount: 12, totalToday: 8, succeededToday: 5, manualToday: 2, failedToday: 1,
  modelCalls: 16, failedModelCalls: 1, modelUsageAvailable: true, inputTokens: 3200, outputTokens: 1100,
}

const baseReview = {
  reviewId: 'R1',
  afterSaleId: '20',
  afterSaleNo: 'AS-TEST-1',
  status: 'WAITING_ADMIN',
  decision: 'APPROVE',
  mode: 'SINGLE_AUTO',
  summary: '订单和退款金额一致，建议通过。',
  facts: {
    refundAmount: 99, totalQuantity: 1, orderStatus: 'COMPLETED', paymentStatus: 'SUCCESS', reason: '不想要了',
  },
  analysis: {
    reasonCategory: 'NO_LONGER_NEEDED', consistency: 'CONSISTENT', clarity: 'CLEAR', riskFlags: [],
    suggestedDecision: 'APPROVE', summary: '订单和退款金额一致，建议通过。', evidenceRefs: ['order.status'],
  },
  critic: { verdict: 'PASS', issues: [], summaryQuality: 'GOOD', rationale: '依据完整' },
  rules: { recommendation: 'APPROVE', reason: '符合低风险售后规则', ruleCodes: ['POLICY_APPROVE_ELIGIBLE'] },
  result: {},
  reviewRound: 0,
  createdAt: '2027-01-02T00:00:00Z',
  expiresAt: '2027-01-02T00:30:00Z',
  startedAt: '',
  message: '等待管理员确认。',
  attempted: false,
}

async function setup(page: Page) {
  await page.addInitScript(user => {
    localStorage.setItem('smart-product-active-role', 'admin')
    localStorage.setItem('smart-product-token', 'test-admin-token')
    localStorage.setItem('smart-product-user', JSON.stringify(user))
  }, admin)
  await page.route('**/api/auth/me', route => json(route, admin))
  await page.route('**/api/admin/after-sales/assistant/settings', route => json(route, settings))
  await page.route('**/api/admin/after-sales/assistant/auto/status', route => json(route, autoStatus))
  await page.route('**/api/admin/after-sales?*', route => json(route, {
    records: [{
      id: '20', afterSaleNo: 'AS-TEST-1', orderId: '1', orderNo: 'ORD-TEST-1', status: 'PENDING',
      reason: '不想要了', totalQuantity: 1, refundAmount: 99, createdAt: '2027-01-02T00:00:00Z',
      reviewedAt: null, completedAt: null,
      items: [{ orderItemId: '10', skuId: '1001', skuName: '测试手机', quantity: 1, unitPrice: 99, refundAmount: 99 }],
    }],
    total: 1, pageNum: 1, pageSize: 10, pages: 1,
  }))
}

test('智能预审后由管理员确认通过', async ({ page }) => {
  let confirmCount = 0
  await setup(page)
  await page.route('**/api/admin/after-sales/assistant/20/review', route => json(route, baseReview))
  await page.route('**/api/admin/after-sales/assistant/reviews/R1/confirm?*', route => {
    confirmCount += 1
    return json(route, {
      ...baseReview,
      status: 'SUCCEEDED', decision: 'APPROVE', message: '售后审核及结果复核已完成。',
      result: { status: 'COMPLETED', refundStatus: 'SUCCESS', refundNo: 'RF1' }, attempted: true,
    })
  })

  await page.goto('/admin/after-sales')
  await page.getByRole('button', { name: '智能审核', exact: true }).click()
  await expect(page.getByText('订单和退款金额一致，建议通过。', { exact: true })).toBeVisible()
  await expect(page.locator('.review-section .el-tag').first()).toHaveText('符合低风险自动通过条件')
  await expect(page.getByText('POLICY_APPROVE_ELIGIBLE', { exact: true })).toBeHidden()
  await page.getByRole('button', { name: '同意申请', exact: true }).click()

  await expect(page.getByText('已通过', { exact: true })).toBeVisible()
  await expect(page.getByText('售后状态：COMPLETED；退款状态：SUCCESS', { exact: true })).toBeVisible()
  expect(confirmCount).toBe(1)
})

test('自动拒绝结果包含总结和持久化审计', async ({ page }) => {
  await setup(page)
  await page.route('**/api/admin/after-sales/assistant/20/review', route => json(route, {
    ...baseReview,
    status: 'SUCCEEDED', decision: 'REJECT', summary: '申请数量超过可退数量，已拒绝。',
    message: '售后审核及结果复核已完成。', attempted: true,
    result: { status: 'REJECTED', refundStatus: '', refundNo: '' },
  }))
  await page.route('**/api/admin/after-sales/assistant/reviews/R1/audit', route => json(route, [{
    auditId: '1', reviewId: 'R1', afterSaleId: '20', status: 'SUCCEEDED', decision: 'REJECT',
    summary: '申请数量超过可退数量，已拒绝。', message: '完成', createdAt: '2027-01-02T00:01:00Z',
  }]))

  await page.goto('/admin/after-sales')
  await page.getByRole('button', { name: '智能审核', exact: true }).click()
  await expect(page.getByRole('dialog', { name: '智能售后助手' }).getByText('已拒绝', { exact: true })).toBeVisible()
  await expect(page.getByText('申请数量超过可退数量，已拒绝。', { exact: true })).toBeVisible()
  await page.locator('.audit-details summary').click()
  await expect(page.locator('.audit-details ol')).toContainText('申请数量超过可退数量，已拒绝。')
})

test('需要证据的申请转人工并可由管理员拒绝', async ({ page }) => {
  await setup(page)
  await page.route('**/api/admin/after-sales/assistant/20/review', route => json(route, {
    ...baseReview,
    decision: 'MANUAL', summary: '用户反馈少发商品，需要人工核对发货记录。',
    analysis: { ...baseReview.analysis, reasonCategory: 'WRONG_OR_MISSING_ITEM', suggestedDecision: 'MANUAL', riskFlags: ['缺少发货凭证'] },
    critic: { verdict: 'MANUAL', issues: ['缺少证据'], summaryQuality: 'GOOD', rationale: '需要人工' },
  }))
  await page.route('**/api/admin/after-sales/assistant/reviews/R1/confirm?*', route => json(route, {
    ...baseReview,
    status: 'SUCCEEDED', decision: 'REJECT', summary: '管理员已拒绝申请。',
    result: { status: 'REJECTED', refundStatus: '', refundNo: '' }, attempted: true,
  }))

  await page.goto('/admin/after-sales')
  await page.getByRole('button', { name: '智能审核', exact: true }).click()
  await expect(page.getByText('转人工审核', { exact: true })).toBeVisible()
  await expect(page.locator('.risk-item').getByText('缺少发货凭证', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '拒绝申请', exact: true }).click()

  await expect(page.getByRole('dialog', { name: '智能售后助手' }).getByText('已拒绝', { exact: true })).toBeVisible()
})

test('管理员可以切换为单笔自动审核模式', async ({ page }) => {
  let submitted: any = null
  await setup(page)
  await page.route('**/api/admin/after-sales/assistant/settings', async route => {
    if (route.request().method() === 'PUT') {
      submitted = route.request().postDataJSON()
      await json(route, { ...settings, ...submitted, version: 1 })
      return
    }
    await json(route, settings)
  })

  await page.goto('/admin/after-sales')
  await page.locator('.assistant-settings .el-select').click()
  await page.getByRole('option', { name: '单笔自动审核', exact: true }).click()
  await page.getByRole('button', { name: '保存设置', exact: true }).click()

  await expect(page.getByText('智能售后设置已保存', { exact: true })).toBeVisible()
  expect(submitted.mode).toBe('SINGLE_AUTO')
  expect(submitted.autoApproveMaxAmount).toBe(100)
  expect(submitted.version).toBe(0)
})

test('执行结果未知时只读复核且不重复确认', async ({ page }) => {
  let confirmCount = 0
  await setup(page)
  await page.route('**/api/admin/after-sales/assistant/20/review', route => json(route, baseReview))
  await page.route('**/api/admin/after-sales/assistant/reviews/R1/confirm?*', route => {
    confirmCount += 1
    return json(route, {
      ...baseReview, status: 'UNKNOWN', message: '操作结果暂时无法确认，请刷新复核，不要重复提交。', attempted: true,
    })
  })
  await page.route('**/api/admin/after-sales/assistant/reviews/R1', route => json(route, {
    ...baseReview, status: 'SUCCEEDED', message: '售后审核及结果复核已完成。', attempted: true,
    result: { status: 'COMPLETED', refundStatus: 'SUCCESS', refundNo: 'RF1' },
  }))

  await page.goto('/admin/after-sales')
  await page.getByRole('button', { name: '智能审核', exact: true }).click()
  await page.getByRole('button', { name: '同意申请', exact: true }).click()
  await expect(page.getByRole('dialog', { name: '智能售后助手' }).locator('.review-message').filter({ hasText: '结果待确认' })).toBeVisible()
  await page.getByRole('button', { name: '刷新复核', exact: true }).click()

  await expect(page.getByText('已通过', { exact: true })).toBeVisible()
  expect(confirmCount).toBe(1)
})


test('审核结果缺少辅助映射时仍展示人工结果', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await setup(page)
  const incompleteReview: any = {
    ...baseReview,
    decision: 'MANUAL',
    summary: '申请已超过售后期限，需要人工处理。',
  }
  delete incompleteReview.rules
  delete incompleteReview.result
  await page.route('**/api/admin/after-sales/assistant/20/review', route => json(route, incompleteReview))

  await page.goto('/admin/after-sales')
  await page.getByRole('button', { name: '智能审核', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: '智能售后助手' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('转人工审核', { exact: true })).toBeVisible()
  await expect(dialog.getByText('暂无规则说明', { exact: true })).toBeVisible()
  expect(pageErrors).toEqual([])
})


test('管理员可以启用全部自动审核并理解其工作方式', async ({ page }) => {
  let submitted: any = null
  await setup(page)
  await page.route('**/api/admin/after-sales/assistant/settings', async route => {
    if (route.request().method() === 'PUT') {
      submitted = route.request().postDataJSON()
      return json(route, { ...settings, ...submitted, version: 1 })
    }
    return json(route, settings)
  })

  await page.goto('/admin/after-sales')
  await page.locator('.assistant-settings .el-select').click()
  await expect(page.getByRole('option', { name: '智能预审（自动分析）', exact: true })).toBeVisible()
  await page.getByRole('option', { name: '全部自动审核', exact: true }).click()
  await expect(page.getByText('后台持续分批处理待审核申请，低风险自动执行，其余转人工。', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '保存设置', exact: true }).click()

  await expect(page.getByText('智能售后设置已保存', { exact: true })).toBeVisible()
  expect(submitted.mode).toBe('ALL_AUTO')
})


test('管理员可以查看后台运行状态与模型用量', async ({ page }) => {
  await setup(page)
  await page.goto('/admin/after-sales')

  await expect(page.getByText('运行中', { exact: true })).toBeVisible()
  await expect(page.getByText('12', { exact: true })).toBeVisible()
  await expect(page.getByText('成功 5 · 转人工 2 · 异常/待确认 1', { exact: true })).toBeVisible()
  await expect(page.getByText('自动任务额度：8/100', { exact: true })).toBeVisible()
  await expect(page.getByText('模型调用 16 次（失败 1）；Token 输入 3200，输出 1100', { exact: true })).toBeVisible()
})


test('状态接口首次失败后自动重试并恢复', async ({ page }) => {
  await page.clock.install()
  await setup(page)
  let calls = 0
  await page.route('**/api/admin/after-sales/assistant/auto/status', route => {
    calls += 1
    if (calls === 1) return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
    return json(route, autoStatus)
  })

  await page.goto('/admin/after-sales')
  await expect(page.getByText('运行状态暂时无法获取，请稍后刷新。', { exact: true })).toBeVisible()
  await page.clock.fastForward(15000)

  await expect(page.getByText('自动任务额度：8/100', { exact: true })).toBeVisible()
  expect(calls).toBeGreaterThanOrEqual(2)
})

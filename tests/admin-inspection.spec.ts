import { expect, test, type Page, type Route } from '@playwright/test'

const adminUser = {
  id: '1', username: 'admin', nickname: '系统管理员', roles: ['ROLE_ADMIN'], permissions: ['*'],
}

function success(data: unknown) {
  return { code: 'SUCCESS', message: 'success', data }
}

function json(route: Route, data: unknown) {
  return route.fulfill({ contentType: 'application/json', body: JSON.stringify(success(data)) })
}

function emptyPage(pageSize: number) {
  return { records: [], total: 0, pageNum: 1, pageSize, pages: 0 }
}

async function setupAdmin(page: Page, latestReport: unknown) {
  await page.addInitScript(user => {
    localStorage.setItem('smart-product-active-role', 'admin')
    localStorage.setItem('smart-product-token', 'test-admin-token')
    localStorage.setItem('smart-product-user', JSON.stringify(user))
  }, adminUser)
  await page.route('**/api/auth/me', route => json(route, adminUser))
  await page.route('**/api/admin/inspections/latest', route => json(route, latestReport))
  await page.route('**/api/admin/inspections/actions/current', route => json(route, null))
  await page.route('**/api/admin/products?*', route => json(route, emptyPage(1)))
  await page.route('**/api/admin/brands?*', route => json(route, emptyPage(100)))
  await page.route('**/api/admin/categories/tree', route => json(route, []))
}

const partialReport = {
  status: 'PARTIAL',
  riskLevel: 'CRITICAL',
  generatedAt: '2027-01-01T15:00:00Z',
  requestedBy: '1',
  summary: '本次巡检发现 1 项需关注事项，优先处理库存风险。',
  sources: [
    {
      source: 'inventory',
      status: 'SUCCESS',
      error: null,
      findings: [{
        id: 'inventory:1000:20000',
        type: 'INVENTORY_RISK',
        severity: 'CRITICAL',
        title: 'SKU 20000 预计还可销售 1.5 天',
        evidence: {
          skuId: '20000', warehouseId: '1000', availableQty: 12,
          outflowQty: 56, dailyOutflow: 8, coverageDays: 1.5, recommendedQty: 68,
        },
        recommendation: '建议补货 68 件；确认前请再次核对近期消耗。',
      }],
    },
    { source: 'afterSale', status: 'FAILED', error: '该项数据暂时不可用', findings: [] },
    { source: 'search', status: 'SUCCESS', error: null, findings: [] },
  ],
}

test('管理员可以查看巡检依据并重新执行巡检', async ({ page }) => {
  let runCount = 0
  await setupAdmin(page, partialReport)
  await page.route('**/api/admin/inspections/run', async route => {
    runCount += 1
    await json(route, {
      ...partialReport,
      status: 'SUCCESS',
      sources: partialReport.sources.map(source => source.source === 'afterSale'
        ? { ...source, status: 'SUCCESS', error: null }
        : source),
    })
  })

  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: '运营巡检助手' })).toBeVisible()
  await expect(page.getByText('本次巡检发现 1 项需关注事项，优先处理库存风险。', { exact: true })).toBeVisible()
  await expect(page.getByText('部分完成', { exact: true })).toBeVisible()
  await expect(page.getByText('SKU 20000 预计还可销售 1.5 天', { exact: true })).toBeVisible()
  await expect(page.getByText('该项数据暂时不可用', { exact: true })).toBeVisible()

  await page.locator('details').first().click()
  await expect(page.locator('pre').first()).toContainText('"recommendedQty": 68')

  await page.getByRole('button', { name: '立即巡检', exact: true }).click()
  await expect(page.getByText('巡检完成', { exact: true })).toBeVisible()
  await expect(page.getByText('该项数据暂时不可用', { exact: true })).toHaveCount(0)
  expect(runCount).toBe(1)
})

test('没有异常时也能完成巡检并展示正常状态', async ({ page }) => {
  await setupAdmin(page, null)
  await page.route('**/api/admin/inspections/run', route => json(route, {
    status: 'SUCCESS',
    riskLevel: 'NONE',
    generatedAt: '2027-01-01T15:10:00Z',
    requestedBy: '1',
    sources: [
      { source: 'inventory', status: 'SUCCESS', error: null, findings: [] },
      { source: 'afterSale', status: 'SUCCESS', error: null, findings: [] },
      { source: 'search', status: 'SUCCESS', error: null, findings: [] },
    ],
  }))

  await page.goto('/admin')
  await expect(page.getByText('暂无巡检报告，点击“立即巡检”开始检查。', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '立即巡检', exact: true }).click()

  await expect(page.getByText('巡检完成', { exact: true })).toBeVisible()
  await expect(page.getByText('正常', { exact: true })).toBeVisible()
  await expect(page.getByText('暂未发现异常。', { exact: true })).toHaveCount(3)
})

const reindexPreview = {
  actionId: 'reindex-1',
  type: 'REINDEX',
  status: 'PENDING',
  message: '确认后将从 MySQL 全量重建商品索引，请确认是否继续。',
  preview: {
    backend: 'elasticsearch',
    mysqlOnShelfCount: 101,
    elasticsearchDocumentCount: 100,
    difference: 1,
    outboxPendingCount: 0,
  },
  createdAt: '2027-01-02T00:00:00Z',
  expiresAt: '2027-01-02T00:05:00Z',
}

async function setupReindex(page: Page, response = reindexPreview) {
  await setupAdmin(page, null)
  await page.route('**/api/admin/inspections/actions/reindex/prepare', route => json(route, response))
}

test('索引重建预览可以取消且不会执行', async ({ page }) => {
  let confirmCount = 0
  await setupReindex(page)
  await page.route('**/api/admin/inspections/actions/reindex-1/confirm', route => {
    confirmCount += 1
    return json(route, reindexPreview)
  })
  await page.route('**/api/admin/inspections/actions/reindex-1/cancel', route => json(route, {
    ...reindexPreview,
    status: 'CANCELLED',
    message: '操作已取消，未执行重建。',
  }))

  await page.goto('/admin')
  await page.getByRole('button', { name: '生成重建预览', exact: true }).click()
  await expect(page.getByText('MySQL 上架商品', { exact: true })).toBeVisible()
  await expect(page.locator('.consistency-grid')).toContainText('101')
  await page.getByRole('button', { name: '取消操作', exact: true }).click()

  await expect(page.getByText('操作已取消，未执行重建。', { exact: true })).toBeVisible()
  expect(confirmCount).toBe(0)
})

test('重复点击确认只发送一次重建请求并展示成功', async ({ page }) => {
  let confirmCount = 0
  await setupReindex(page)
  await page.route('**/api/admin/inspections/actions/reindex-1/confirm', async route => {
    confirmCount += 1
    await new Promise(resolve => setTimeout(resolve, 150))
    await json(route, {
      ...reindexPreview,
      status: 'SUCCEEDED',
      message: '索引重建与复核已完成。',
    })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: '生成重建预览', exact: true }).click()
  await page.getByRole('button', { name: '确认执行', exact: true }).evaluate((button: HTMLButtonElement) => {
    button.click()
    button.click()
  })

  await expect(page.getByText('索引重建与复核已完成。', { exact: true })).toBeVisible()
  expect(confirmCount).toBe(1)
})

test('索引重建结果未知时可以只读刷新结果', async ({ page }) => {
  let refreshCount = 0
  await setupReindex(page)
  await page.route('**/api/admin/inspections/actions/reindex-1/confirm', route => json(route, {
    ...reindexPreview,
    status: 'UNKNOWN',
    message: '重建结果暂时无法确认，请刷新结果或到商品页核对。',
  }))
  await page.route('**/api/admin/inspections/actions/reindex-1', route => {
    refreshCount += 1
    return json(route, {
      ...reindexPreview,
      status: 'SUCCEEDED',
      message: '索引重建与复核已完成。',
    })
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: '生成重建预览', exact: true }).click()
  await page.getByRole('button', { name: '确认执行', exact: true }).click()
  await expect(page.getByText('结果待确认', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '刷新结果', exact: true }).click()

  await expect(page.getByText('索引重建与复核已完成。', { exact: true })).toBeVisible()
  expect(refreshCount).toBe(1)
})

test('索引一致时只提示无需重建', async ({ page }) => {
  await setupReindex(page, {
    ...reindexPreview,
    actionId: '',
    status: 'NO_ACTION',
    message: 'MySQL 与 ES 当前一致，无需重建索引。',
    preview: { ...reindexPreview.preview, elasticsearchDocumentCount: 101, difference: 0 },
    createdAt: '',
    expiresAt: '',
  })

  await page.goto('/admin')
  await page.getByRole('button', { name: '生成重建预览', exact: true }).click()

  await expect(page.getByText('MySQL 与 ES 当前一致，无需重建索引。', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '确认执行', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '取消操作', exact: true })).toHaveCount(0)
})

test('刷新页面后恢复未知操作并自动复检', async ({ page }) => {
  let refreshCount = 0
  await setupAdmin(page, null)
  await page.route('**/api/admin/inspections/actions/current', route => json(route, {
    ...reindexPreview,
    status: 'UNKNOWN',
    message: '重建已调用，索引仍在同步，请稍后复检。',
    attempted: true,
  }))
  await page.route('**/api/admin/inspections/actions/reindex-1', route => {
    refreshCount += 1
    return json(route, {
      ...reindexPreview,
      status: 'SUCCEEDED',
      message: '索引当前一致，操作复检已完成。',
      attempted: true,
    })
  })

  await page.goto('/admin')

  await expect(page.getByText('索引当前一致，操作复检已完成。', { exact: true })).toBeVisible({ timeout: 10000 })
  expect(refreshCount).toBe(1)
})

test('可以查看持久化审计并关闭长期未知操作', async ({ page }) => {
  await setupAdmin(page, null)
  await page.route('**/api/admin/inspections/actions/current', route => json(route, {
    ...reindexPreview,
    status: 'UNKNOWN',
    message: '重建已调用，索引仍在同步，请稍后复检。',
    attempted: true,
  }))
  await page.route('**/api/admin/inspections/actions/reindex-1/audit', route => json(route, [{
    auditId: '10',
    actionId: 'reindex-1',
    adminId: '1',
    type: 'REINDEX',
    status: 'EXECUTING',
    message: '重建已调用，正在复核。',
    preview: reindexPreview.preview,
    result: { generatedEvents: 12030 },
    actionCreatedAt: reindexPreview.createdAt,
    expiresAt: reindexPreview.expiresAt,
    startedAt: reindexPreview.createdAt,
    attempted: true,
    recordedAt: '2027-01-02T00:01:00Z',
  }]))
  await page.route('**/api/admin/inspections/actions/reindex-1/cancel', route => json(route, {
    ...reindexPreview,
    status: 'CANCELLED',
    message: '已关闭结果未知的操作，未自动重放重建；可重新生成预览。',
    attempted: true,
  }))

  await page.goto('/admin')
  await page.locator('.audit-history summary').click()
  await expect(page.getByText('生成事件：12030；已发起执行：是', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '关闭操作', exact: true }).click()

  await expect(page.getByText('已关闭结果未知的操作，未自动重放重建；可重新生成预览。', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '生成重建预览', exact: true })).toBeVisible()
})

test('数量一致时也会展示抽样内容异常', async ({ page }) => {
  await setupAdmin(page, null)
  await page.route('**/api/admin/inspections/actions/current', route => json(route, {
    ...reindexPreview,
    preview: {
      ...reindexPreview.preview,
      elasticsearchDocumentCount: 101,
      difference: 0,
      sampleCheckedCount: 5,
      sampleMismatchCount: 1,
      sampleMismatches: [{
        productId: '10000',
        reason: 'CONTENT_OR_VERSION_MISMATCH',
        mysqlUpdatedAt: '2027-01-02T00:00:00Z',
        elasticsearchUpdatedAt: '2027-01-01T00:00:00Z',
      }],
    },
  }))

  await page.goto('/admin')

  await expect(page.getByText('抽样内容异常', { exact: true })).toBeVisible()
  await expect(page.locator('.consistency-grid')).toContainText('1 / 5')
  await page.locator('.mismatch-details summary').click()
  await expect(page.getByText('商品 10000：CONTENT_OR_VERSION_MISMATCH', { exact: true })).toBeVisible()
})

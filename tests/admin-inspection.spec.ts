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

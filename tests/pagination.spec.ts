import { expect, test, type Page, type Route } from '@playwright/test'

function success(data: unknown) {
  return { code: 'SUCCESS', message: 'success', data }
}

function json(route: Route, data: unknown) {
  return route.fulfill({ contentType: 'application/json', body: JSON.stringify(success(data)) })
}

function product(id: string, name: string) {
  return {
    id,
    spuNo: `SPU-${id}`,
    name,
    subTitle: '页码分页测试商品',
    mainImage: null,
    categoryId: '1',
    categoryName: '测试分类',
    categoryPath: ['1'],
    brandId: '1',
    brandName: '测试品牌',
    minPrice: 99,
    maxPrice: 99,
    updatedAt: '2026-12-27T10:00:00',
    skus: [],
  }
}

function order(id: string) {
  return {
    id,
    orderNo: `ORD-${id}`,
    status: 'PAID',
    totalQuantity: 1,
    totalAmount: 99,
    receiverName: '测试会员',
    receiverPhone: '13900000000',
    fullAddress: '浙江省杭州市西湖区测试地址',
    createdAt: '2026-12-27T10:00:00',
    paidAt: '2026-12-27T10:05:00',
    expiresAt: '2026-12-27T10:20:00',
    afterSaleStatus: 'NONE',
    refundedQuantity: 0,
    refundAmount: 0,
    version: 0,
    items: [],
  }
}

function pageData(records: unknown[], pageNum: number, pageSize: number) {
  return { records, total: 30, pageNum, pageSize, pages: Math.ceil(30 / pageSize) }
}

async function jumpTo(page: Page, pageNum: number) {
  await page.locator('.el-pagination__jump input').fill(String(pageNum))
  await page.locator('.el-pagination__jump input').press('Enter')
}

test('商城支持页码、指定页、每页条数和上一页', async ({ page }) => {
  let requestedSize = 0
  await page.route('**/api/open/categories/tree', route => json(route, []))
  await page.route('**/api/open/brands', route => json(route, []))
  await page.route('**/api/open/promotions/current', route => json(route, {
    startAt: '2026-12-27T10:00:00',
    endAt: new Date(Date.now() + 1800000).toISOString().slice(0, 19),
    products: [],
  }))
  await page.route('**/api/open/products/search?*', route => {
    const params = new URL(route.request().url()).searchParams
    const pageNum = Number(params.get('pageNum') || 1)
    requestedSize = Number(params.get('pageSize') || 8)
    const records = pageNum === 3
      ? [product('3', '第三页商品')]
      : pageNum === 2 ? [product('2', '第二页商品')] : [product('1', '第一页商品')]
    return json(route, pageData(records, pageNum, requestedSize))
  })

  await page.goto('/storefront')
  await expect(page.getByText('第一页商品', { exact: true })).toBeVisible()
  await page.locator('.el-pagination .el-pager li').filter({ hasText: /^2$/ }).click()
  await expect(page.getByText('第二页商品', { exact: true })).toBeVisible()
  await expect(page.getByText('第一页商品', { exact: true })).toHaveCount(0)

  await jumpTo(page, 3)
  await expect(page.getByText('第三页商品', { exact: true })).toBeVisible()
  await page.locator('.el-pagination .el-select').click()
  await page.getByRole('option', { name: '16条/页', exact: true }).click()
  await expect(page.getByText('第一页商品', { exact: true })).toBeVisible()
  expect(requestedSize).toBe(16)
  await expect(page.locator('.el-pagination .is-active')).toHaveText('1')
})

test('会员订单支持页码和指定页跳转', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('smart-product-active-role', 'member')
    localStorage.setItem('smart-product-member-token', 'test-member-token')
    localStorage.setItem('smart-product-member-user', JSON.stringify({
      id: '1001', username: 'member', nickname: '测试会员', roles: ['ROLE_MEMBER'], permissions: [],
    }))
  })
  await page.route('**/api/orders?*', route => {
    const params = new URL(route.request().url()).searchParams
    const pageNum = Number(params.get('pageNum') || 1)
    const pageSize = Number(params.get('pageSize') || 10)
    return json(route, pageData([order(String(pageNum))], pageNum, pageSize))
  })

  await page.goto('/orders')
  await expect(page.getByText('ORD-1', { exact: true })).toBeVisible()
  await page.locator('.el-pagination .el-pager li').filter({ hasText: /^2$/ }).click()
  await expect(page.getByText('ORD-2', { exact: true })).toBeVisible()
  await jumpTo(page, 3)
  await expect(page.getByText('ORD-3', { exact: true })).toBeVisible()
  await page.locator('.el-pagination .btn-prev').click()
  await expect(page.getByText('ORD-2', { exact: true })).toBeVisible()
})

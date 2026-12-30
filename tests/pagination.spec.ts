import { expect, test, type Route } from '@playwright/test'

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
    subTitle: '游标分页测试商品',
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

test('商城游标可以前后翻页且不会重复展示商品', async ({ page }) => {
  await page.route('**/api/open/categories/tree', route => json(route, []))
  await page.route('**/api/open/brands', route => json(route, []))
  await page.route('**/api/open/promotions/current', route => json(route, {
    startAt: '2026-12-27T10:00:00',
    endAt: new Date(Date.now() + 1800000).toISOString().slice(0, 19),
    products: [],
  }))
  await page.route('**/api/open/products/search/cursor?*', route => {
    const cursor = new URL(route.request().url()).searchParams.get('cursor')
    return json(route, cursor === 'next-page'
      ? { records: [product('2', '第二页商品')], nextCursor: null, hasMore: false }
      : { records: [product('1', '第一页商品')], nextCursor: 'next-page', hasMore: true })
  })

  await page.goto('/storefront')
  await expect(page.getByText('第一页商品', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '下一页', exact: true }).click()
  await expect(page.getByText('第二页商品', { exact: true })).toBeVisible()
  await expect(page.getByText('第一页商品', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '下一页', exact: true })).toBeDisabled()

  await page.getByRole('button', { name: '上一页', exact: true }).click()
  await expect(page.getByText('第一页商品', { exact: true })).toBeVisible()
  await expect(page.getByText('第 1 页', { exact: true })).toBeVisible()
})

test('会员订单使用游标前后翻页', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('smart-product-active-role', 'member')
    localStorage.setItem('smart-product-member-token', 'test-member-token')
    localStorage.setItem('smart-product-member-user', JSON.stringify({
      id: '1001', username: 'member', nickname: '测试会员', roles: ['ROLE_MEMBER'], permissions: [],
    }))
  })
  await page.route('**/api/orders/cursor?*', route => {
    const cursor = new URL(route.request().url()).searchParams.get('cursor')
    return json(route, cursor === 'next-orders'
      ? { records: [order('2')], nextCursor: null, hasMore: false }
      : { records: [order('1')], nextCursor: 'next-orders', hasMore: true })
  })

  await page.goto('/orders')
  await expect(page.getByText('ORD-1', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '下一页', exact: true }).click()
  await expect(page.getByText('ORD-2', { exact: true })).toBeVisible()
  await expect(page.getByText('第 2 页', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '上一页', exact: true }).click()
  await expect(page.getByText('ORD-1', { exact: true })).toBeVisible()
})

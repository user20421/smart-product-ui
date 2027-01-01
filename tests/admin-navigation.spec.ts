import { expect, test, type Route } from '@playwright/test'

function success(data: unknown) {
  return { code: 'SUCCESS', message: 'success', data }
}

function json(route: Route, data: unknown) {
  return route.fulfill({ contentType: 'application/json', body: JSON.stringify(success(data)) })
}

function emptyPage(pageSize: number) {
  return { records: [], total: 0, pageNum: 1, pageSize, pages: 0 }
}

test('库存流水兼容售后回补且后台各模块可正常切换', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    localStorage.setItem('smart-product-active-role', 'admin')
    localStorage.setItem('smart-product-token', 'test-admin-token')
    localStorage.setItem('smart-product-user', JSON.stringify({
      id: '1', username: 'admin', nickname: '系统管理员', roles: ['ROLE_ADMIN'], permissions: ['*'],
    }))
  })

  await page.route('**/api/auth/me', route => json(route, {
    id: '1', username: 'admin', nickname: '系统管理员', roles: ['ROLE_ADMIN'], permissions: ['*'],
  }))
  await page.route('**/api/admin/inspections/latest', route => json(route, null))
  await page.route('**/api/admin/inspections/actions/current', route => json(route, null))
  await page.route('**/api/admin/warehouses', route => json(route, [
    { id: '1', code: 'WH1', name: '主仓', status: 'ENABLED' },
  ]))
  await page.route('**/api/admin/inventory/stocks?*', route => json(route, emptyPage(10)))
  await page.route('**/api/admin/inventory/flows?*', route => json(route, {
    records: [
      {
        id: 'flow-restock',
        flowNo: 'FLOW-RESTOCK',
        requestNo: 'AS-1:T:sku-1',
        warehouseId: '1',
        skuId: 'sku-1',
        bizType: 'ORDER',
        operationType: 'RESTOCK',
        changeQty: 1,
        beforeQty: 98,
        afterQty: 99,
        operatorId: '1',
        remark: 'ORD-TEST',
        createdAt: '2026-12-27T10:00:00',
      },
      {
        id: 'flow-future',
        flowNo: 'FLOW-FUTURE',
        requestNo: 'FUTURE-1',
        warehouseId: '1',
        skuId: 'sku-1',
        bizType: 'ORDER',
        operationType: 'FUTURE_OPERATION',
        changeQty: 1,
        beforeQty: 99,
        afterQty: 100,
        operatorId: '1',
        remark: 'ORD-FUTURE',
        createdAt: '2026-12-27T10:01:00',
      },
    ],
    total: 2,
    pageNum: 1,
    pageSize: 10,
    pages: 1,
  }))
  await page.route('**/api/admin/products?*', route => json(route, emptyPage(1)))
  await page.route('**/api/admin/brands?*', route => json(route, emptyPage(100)))
  await page.route('**/api/admin/categories/tree', route => json(route, []))
  await page.route('**/api/admin/orders?*', route => json(route, emptyPage(10)))
  await page.route('**/api/admin/after-sales?*', route => json(route, emptyPage(10)))

  await page.goto('/admin/inventory')
  await expect(page.locator('.admin-header h1')).toHaveText('库存管理')
  await expect(page.getByText('售后回补', { exact: true })).toBeVisible()
  await expect(page.getByText('FUTURE_OPERATION', { exact: true })).toBeVisible()

  const pages = [
    { name: '商品管理', path: '/admin/products', title: '商品管理' },
    { name: '分类管理', path: '/admin/categories', title: '分类管理' },
    { name: '品牌管理', path: '/admin/brands', title: '品牌管理' },
    { name: '订单管理', path: '/admin/orders', title: '订单管理' },
    { name: '售后审核', path: '/admin/after-sales', title: '售后审核' },
    { name: '工作台', path: '/admin', title: '工作台' },
    { name: '库存管理', path: '/admin/inventory', title: '库存管理' },
  ]
  for (const item of pages) {
    await page.getByRole('menuitem', { name: item.name, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(item.path + '$'))
    await expect(page.locator('.admin-header h1')).toHaveText(item.title)
  }
  expect(errors).toEqual([])
})

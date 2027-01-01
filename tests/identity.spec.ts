import { expect, test, type Page, type Route } from '@playwright/test'

const memberProfile = {
  id: '1001',
  username: 'member',
  phone: '13900000000',
  nickname: '测试会员',
  status: 'ENABLED',
  version: 0,
}

const adminProfile = {
  id: '1',
  username: 'admin',
  nickname: '系统管理员',
  roles: ['ROLE_ADMIN'],
  permissions: ['*'],
}

const product = {
  id: '1',
  spuNo: 'SPU-1',
  name: '测试商品',
  subTitle: '用于身份权限验证',
  mainImage: null,
  categoryId: '1',
  categoryName: '测试分类',
  categoryPath: [1],
  brandId: '1',
  brandName: '测试品牌',
  minPrice: 99,
  maxPrice: 99,
  updatedAt: '2026-12-27T10:00:00',
  skus: [{
    id: 'sku-1',
    skuNo: 'SKU-1',
    skuName: '测试商品 默认规格',
    price: 99,
    marketPrice: 129,
    barcode: '',
    imageUrl: null,
    status: 'ENABLED',
    specs: [],
  }],
}

function success(data: unknown) {
  return { code: 'SUCCESS', message: 'success', data }
}

function json(route: Route, data: unknown) {
  return route.fulfill({ contentType: 'application/json', body: JSON.stringify(success(data)) })
}

async function mockStorefront(page: Page) {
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
  await page.route('**/api/open/products/1', route => json(route, product))
}

async function mockAdminDashboard(page: Page) {
  await page.route('**/api/auth/me', route => json(route, adminProfile))
  await page.route('**/api/admin/inspections/latest', route => json(route, null))
  await page.route('**/api/admin/inspections/actions/current', route => json(route, null))
  await page.route('**/api/admin/products?*', route => json(route, {
    records: [], total: 0, pageNum: 1, pageSize: 1, pages: 0,
  }))
  await page.route('**/api/admin/brands?*', route => json(route, {
    records: [], total: 0, pageNum: 1, pageSize: 100, pages: 0,
  }))
  await page.route('**/api/admin/categories/tree', route => json(route, []))
}

async function mockLoginApi(page: Page) {
  await page.route('**/api/auth/login', route => json(route, {
    tokenType: 'Bearer', accessToken: 'test-admin-token', expiresIn: 7200, user: adminProfile,
  }))
  await page.route('**/api/member/auth/login', route => json(route, {
    tokenType: 'Bearer', accessToken: 'test-member-token', expiresIn: 7200, user: memberProfile,
  }))
  await page.route('**/api/auth/logout', route => json(route, null))
  await page.route('**/api/member/auth/logout', route => json(route, null))
}

async function openProduct(page: Page) {
  await mockStorefront(page)
  await page.goto('/storefront')
  await page.locator('.storefront-product-card').first().click()
  await expect(page.getByRole('dialog', { name: '商品详情', exact: true })).toBeVisible()
}

test('游客只能浏览商品且不能加购', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: '游客浏览', exact: true }).click()

  await expect(page.getByRole('button', { name: '登录 / 注册', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '购物车', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '后台管理', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '退出登录', exact: true })).toHaveCount(0)

  await openProduct(page)
  await expect(page.getByRole('button', { name: '加入购物车', exact: true }).first()).toBeDisabled()
})

test('会员只能使用会员功能且可以加购', async ({ page }) => {
  await page.addInitScript(profile => {
    localStorage.setItem('smart-product-active-role', 'member')
    localStorage.setItem('smart-product-member-token', 'test-member-token')
    localStorage.setItem('smart-product-member-user', JSON.stringify(profile))
  }, memberProfile)
  await mockStorefront(page)
  await page.goto('/storefront')

  await expect(page.getByRole('button', { name: '购物车', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '我的订单', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '会员中心', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '退出登录', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '后台管理', exact: true })).toHaveCount(0)

  await openProduct(page)
  await expect(page.getByRole('button', { name: '加入购物车', exact: true }).first()).toBeEnabled()
})

test('管理员只有后台入口和退出且刷新后身份不变', async ({ page }) => {
  await page.addInitScript(({ member, admin }) => {
    localStorage.setItem('smart-product-active-role', 'admin')
    localStorage.setItem('smart-product-token', 'test-admin-token')
    localStorage.setItem('smart-product-user', JSON.stringify(admin))
    localStorage.setItem('smart-product-member-token', 'test-member-token')
    localStorage.setItem('smart-product-member-user', JSON.stringify(member))
  }, { member: memberProfile, admin: adminProfile })
  await mockStorefront(page)
  await mockAdminDashboard(page)
  await page.goto('/storefront')

  await expect(page.getByRole('button', { name: '后台管理', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '退出登录', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '购物车', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '我的订单', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '会员中心', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '登录 / 注册', exact: true })).toHaveCount(0)

  await openProduct(page)
  await expect(page.getByRole('button', { name: '加入购物车', exact: true }).first()).toBeDisabled()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: '后台管理', exact: true }).click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('heading', { name: '工作台', exact: true, level: 1 })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: '工作台', exact: true, level: 1 })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('smart-product-active-role'))).toBe('admin')
})

test('统一登录退出后可以切换会员与管理员身份', async ({ page }) => {
  await mockLoginApi(page)
  await mockAdminDashboard(page)
  await mockStorefront(page)

  await page.goto('/login')
  await expect(page.getByRole('heading', { name: '会员登录', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '管理员登录', exact: true }).click()
  await expect(page.getByRole('heading', { name: '管理员登录', exact: true })).toBeVisible()
  await page.getByPlaceholder('管理员用户名').fill('admin')
  await page.getByPlaceholder('密码').fill('Admin@123456')
  await page.getByRole('button', { name: '登录', exact: true }).click()

  await expect(page).toHaveURL(/\/admin$/)
  expect(await page.evaluate(() => localStorage.getItem('smart-product-active-role'))).toBe('admin')

  await page.goto('/storefront')
  await expect(page.getByRole('button', { name: '后台管理', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '退出登录', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(await page.evaluate(() => localStorage.getItem('smart-product-active-role'))).toBe('guest')

  await page.getByPlaceholder('用户名或手机号').fill('member')
  await page.getByPlaceholder('密码').fill('Member@123456')
  await page.getByRole('button', { name: '登录', exact: true }).click()

  await expect(page).toHaveURL(/\/storefront$/)
  expect(await page.evaluate(() => localStorage.getItem('smart-product-active-role'))).toBe('member')
  await expect(page.getByRole('button', { name: '购物车', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '后台管理', exact: true })).toHaveCount(0)
})

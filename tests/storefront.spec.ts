import { expect, test } from '@playwright/test'

test('商城可以搜索并打开已上架商品详情', async ({ page }) => {
  await page.goto('/storefront')
  await page.getByPlaceholder('搜索商品名称或编号').fill('华为 Mate 80')
  await page.getByRole('button', { name: '搜索商品', exact: true }).click()

  const product = page.locator('.storefront-product-card').filter({ hasText: '华为 Mate 80' })
  await expect(product).toBeVisible()
  await product.click()
  await expect(page.getByRole('dialog', { name: '商品详情' })).toBeVisible()
  await expect(page.getByRole('button', { name: '加入购物车', exact: true }).first()).toBeVisible()
})

test('未登录访问购物车会进入会员登录页', async ({ page }) => {
  await page.goto('/cart')

  await expect(page).toHaveURL(/\/login\?role=member&redirect=(?:%2F|\/)cart/)
  await expect(page.getByRole('heading', { name: '会员登录', exact: true })).toBeVisible()
})

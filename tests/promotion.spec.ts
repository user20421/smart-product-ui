import { expect, test, type Route } from '@playwright/test'

function success(data: unknown) {
  return { code: 'SUCCESS', message: 'success', data }
}

function json(route: Route, data: unknown) {
  return route.fulfill({ contentType: 'application/json', body: JSON.stringify(success(data)) })
}

function promotionProduct(id: string, name: string) {
  return {
    id,
    spuNo: `SPU-${id}`,
    name,
    subTitle: '活动测试商品',
    mainImage: null,
    categoryName: '测试分类',
    brandName: '测试品牌',
    minOriginalPrice: 99,
    maxOriginalPrice: 99,
    minPromotionPrice: 69.3,
    maxPromotionPrice: 69.3,
    skus: [{
      id: `sku-${id}`,
      skuNo: `SKU-${id}`,
      skuName: `${name} 默认规格`,
      originalPrice: 99,
      promotionPrice: 69.3,
      imageUrl: null,
      specs: [],
    }],
  }
}

function storefrontProduct() {
  return {
    id: '1',
    spuNo: 'SPU-1',
    name: '活动商品一',
    subTitle: '活动测试商品',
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
      skuName: '活动商品一 默认规格',
      price: 99,
      marketPrice: 129,
      barcode: '',
      imageUrl: null,
      status: 'ENABLED',
      specs: [],
    }],
  }
}

test('商城展示统一抢购商品和详情活动价', async ({ page }) => {
  const promotion = {
    startAt: '2026-12-27T10:00:00',
    endAt: new Date(Date.now() + 1800000).toISOString().slice(0, 19),
    products: [
      promotionProduct('1', '活动商品一'),
      promotionProduct('2', '活动商品二'),
      promotionProduct('3', '活动商品三'),
    ],
  }
  await page.route('**/api/open/promotions/current', route => json(route, promotion))
  await page.route('**/api/open/categories/tree', route => json(route, []))
  await page.route('**/api/open/brands', route => json(route, []))
  await page.route('**/api/open/products/search?*', route => json(route, {
    records: [storefrontProduct()], total: 1, pageNum: 1, pageSize: 8, pages: 1,
  }))
  await page.route('**/api/open/products/1', route => json(route, storefrontProduct()))

  await page.goto('/storefront')

  await expect(page.getByRole('heading', { name: '限时抢购', exact: true })).toBeVisible()
  await expect(page.locator('.promotion-section .storefront-product-card')).toHaveCount(3)
  await expect(page.getByText(/距结束 \d{2}:\d{2}:\d{2}/)).toBeVisible()
  await expect(page.locator('.promotion-price').getByText('¥69.30', { exact: true }).first()).toBeVisible()

  await page.locator('.promotion-section .storefront-product-card').first().click()
  await expect(page.getByRole('dialog', { name: '商品详情', exact: true })).toBeVisible()
  await expect(page.locator('.original-price').getByText('¥99.00', { exact: true }).first()).toBeVisible()
  await expect(page.locator('.promotion-price').getByText('¥69.30', { exact: true }).first()).toBeVisible()
})

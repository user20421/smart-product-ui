import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../apps/admin/stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/storefront',
    },
    {
      path: '/storefront',
      component: () => import('../../src/apps/storefront/pages/StorefrontHomePage.vue'),
      meta: { title: '商城首页' },
    },
    {
      path: '/merchant',
      component: () => import('../../src/apps/merchant/pages/MerchantHomePage.vue'),
      meta: { title: '商家工作台' },
    },
    {
      path: '/admin/login',
      name: 'admin-login',
      component: () => import('../apps/admin/pages/AdminLoginPage.vue'),
      meta: { title: '管理员登录' },
    },
    {
      path: '/admin',
      component: () => import('../apps/admin/layouts/AdminLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'admin-dashboard',
          component: () => import('../apps/admin/pages/DashboardPage.vue'),
          meta: { title: '工作台', requiresAuth: true },
        },
        {
          path: 'products',
          name: 'admin-products',
          component: () => import('../apps/admin/pages/ProductsPage.vue'),
          meta: { title: '商品管理', requiresAuth: true },
        },
        {
          path: 'categories',
          name: 'admin-categories',
          component: () => import('../apps/admin/pages/CategoriesPage.vue'),
          meta: { title: '分类管理', requiresAuth: true },
        },
        {
          path: 'brands',
          name: 'admin-brands',
          component: () => import('../apps/admin/pages/BrandsPage.vue'),
          meta: { title: '品牌管理', requiresAuth: true },
        },
        {
          path: 'inventory',
          name: 'admin-inventory',
          component: () => import('../apps/admin/pages/InventoryPage.vue'),
          meta: { title: '库存管理', requiresAuth: true },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/storefront',
    },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return {
      name: 'admin-login',
      query: { redirect: to.fullPath },
    }
  }
  if (to.name === 'admin-login' && auth.isLoggedIn) {
    return { name: 'admin-dashboard' }
  }
  return true
})

export default router

import { createRouter, createWebHistory } from 'vue-router'
import { useIdentityStore } from '../shared/stores/identity'
import { hasSession, initializeSession } from '../shared/stores/session'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/storefront',
    },
    {
      path: '/storefront',
      name: 'storefront',
      component: () => import('../../src/apps/storefront/pages/StorefrontHomePage.vue'),
      meta: { title: '商城首页' },
    },
    {
      path: '/merchant',
      component: () => import('../../src/apps/merchant/pages/MerchantHomePage.vue'),
      meta: { title: '商家工作台' },
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('../apps/auth/pages/LoginPage.vue'),
      meta: { title: '统一登录' },
    },
    {
      path: '/admin/login',
      redirect: to => ({ path: '/login', query: { ...to.query, role: 'admin' } }),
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
        {
          path: 'orders',
          name: 'admin-orders',
          component: () => import('../apps/admin/pages/OrdersPage.vue'),
          meta: { title: '订单管理', requiresAuth: true },
        },
        {
          path: 'after-sales',
          name: 'admin-after-sales',
          component: () => import('../apps/admin/pages/AfterSalesPage.vue'),
          meta: { title: '售后审核', requiresAuth: true },
        },
      ],
    },
    {
      path: '/member/login',
      redirect: to => ({ path: '/login', query: { ...to.query, role: 'member' } }),
    },
    {
      path: '/member/register',
      name: 'member-register',
      component: () => import('../apps/member/pages/MemberRegisterPage.vue'),
      meta: { title: '会员注册' },
    },
    {
      path: '/member/center',
      name: 'member-center',
      component: () => import('../apps/member/pages/MemberCenterPage.vue'),
      meta: { title: '会员中心', requiresMember: true },
    },
    {
      path: '/cart',
      name: 'cart',
      component: () => import('../apps/member/pages/CartPage.vue'),
      meta: { title: '我的购物车', requiresMember: true },
    },
    {
      path: '/checkout',
      name: 'checkout',
      component: () => import('../apps/member/pages/CheckoutPage.vue'),
      meta: { title: '确认订单', requiresMember: true },
    },
    {
      path: '/orders',
      name: 'orders',
      component: () => import('../apps/member/pages/OrdersPage.vue'),
      meta: { title: '我的订单', requiresMember: true },
    },
    {
      path: '/orders/:id',
      name: 'order-detail',
      component: () => import('../apps/member/pages/OrderDetailPage.vue'),
      meta: { title: '订单详情', requiresMember: true },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/storefront',
    },
  ],
})

router.beforeEach((to) => {
  initializeSession(to)
  const identity = useIdentityStore()

  if (to.name === 'login' && identity.role !== 'guest' && hasSession(identity.role)) {
    return identity.role === 'admin' ? { name: 'admin-dashboard' } : { name: 'storefront' }
  }
  if (to.meta.requiresAuth && !(identity.role === 'admin' && hasSession('admin'))) {
    return {
      name: 'login',
      query: { role: 'admin', redirect: to.fullPath },
    }
  }
  if (to.meta.requiresMember && !(identity.role === 'member' && hasSession('member'))) {
    return {
      name: 'login',
      query: { role: 'member', redirect: to.fullPath },
    }
  }
  if (to.name === 'member-register' && identity.role === 'member' && hasSession('member')) {
    return { name: 'storefront' }
  }
  return true
})

export default router

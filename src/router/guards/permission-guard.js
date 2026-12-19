import api from '@/api'
import { useAuthStore, usePermissionStore, useUserStore } from '@/store'
import { getPermissions, getUserInfo } from '@/store/helper'

const WHITE_LIST = ['/login', '/404']
// 开发模式跳过登录：没有 token 时自动注入本地 token（配合 src/utils/http/index.js 的本地 Mock 使用）
// 想恢复登录校验，把这行改成 false 即可
const SKIP_LOGIN = import.meta.env.DEV
export function createPermissionGuard(router) {
  router.beforeEach(async (to) => {
    const authStore = useAuthStore()
    if (SKIP_LOGIN && !authStore.accessToken)
      authStore.setToken({ accessToken: 'dev-mock-token' })
    const token = authStore.accessToken

    /** 没有token */
    if (!token) {
      if (WHITE_LIST.includes(to.path))
        return true
      return { path: 'login', query: { ...to.query, redirect: to.path } }
    }

    // 有token的情况
    if (to.path === '/login')
      return { path: '/' }
    if (WHITE_LIST.includes(to.path))
      return true

    const userStore = useUserStore()
    const permissionStore = usePermissionStore()
    if (!userStore.userInfo) {
      const [user, permissions] = await Promise.all([getUserInfo(), getPermissions()])
      userStore.setUser(user)
      permissionStore.setPermissions(permissions)
      const routeComponents = import.meta.glob('@/views/**/*.vue')
      permissionStore.accessRoutes.forEach((route) => {
        // 兼容 glob key 为 /src/views/... 或 @/views/... 两种写法，避免菜单点进去空白
        if (typeof route.component === 'string') {
          const path = route.component
          const key = Object.keys(routeComponents).find(k => k === path || k.endsWith(path.replace(/^\/src\/views\//, '')))
          route.component = key ? routeComponents[key] : undefined
        }
        !router.hasRoute(route.name) && router.addRoute(route)
      })
      return { ...to, replace: true }
    }

    const routes = router.getRoutes()
    if (routes.find(route => route.name === to.name))
      return true

    // 判断是无权限还是404
    const { data: hasMenu } = await api.validateMenuPath(to.path)
    return hasMenu
      ? { name: '403', query: { path: to.fullPath }, state: { from: 'permission-guard' } }
      : { name: '404', query: { path: to.fullPath } }
  })
}

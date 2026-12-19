import axios from 'axios'
import { setupInterceptors } from './interceptors'

/**
 * 开发模式本地 Mock（跳过登录 / 无需后端）
 * 后端 isme-nest-serve 未启动、.env 里的 ngrok 地址已失效时，
 * 登录、用户信息、菜单等接口直接在前端返回假数据，避免 404 报错。
 * 需要恢复连接真实后端时：把下面的 USE_MOCK 改成 false 即可。
 */
const USE_MOCK = import.meta.env.DEV && true

// 本地菜单：替代后端 /role/permissions/tree 的返回数据
const MOCK_MENUS = [
  {
    code: 'Cesium',
    name: '三维地图',
    type: 'MENU',
    icon: 'i-fe:map',
    order: 1,
    enable: true,
    show: true,
    path: '/demo/Cesium',
    component: '/src/views/demo/Cesium/index.vue',
  },
  {
    code: 'CameraIdentify',
    name: '摄像头识别',
    type: 'MENU',
    icon: 'i-fe:camera',
    order: 2,
    enable: true,
    show: true,
    path: '/demo/camera-identify',
    component: '/src/views/demo/camera_identify/index.vue',
  },
  {
    code: 'Upload',
    name: '文件上传',
    type: 'MENU',
    icon: 'i-fe:upload',
    order: 3,
    enable: true,
    show: true,
    path: '/demo/upload',
    component: '/src/views/demo/upload/index.vue',
  },
  {
    code: 'Profile',
    name: '个人中心',
    type: 'MENU',
    icon: 'i-fe:user',
    order: 4,
    enable: true,
    show: true,
    path: '/profile',
    component: '/src/views/profile/index.vue',
  },
]

// 本地用户：替代后端 /user/detail 的返回数据
const MOCK_USER = {
  id: 1,
  username: 'admin',
  profile: {
    nickName: '管理员',
    avatar: '',
    gender: 1,
    address: '',
    email: 'admin@local.dev',
  },
  roles: [{ code: 'admin', name: '管理员' }],
  currentRole: { code: 'admin', name: '管理员' },
}

function getMockData(url, config) {
  if (url.startsWith('/auth/login'))
    return { accessToken: 'dev-mock-token' }
  if (url.startsWith('/user/detail'))
    return MOCK_USER
  if (url.startsWith('/role/permissions/tree'))
    return MOCK_MENUS
  if (url.startsWith('/permission/menu/validate'))
    return true
  if (url.startsWith('/auth/logout') || url.startsWith('/auth/refresh/token'))
    return {}
  // 其余业务接口（摄像头等）返回空数据，避免满屏 404 提示
  return config.method === 'get' ? [] : {}
}

function mockAdapter(config) {
  const url = (config.url || '').replace(/^\/api/, '')
  return Promise.resolve({
    data: { code: 200, message: 'ok', data: getMockData(url, config) },
    status: 200,
    statusText: 'OK',
    headers: { 'content-type': 'application/json' },
    config,
  })
}

export function createAxios(options = {}) {
  const defaultOptions = {
    baseURL: import.meta.env.VITE_AXIOS_BASE_URL,
    timeout: 30000,
    withCredentials: true, // 是否携带 cookie
    headers: {
      'ngrok-skip-browser-warning': 'true', // 跳过 ngrok 浏览器警告
      'Content-Type': 'application/json', // 请求内容类型
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36 Edg/137.0.0.0',
    },
  }
  const service = axios.create({
    ...defaultOptions,
    ...options,
  })
  // 用自定义 adapter 接管请求，不发出任何真实网络请求
  if (USE_MOCK)
    service.defaults.adapter = mockAdapter
  setupInterceptors(service)
  return service
}

export const request = createAxios()

export const mockRequest = createAxios({
  baseURL: '/mock-api',
})

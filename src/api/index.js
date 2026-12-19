import { request } from '@/utils'

export default {
  // 获取用户信息
  getUser: () => request.get('/user/detail'),
  // 刷新token
  refreshToken: () => request.get('/auth/refresh/token'),
  // 登出
  logout: () => request.post('/auth/logout', {}, { needTip: false }),
  // 切换当前角色
  switchCurrentRole: role => request.post(`/auth/current-role/switch/${role}`),
  // 获取角色权限
  getRolePermissions: () => request.get('/role/permissions/tree'),
  // 验证菜单路径
  validateMenuPath: path => request.get(`/permission/menu/validate?path=${path}`),
  // 发送摄像头参数
  sendCameraParams: params => request.post('/camera/params/send', params, { needTip: false }),
  // 获取摄像头参数
  getCameraParams: () => request.get('/camera/params'),
  // 摄像头管理API
  // 获取摄像头列表
  getCameraList: (params = {}) => request.get('/camera', { params }),
  // 创建摄像头
  createCamera: (data) => request.post('/camera', data),
  // 获取单个摄像头
  getCameraById: (id) => request.get(`/camera/${id}`),
  // 更新摄像头
  updateCamera: (id, data) => request.put(`/camera/${id}`, data),
  // 删除摄像头
  deleteCamera: (id) => request.delete(`/camera/${id}`),
  // 批量更新摄像头
  batchUpdateCameras: (data) => request.post('/camera/batch', data),
  // 切换摄像头启用状态
  toggleCameraEnable: (id) => request.put(`/camera/${id}/toggle-enable`),
  // 获取摄像头统计信息
  getCameraStatistics: () => request.get('/camera/statistics/overview'),
}

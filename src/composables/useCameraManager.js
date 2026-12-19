import { ref, reactive } from 'vue'
import { message } from 'naive-ui'
import api from '@/api'

/**
 * 摄像头管理组合式函数
 */
export function useCameraManager() {
  const cameras = ref([])
  const loading = ref(false)
  const pagination = reactive({
    pageNo: 1,
    pageSize: 500,
    total: 0,
  })

  /**
   * 获取摄像头列表
   */
  async function getCameraList(params = {}) {
    try {
      loading.value = true
      const queryParams = {
        pageNo: pagination.pageNo,
        pageSize: pagination.pageSize,
        ...params,
      }
      
      const result = await api.getCameraList(queryParams)
      if (result.code === 0) {
        cameras.value = result.data.list || result.data || []
        pagination.total = result.data.total || 0
        pagination.pageNo = result.data.pageNo || 1
        pagination.pageSize = result.data.pageSize || 100
      } else {
        message.error(result.message || '获取摄像头列表失败')
      }
    } catch (error) {
      console.error('获取摄像头列表失败:', error)
      message.error(error.response?.data?.message || '获取摄像头列表失败')
    } finally {
      loading.value = false
    }
  }

  /**
   * 创建摄像头
   */
  async function createCamera(cameraData) {
    try {
      loading.value = true
      const result = await api.createCamera(cameraData)
      if (result.code === 0) {
        message.success('摄像头创建成功')
        // 刷新列表
        await getCameraList()
        return result.data
      } else {
        message.error(result.message || '创建摄像头失败')
        return null
      }
    } catch (error) {
      console.error('创建摄像头失败:', error)
      message.error(error.response?.data?.message || '创建摄像头失败')
      return null
    } finally {
      loading.value = false
    }
  }

  /**
   * 更新摄像头
   */
  async function updateCamera(id, cameraData) {
    try {
      loading.value = true
      const result = await api.updateCamera(id, cameraData)
      if (result.code === 0) {
        message.success('摄像头更新成功')
        
        // 更新本地数据
        const index = cameras.value.findIndex(camera => camera.id === id)
        if (index !== -1) {
          cameras.value[index] = { ...cameras.value[index], ...result.data }
        }
        
        return result.data
      } else {
        message.error(result.message || '更新摄像头失败')
        return null
      }
    } catch (error) {
      console.error('更新摄像头失败:', error)
      message.error(error.response?.data?.message || '更新摄像头失败')
      return null
    } finally {
      loading.value = false
    }
  }

  /**
   * 删除摄像头
   */
  async function deleteCamera(id) {
    try {
      loading.value = true
      const result = await api.deleteCamera(id)
      if (result.code === 0) {
        message.success('摄像头删除成功')
        
        // 从本地数据中移除
        const index = cameras.value.findIndex(camera => camera.id === id)
        if (index !== -1) {
          cameras.value.splice(index, 1)
        }
        
        return true
      } else {
        message.error(result.message || '删除摄像头失败')
        return false
      }
    } catch (error) {
      console.error('删除摄像头失败:', error)
      message.error(error.response?.data?.message || '删除摄像头失败')
      return false
    } finally {
      loading.value = false
    }
  }

  /**
   * 切换摄像头启用状态
   */
  async function toggleCameraEnable(id) {
    try {
      const result = await api.toggleCameraEnable(id)
      if (result.code === 0) {
        message.success('摄像头状态切换成功')
        
        // 更新本地数据
        const index = cameras.value.findIndex(camera => camera.id === id)
        if (index !== -1) {
          cameras.value[index].enable = !cameras.value[index].enable
        }
        
        return result.data
      } else {
        message.error(result.message || '切换摄像头状态失败')
        return null
      }
    } catch (error) {
      console.error('切换摄像头状态失败:', error)
      message.error(error.response?.data?.message || '切换摄像头状态失败')
      return null
    }
  }

  /**
   * 批量更新摄像头
   */
  async function batchUpdateCameras(camerasData) {
    try {
      loading.value = true
      const result = await api.batchUpdateCameras({ cameras: camerasData })
      if (result.code === 0) {
        message.success('批量更新成功')
        // 刷新列表
        await getCameraList()
        return result.data
      } else {
        message.error(result.message || '批量更新失败')
        return null
      }
    } catch (error) {
      console.error('批量更新失败:', error)
      message.error(error.response?.data?.message || '批量更新失败')
      return null
    } finally {
      loading.value = false
    }
  }

  /**
   * 获取摄像头统计信息
   */
  async function getCameraStatistics() {
    try {
      const result = await api.getCameraStatistics()
      if (result.code === 0) {
        return result.data
      } else {
        message.error(result.message || '获取统计信息失败')
        return null
      }
    } catch (error) {
      console.error('获取统计信息失败:', error)
      message.error(error.response?.data?.message || '获取统计信息失败')
      return null
    }
  }

  /**
   * 分页处理
   */
  function handlePageChange(page) {
    pagination.pageNo = page
    getCameraList()
  }

  function handlePageSizeChange(pageSize) {
    pagination.pageSize = pageSize
    pagination.pageNo = 1
    getCameraList()
  }

  return {
    // 状态
    cameras,
    loading,
    pagination,
    
    // 方法
    getCameraList,
    createCamera,
    updateCamera,
    deleteCamera,
    toggleCameraEnable,
    batchUpdateCameras,
    getCameraStatistics,
    handlePageChange,
    handlePageSizeChange,
  }
}

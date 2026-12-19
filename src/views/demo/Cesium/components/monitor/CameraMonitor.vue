<template>
  <div v-if="!showOptimizer" id="camera-monitor" v-draggable="{ handle: '.panel-header' }" class="camera-monitor-panel">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">
        ::::
      </div>
      <div class="panel-title">
        <i class="title-icon">📹</i> 摄像头监控管理
      </div>
      <button class="panel-close" @click="$emit('close')">
        ×
      </button>
    </div>

    <div class="panel-content-wrapper">
      <!-- 快速导航侧边栏 -->
      <div v-if="cameras.length > 0" class="quick-nav-sidebar">
        <div class="sidebar-title">
          快速导航
        </div>
        <ul class="quick-nav-list">
          <li v-for="camera in cameras" :key="`nav-${camera.id}`" class="quick-nav-item"
            :class="{ active: expandedCameras.includes(camera.id) }" :title="camera.name || `摄像头 ${camera.id}`">
            <div class="nav-item-content" @click="scrollToCamera(camera.id)">
              <span class="nav-item-icon">{{ camera.visible ? '📹' : '🔴' }}</span>
              <span class="nav-item-name">{{ camera.name || `摄像头 ${camera.id}` }}</span>
            </div>
            <div class="nav-item-actions">
              <button class="nav-action-btn" :title="camera.visible ? '隐藏摄像头' : '显示摄像头'"
                @click.stop="handleToggleVisibility(camera.id, !camera.visible)">
                <span>{{ camera.visible ? '👁️' : '👁️‍🗨️' }}</span>
              </button>
              <button class="nav-action-btn delete-btn" title="删除摄像头" @click.stop="handleDeleteCamera(camera.id)">
                <span>🗑️</span>
              </button>
            </div>
          </li>
        </ul>
      </div>

      <!-- 主要内容区域 -->
      <div class="main-content-area" :class="{ 'with-sidebar': cameras.length > 0 }">
        <div class="panel-content">
          <div v-if="statusMessage" class="status-message">
            {{ statusMessage }}
          </div>

          <div class="control-section">
            <div class="toggle-group"> <button class="toggle-all-btn" @click="startAddCamera">
                <i class="btn-icon">➕</i> 添加监控
              </button>
              <button class="toggle-all-btn" @click="loadCamerasFromDatabase" :disabled="loadingCameras">
                <i class="btn-icon">📥</i> {{ loadingCameras ? '导入中...' : '加载数据' }}
              </button>
              <button class="toggle-all-btn" :disabled="!cameras.length" @click="toggleAllCameras(true)">
                <i class="btn-icon">👁️</i> 全部可见
              </button>
              <button class="toggle-all-btn" :disabled="!cameras.length" @click="toggleAllCameras(false)">
                <i class="btn-icon">🚫</i> 全部隐藏
              </button>
            </div>
          </div>

          <div ref="cameraListContainer" class="camera-list">
            <div v-if="!cameras.length" class="empty-state">
              <div class="empty-icon">
                🎥
              </div>
              <div class="empty-text">
                暂无摄像头数据
              </div>
              <div class="empty-hint">
                点击"添加摄像头"开始操作
              </div>
            </div>

            <div v-else class="camera-items">
              <CameraItem v-for="camera in cameras" :key="camera.id" :ref="el => cameraItemRefs[camera.id] = el"
                :camera="camera" :expanded="expandedCameras.includes(camera.id)" @update="handleUpdateCamera"
                @delete="handleDeleteCamera" @toggle-visibility="handleToggleVisibility" @focus="handleFocusCamera"
                @toggle-expand="handleToggleExpand" />
            </div>
          </div>

          <div class="data-io-section">
            <div class="divider">
              <span class="divider-text">数据导入/导出</span>
            </div>

            <div class="io-actions">
              <button class="action-btn export-btn" :disabled="!cameras.length" @click="handleExportCameras">
                <i class="btn-icon">💾</i> 导出数据
              </button>
              <label class="action-btn import-btn">
                <i class="btn-icon">📂</i> 导入数据
                <input type="file" accept=".json" hidden @change="handleImportCameras">
              </label>
            </div>
          </div>

          <div v-if="isAddingCamera" class="instruction">
            <div class="instruction-title">
              添加摄像头
            </div>
            <div class="instruction-text">
              请在场景中点击要放置摄像头的位置
            </div>
            <button class="cancel-btn" @click="cancelAddCamera">
              取消
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
  <!-- <CoverageOptimizer v-else :viewer="viewer" :cameras="cameras" @close="showOptimizer = false"
    @back="showOptimizer = false" @update-cameras="handleOptimizedCameras" /> -->
</template>

<script setup>
import * as Cesium from 'cesium'
import { defineAsyncComponent, nextTick, onBeforeUnmount, onBeforeUpdate, onMounted, reactive, ref, watch } from 'vue'
import { exportCamerasToJson, importCamerasFromFile } from './cameraDataIO'
import { CameraManagement } from './CameraManagement'
import api from '@/api'
// const CoverageOptimizer = defineAsyncComponent(() => import('./coverage/CoverageOptimizer.vue'));

const props = defineProps({
  viewer: {
    type: Object,
    required: true,
  },
})
const emit = defineEmits(['close'])
const CameraItem = defineAsyncComponent(() =>
  import('./CameraItem.vue'),
)
// 状态变量
const statusMessage = ref('')
const cameras = ref([])
const expandedCameras = ref([])
const isAddingCamera = ref(false)
const showOptimizer = ref(false)
const loadingCameras = ref(false) // 导入摄像头数据的加载状态
let cameraManagement = null
let clickHandler = null
const cameraListContainer = ref(null) // Ref for the camera list container
const cameraItemRefs = ref({}) // Refs for individual camera items

// 在每次更新前清空 refs，防止内存泄漏和旧引用
onBeforeUpdate(() => {
  cameraItemRefs.value = {}
})

// 初始化
onMounted(() => {
  if (!props.viewer) {
    statusMessage.value = 'Cesium视图未初始化'
    return
  }

  cameraManagement = new CameraManagement(props.viewer)
  loadCameras()
})

// 加载摄像头数据
function loadCameras() {
  try {
    const storedCameras = localStorage.getItem('monitorCameras')
    if (storedCameras) {
      const parsedCameras = JSON.parse(storedCameras)
      cameras.value = parsedCameras

      nextTick(() => { // 等待DOM更新
        cameras.value.forEach((camera) => {
          cameraManagement.addCamera(camera)
        })
      })

      statusMessage.value = `已加载 ${cameras.value.length} 个摄像头`
      setTimeout(() => { statusMessage.value = '' }, 3000)
    }
  }
  catch (error) {
    console.error('加载摄像头数据失败:', error)
    statusMessage.value = '加载摄像头数据失败'
  }
}

// 更新摄像头数据并保存到本地存储
function saveCameras() {
  try {
    localStorage.setItem('monitorCameras', JSON.stringify(cameras.value))
  }
  catch (error) {
    console.error('保存摄像头数据失败:', error)
    statusMessage.value = '保存摄像头数据失败'
  }
}

// 添加摄像头
function startAddCamera() {
  isAddingCamera.value = true
  statusMessage.value = '点击地图上的位置添加摄像头'

  // 创建点击事件处理器
  if (clickHandler) {
    clickHandler.destroy()
  }

  clickHandler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas)
  clickHandler.setInputAction((event) => {
    // 获取点击位置的坐标
    const cartesian = props.viewer.scene.pickPosition(event.position)

    if (Cesium.defined(cartesian)) {
      addCamera(cartesian)
    }
    else {
      const ray = props.viewer.camera.getPickRay(event.position)
      const cartesian = props.viewer.scene.globe.pick(ray, props.viewer.scene)

      if (Cesium.defined(cartesian)) {
        addCamera(cartesian)
      }
      else {
        statusMessage.value = '无法获取点击位置，请重试'
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}

// 添加摄像头到指定位置
function addCamera(position) {
  try {
    // 将笛卡尔坐标转换为地理坐标
    const cartographic = Cesium.Cartographic.fromCartesian(position)
    const longitude = Cesium.Math.toDegrees(cartographic.longitude)
    const latitude = Cesium.Math.toDegrees(cartographic.latitude)
    const height = cartographic.height

    // 创建新摄像头对象
    const cameraId = Date.now().toString()
    const newCamera = {
      id: cameraId,
      name: `摄像头 ${cameras.value.length + 1}`,
      position: {
        longitude,
        latitude,
        height,
      },
      viewDistance: 55,
      horizontalViewAngle: 90,
      verticalViewAngle: 60,
      heading: 0,
      pitch: -15,
      visible: true,
    }

    // 添加到数组
    cameras.value.push(newCamera)

    nextTick(() => { // 等待DOM更新
      cameraManagement.addCamera(newCamera)
      // 展开新添加的摄像头
      if (!expandedCameras.value.includes(newCamera.id)) {
        expandedCameras.value.push(newCamera.id)
      }
      // 滚动到新添加的摄像头
      scrollToCamera(newCamera.id, 'auto') // 使用 'auto' 避免不必要的平滑滚动
    })

    // 保存到本地存储
    saveCameras()

    statusMessage.value = '摄像头添加成功'
    setTimeout(() => {
      statusMessage.value = ''
    }, 3000)

    // 取消添加模式
    cancelAddCamera()
  }
  catch (error) {
    console.error('添加摄像头失败:', error)
    statusMessage.value = `添加摄像头失败: ${error.message}`
    cancelAddCamera()
  }
}

// 取消添加摄像头
function cancelAddCamera() {
  isAddingCamera.value = false
  if (clickHandler) {
    clickHandler.destroy()
    clickHandler = null
  }
  statusMessage.value = ''
}

// 切换摄像头详情展开状态
function toggleCameraDetails(cameraId) {
  const index = expandedCameras.value.indexOf(cameraId)
  if (index === -1) {
    expandedCameras.value.push(cameraId)
  }
  else {
    expandedCameras.value.splice(index, 1)
  }
}

// 更新摄像头
function updateCamera(camera) {
  try {
    // 更新可视化
    cameraManagement.updateCamera(camera)

    // 保存到本地存储
    saveCameras()

    statusMessage.value = '摄像头已更新'
    setTimeout(() => {
      statusMessage.value = ''
    }, 1500)
  }
  catch (error) {
    console.error('更新摄像头失败:', error)
    statusMessage.value = `更新摄像头失败: ${error.message}`
  }
}

// 删除摄像头
function deleteCamera(cameraId) {
  try {
    // 从可视化中移除
    cameraManagement.removeCamera(cameraId)

    // 从数组中移除
    cameras.value = cameras.value.filter(cam => cam.id !== cameraId)

    // 从展开列表中移除
    const expandedIndex = expandedCameras.value.indexOf(cameraId)
    if (expandedIndex !== -1) {
      expandedCameras.value.splice(expandedIndex, 1)
    }

    // 保存到本地存储
    saveCameras()

    statusMessage.value = '摄像头已删除'
    setTimeout(() => {
      statusMessage.value = ''
    }, 1500)
  }
  catch (error) {
    console.error('删除摄像头失败:', error)
    statusMessage.value = `删除摄像头失败: ${error.message}`
  }
}

// 切换摄像头可见性
function toggleCamera(cameraId) {
  try {
    const camera = cameras.value.find(cam => cam.id === cameraId)
    if (camera) {
      camera.visible = !camera.visible
      cameraManagement.toggleCamera(cameraId, camera.visible)
      saveCameras()
    }
  }
  catch (error) {
    console.error('切换摄像头可见性失败:', error)
    statusMessage.value = `切换摄像头可见性失败: ${error.message}`
  }
}

// 切换所有摄像头可见性
function toggleAllCameras(visible) {
  try {
    cameras.value.forEach((camera) => {
      camera.visible = visible
      cameraManagement.toggleCamera(camera.id, visible)
    })
    saveCameras()

    statusMessage.value = visible ? '已显示所有摄像头' : '已隐藏所有摄像头'
    setTimeout(() => {
      statusMessage.value = ''
    }, 1500)
  }
  catch (error) {
    console.error('切换所有摄像头可见性失败:', error)
    statusMessage.value = `切换所有摄像头可见性失败: ${error.message}`
  }
}

// 聚焦到摄像头位置
function focusOnCamera(camera) {
  try {
    const position = Cesium.Cartesian3.fromDegrees(
      camera.position.longitude,
      camera.position.latitude,
      camera.position.height + 50,
    )

    props.viewer.camera.flyTo({
      destination: position,
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-30),
        roll: 0,
      },
      duration: 1.5,
    })
  }
  catch (error) {
    console.error('定位摄像头失败:', error)
    statusMessage.value = `定位摄像头失败: ${error.message}`
  }
}

// 导出摄像头数据
function handleExportCameras() {
  const success = exportCamerasToJson(cameras.value)
  if (success) {
    statusMessage.value = '摄像头数据已导出'
    setTimeout(() => { statusMessage.value = '' }, 1500)
  }
  else {
    statusMessage.value = '导出摄像头数据失败'
  }
}

// 导入摄像头数据
function handleImportCameras(event) {
  const file = event.target.files[0]
  if (!file)
    return

  importCamerasFromFile(
    file,
    (importedCameras) => { // onSuccess
      // 清除现有摄像头
      cameras.value.forEach((camera) => {
        cameraManagement.removeCamera(camera.id)
      })
      cameras.value = []
      expandedCameras.value = []
      cameraItemRefs.value = {}

      // 添加导入的摄像头
      cameras.value = importedCameras

      nextTick(() => {
        cameras.value.forEach((camera) => {
          cameraManagement.addCamera(camera)
        })
      })

      saveCameras()
      statusMessage.value = `成功导入 ${importedCameras.length} 个摄像头`
      setTimeout(() => { statusMessage.value = '' }, 3000)
    },
    (errorMessage) => { // onError
      statusMessage.value = errorMessage
    },
  )

  event.target.value = '' // 清空文件输入，以便再次选择同名文件
}

// 从数据库导入摄像头数据
// 从数据库导入摄像头数据
async function loadCamerasFromDatabase() {
  if (loadingCameras.value) return

  try {
    loadingCameras.value = true
    statusMessage.value = '正在从数据库导入摄像头数据...'

    // 调用API获取摄像头列表
    const result = await api.getCameraList()
    console.log('API返回结果:', result) // 调试信息

    if (result.code === 0) {
      const cameraData = result.data.data || result.data.list || result.data || []
      console.log('解析的摄像头数据:', cameraData) // 调试信息

      if (cameraData.length === 0) {
        statusMessage.value = '数据库中没有摄像头数据'
        setTimeout(() => { statusMessage.value = '' }, 2000)
        return
      }

      // 清空现有摄像头
      cameras.value.forEach((camera) => {
        cameraManagement.removeCamera(camera.id)
      })
      cameras.value = []
      expandedCameras.value = []
      cameraItemRefs.value = {} // 清空 refs

      // 转换数据格式并添加到cameras数组
      const newCameras = []
      for (const dbCamera of cameraData) {
        const camera = {
          id: dbCamera.id,
          name: dbCamera.name || `摄像头 ${dbCamera.id}`,
          position: {
            longitude: parseFloat(dbCamera.longitude),
            latitude: parseFloat(dbCamera.latitude),
            height: parseFloat(dbCamera.height)
          },
          horizontalViewAngle: parseFloat(dbCamera.horizontalViewAngle) || 90,
          verticalViewAngle: parseFloat(dbCamera.verticalViewAngle) || 60,
          heading: parseFloat(dbCamera.heading) || 0,
          pitch: parseFloat(dbCamera.pitch) || -30,
          viewDistance: parseFloat(dbCamera.viewDistance) || 500,
          enable: dbCamera.enable !== false,
          visible: false, // 默认不可见
          description: dbCamera.description || ''
        }

        newCameras.push(camera)
      }

      // 一次性更新 cameras 数组
      cameras.value = newCameras
      console.log('更新后的cameras数组:', cameras.value) // 调试信息

      // 等待 DOM 更新完成，确保 CameraItem 组件已渲染
      await nextTick()

      // 再等待一个额外的 tick，确保 refs 已经设置
      await nextTick()

      console.log('DOM更新后的cameraItemRefs:', cameraItemRefs.value) // 调试信息

      // 现在在Cesium中创建摄像头实体
      cameras.value.forEach((camera) => {
        if (cameraManagement) {
          cameraManagement.addCamera(camera)
        }
      })

      // 保存到本地存储
      saveCameras()

      statusMessage.value = `成功导入 ${cameraData.length} 个摄像头`
      setTimeout(() => { statusMessage.value = '' }, 3000)

    } else {
      console.error('API返回错误:', result) // 调试信息
      statusMessage.value = `导入失败: ${result.message || '未知错误'}`
      setTimeout(() => { statusMessage.value = '' }, 3000)
    }

  } catch (error) {
    console.error('导入摄像头数据失败:', error)
    statusMessage.value = `导入失败: ${error.response?.data?.message || error.message || '网络错误'}`
    setTimeout(() => { statusMessage.value = '' }, 3000)
  } finally {
    loadingCameras.value = false
  }
}


// 坐标格式化
function formatCoordinate(value) {
  return value.toFixed(6)
}

// 高度格式化
function formatHeight(value) {
  return value.toFixed(2)
}

// 处理滚轮事件，用于增减参数值
function handleWheel(event, camera, paramName, step, min, max) {
  try {
    // 根据滚轮方向增加或减少值
    const direction = event.deltaY < 0 ? 1 : -1
    // 确保是数值类型再运算
    const currentValue = Number(camera[paramName]) || 0
    let newValue = currentValue + (direction * step)

    // 确保值在范围内
    newValue = Math.max(min, Math.min(max, newValue))

    // 更新摄像头参数
    camera[paramName] = newValue

    // 更新可视化
    updateCamera(camera)
  }
  catch (error) {
    console.error('滚轮调整参数失败:', error)
  }
}

// 验证并更新参数值
function validateAndUpdate(camera, paramName, min, max) {
  try {
    // 确保是数值类型
    let value = Number(camera[paramName])
    if (isNaN(value)) {
      value = min // 如果输入无效，则重置为最小值
    }

    // 确保值在有效范围内
    value = Math.max(min, Math.min(max, value))

    // 更新摄像头参数
    camera[paramName] = value

    // 更新可视化
    updateCamera(camera)
  }
  catch (error) {
    console.error('验证参数值失败:', error)
    statusMessage.value = `参数验证失败: ${error.message}`
  }
}

// 新增：滚动到指定的摄像头项
function scrollToCamera(cameraId, behavior = 'smooth') {
  nextTick(() => { // 确保 ref 已经更新
    const targetElement = cameraItemRefs.value[cameraId]
    if (targetElement) {
      targetElement.scrollIntoView({ behavior, block: 'nearest' })
      // 自动展开点击的摄像头详情
      if (!expandedCameras.value.includes(cameraId)) {
        // 保持单一展开（可选）
        // expandedCameras.value = [cameraId];
        expandedCameras.value.push(cameraId)
      }
    }
    else {
      console.warn(`无法找到 ID 为 ${cameraId} 的摄像头元素`)
    }
  })
}

// 在组件销毁前清理资源
onBeforeUnmount(() => {
  if (clickHandler) {
    clickHandler.destroy()
    clickHandler = null
  }

  // 清理摄像头管理实例
  if (cameraManagement) {
    cameraManagement.cleanup()
  }
})

// 处理 CameraItem 事件
function handleUpdateCamera(updatedCamera) {
  try {
    const index = cameras.value.findIndex(cam => cam.id === updatedCamera.id)
    if (index !== -1) {
      // 更新数组中的数据
      cameras.value[index] = { ...cameras.value[index], ...updatedCamera }
      // 更新 Cesium 可视化
      cameraManagement.updateCamera(cameras.value[index])
      // 保存
      saveCameras()
      // statusMessage.value = "摄像头已更新"; // 频繁更新时可注释掉
      // setTimeout(() => { statusMessage.value = ''; }, 1500);
    }
  }
  catch (error) {
    console.error('更新摄像头失败:', error)
    statusMessage.value = `更新摄像头失败: ${error.message}`
  }
}

function handleDeleteCamera(cameraId) {
  try {
    // 从可视化中移除
    cameraManagement.removeCamera(cameraId)

    // 从数组中移除
    cameras.value = cameras.value.filter(cam => cam.id !== cameraId)

    // 从展开列表中移除
    const expandedIndex = expandedCameras.value.indexOf(cameraId)
    if (expandedIndex !== -1) {
      expandedCameras.value.splice(expandedIndex, 1)
    }

    saveCameras()
    statusMessage.value = '摄像头已删除'
    setTimeout(() => { statusMessage.value = '' }, 1500)
  }
  catch (error) {
    console.error('删除摄像头失败:', error)
    statusMessage.value = `删除摄像头失败: ${error.message}`
  }
}

function handleToggleVisibility(cameraId, isVisible) {
  try {
    const camera = cameras.value.find(cam => cam.id === cameraId)
    if (camera) {
      camera.visible = isVisible // 确保数组中的状态也更新
      cameraManagement.toggleCamera(cameraId, isVisible)
      // saveCameras(); // update 事件会保存，这里可以省略
    }
  }
  catch (error) {
    console.error('切换摄像头可见性失败:', error)
    statusMessage.value = `切换摄像头可见性失败: ${error.message}`
  }
}

function handleFocusCamera(camera) {
  focusOnCamera(camera) // 直接调用现有的 focusOnCamera 函数
}

function handleToggleExpand(cameraId, isExpanded) {
  const index = expandedCameras.value.indexOf(cameraId)
  if (isExpanded && index === -1) {
    expandedCameras.value.push(cameraId)
  }
  else if (!isExpanded && index !== -1) {
    expandedCameras.value.splice(index, 1)
  }
}

function showCoverageOptimizer() {
  showOptimizer.value = true
}

function handleOptimizedCameras(optimizedCameras) {
  try {
    // 更新每个摄像头
    optimizedCameras.forEach((optimizedCamera) => {
      const index = cameras.value.findIndex(c => c.id === optimizedCamera.id)
      if (index !== -1) {
        // 更新摄像头参数
        cameras.value[index] = { ...optimizedCamera }
        // 更新Cesium视图中的摄像头
        cameraManagement.updateCamera(optimizedCamera)
      }
    }) // 保存更新后的数据
    saveCameras()

    // 关闭优化器界面，返回摄像头管理
    showOptimizer.value = false

    statusMessage.value = '已应用优化后的摄像头参数'
    setTimeout(() => { statusMessage.value = '' }, 3000)
  }
  catch (error) {
    console.error('应用优化结果失败:', error)
    statusMessage.value = `应用优化结果失败: ${error.message}`
  }
}
</script>

<style scoped>
.camera-monitor-panel {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 550px;
  /* 进一步加宽面板以容纳侧边栏 */
  max-width: 95vw;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border-radius: 12px;
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.3),
    0 0 0 1px rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  overflow: hidden;
  color: white;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
  z-index: 1000;
}

/* 新增：包裹侧边栏和主内容的容器 */
.panel-content-wrapper {
  display: flex;
  height: calc(85vh - 60px);
  /* 限制总高度，与 panel-content 的 max-height 匹配 */
}

/* 新增：快速导航侧边栏样式 */
.quick-nav-sidebar {
  width: 135px;
  /* 侧边栏宽度 */
  flex-shrink: 0;
  /* 防止侧边栏被压缩 */
  background-color: rgba(0, 0, 0, 0.15);
  border-right: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.sidebar-title {
  padding: 10px;
  font-size: 13px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.7);
  text-align: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  flex-shrink: 0;
}

.quick-nav-list {
  list-style: none;
  padding: 5px 0;
  margin: 0;
  overflow-y: auto;
  /* 使列表内容可滚动 */
  flex-grow: 1;
  /* 占据剩余空间 */
}

.quick-nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
  transition:
    background-color 0.2s,
    color 0.2s;
  white-space: nowrap;
  overflow: hidden;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.quick-nav-item:hover {
  background-color: rgba(255, 255, 255, 0.1);
  color: white;
}

.quick-nav-item.active {
  background-color: rgba(124, 255, 203, 0.2);
  color: #7cffcb;
  font-weight: 500;
}

.nav-item-content {
  display: flex;
  align-items: center;
  flex-grow: 1;
  overflow: hidden;
  cursor: pointer;
  padding: 2px 0;
}

.nav-item-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  opacity: 0.7;
  transition: opacity 0.2s;
}

.quick-nav-item:hover .nav-item-actions {
  opacity: 1;
}

.nav-action-btn {
  background: none;
  border: none;
  padding: 2px;
  font-size: 10px;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.8);
  border-radius: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.2s;
}

.nav-action-btn:hover {
  background-color: rgba(255, 255, 255, 0.15);
}

.nav-action-btn.delete-btn:hover {
  background-color: rgba(255, 87, 87, 0.2);
  color: #ff5757;
}

.nav-item-icon {
  margin-right: 6px;
  font-size: 11px;
}

.nav-item-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 50px;
}

/* 新增：主内容区域样式 */
.main-content-area {
  flex-grow: 1;
  /* 占据剩余空间 */
  overflow: hidden;
  /* 防止内容溢出 */
  display: flex;
  /* 使内部 panel-content 能正确滚动 */
}

.panel-header {
  display: flex;
  align-items: center;
  padding: 15px;
  background-color: rgba(0, 0, 0, 0.2);
  cursor: move;
  user-select: none;
}

.drag-indicator {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  margin-right: 5px;
  letter-spacing: -2px;
}

.panel-title {
  flex: 1;
  font-size: 16px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.title-icon {
  margin-right: 8px;
  font-style: normal;
}

.panel-close {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  font-size: 20px;
  cursor: pointer;
  padding: 0;
  margin-left: 5px;
  transition: color 0.2s;
}

.panel-close:hover {
  color: white;
}

.panel-content {
  /* 移除之前的 max-height，因为高度由 panel-content-wrapper 控制 */
  /* max-height: calc(85vh - 60px); */
  height: 100%;
  /* 占满 main-content-area 高度 */
  padding: 15px;
  overflow-y: auto;
  /* 保持内容可滚动 */
  flex-grow: 1;
  /* 确保 panel-content 填满 main-content-area */
}

.status-message {
  background-color: rgba(0, 0, 0, 0.2);
  padding: 10px;
  border-radius: 6px;
  text-align: center;
  margin-bottom: 15px;
  font-size: 14px;
  font-weight: 500;
  color: #7cffcb;
}

.control-section {
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 5px;
  /* 稍微增加内边距 */
  margin-bottom: 15px;
}

/* 改进的按钮组样式 */
.toggle-group {
  display: flex;
  gap: 8px;
  /* 调整组内按钮间距 */
  /* flex-grow: 1px; */
  /* justify-content: flex-end; */
}

.toggle-all-btn {
  background: rgba(0, 0, 0, 0.2);
  color: white;
  height: 40px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  padding: 3px;
  margin-top: 5px;
  margin-bottom: 5px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: auto;
}

.toggle-all-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.3);
  border-color: rgba(255, 255, 255, 0.3);
}

.toggle-all-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.toggle-all-btn:first-child {
  background: rgba(124, 255, 203, 0.1);
  border-color: rgba(124, 255, 203, 0.2);
}

.toggle-all-btn:first-child:hover:not(:disabled) {
  background: rgba(124, 255, 203, 0.2);
  border-color: rgba(124, 255, 203, 0.3);
}

.toggle-all-btn:last-child {
  background: rgba(255, 107, 107, 0.1);
  border-color: rgba(255, 107, 107, 0.2);
}

.toggle-all-btn:last-child:hover:not(:disabled) {
  background: rgba(255, 107, 107, 0.2);
  border-color: rgba(255, 107, 107, 0.3);
}

.camera-list {
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 15px;
  /* 稍微增加内边距 */
  margin-bottom: 15px;
}

/* 参数控制相关样式 */
.param-control {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 水平布局的参数控制 */
.param-control.horizontal {
  flex-direction: row;
  /* 滑动条和输入框水平排列 */
  align-items: center;
}

.slider-container {
  position: relative;
  width: 100%;
  padding-bottom: 15px;
  cursor: pointer;
  min-width: 150px;
  /* 给滑动条一个最小宽度 */
}

/* --- 美化滑动条样式 --- */
.slider-container input[type='range'] {
  -webkit-appearance: none;
  /* 覆盖默认WebKit样式 */
  appearance: none;
  width: 100%;
  /* 滑动条宽度 */
  height: 6px;
  /* 滑动条轨道高度 */
  background: rgba(0, 0, 0, 0.3);
  /* 轨道背景色 */
  border-radius: 3px;
  /* 轨道圆角 */
  outline: none;
  /* 移除默认轮廓 */
  cursor: pointer;
  transition: background 0.2s;
}

.slider-container input[type='range']:hover {
  background: rgba(0, 0, 0, 0.4);
  /* 悬停时轨道背景色 */
}

/* WebKit (Chrome, Safari, Edge) 轨道样式 */
.slider-container input[type='range']::-webkit-slider-runnable-track {
  width: 100%;
  height: 6px;
  cursor: pointer;
  background: linear-gradient(to right, rgba(124, 255, 203, 0.4), rgba(124, 255, 203, 0.8));
  /* 轨道渐变色 */
  border-radius: 3px;
}

/* WebKit (Chrome, Safari, Edge) 滑块样式 */
.slider-container input[type='range']::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  /* 滑块宽度 */
  height: 16px;
  /* 滑块高度 */
  background: #7cffcb;
  /* 滑块背景色 */
  border-radius: 50%;
  /* 滑块圆形 */
  cursor: pointer;
  margin-top: -5px;
  /* 调整滑块垂直位置使其居中于轨道 */
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  /* 滑块阴影 */
  transition:
    transform 0.15s ease-in-out,
    box-shadow 0.15s ease-in-out;
}

.slider-container input[type='range']::-webkit-slider-thumb:hover {
  transform: scale(1.15);
  /* 悬停时放大 */
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
}

.slider-container input[type='range']::-webkit-slider-thumb:active {
  transform: scale(0.95);
  /* 点击时缩小 */
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

/* Firefox 轨道样式 */
.slider-container input[type='range']::-moz-range-track {
  width: 100%;
  height: 6px;
  cursor: pointer;
  background: linear-gradient(to right, rgba(124, 255, 203, 0.4), rgba(124, 255, 203, 0.8));
  border-radius: 3px;
}

/* Firefox 滑块样式 */
.slider-container input[type='range']::-moz-range-thumb {
  width: 16px;
  height: 16px;
  background: #7cffcb;
  border-radius: 50%;
  cursor: pointer;
  border: none;
  /* 移除Firefox默认边框 */
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  transition:
    transform 0.15s ease-in-out,
    box-shadow 0.15s ease-in-out;
}

.slider-container input[type='range']::-moz-range-thumb:hover {
  transform: scale(1.15);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
}

.slider-container input[type='range']::-moz-range-thumb:active {
  transform: scale(0.95);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

/* --- 滑动条样式结束 --- */

.range-values {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  /* 减小范围值字体 */
  color: rgba(255, 255, 255, 0.7);
  margin-top: 4px;
  position: absolute;
  width: 100%;
  bottom: 0;
}

.input-with-unit {
  display: flex;
  align-items: center;
  background-color: rgba(0, 0, 0, 0.3);
  /* 加深背景 */
  border-radius: 4px;
  padding: 5px 8px;
  /* 调整内边距 */
  width: auto;
  /* 自动宽度 */
  min-width: 90px;
  /* 调整最小宽度 */
  border: 1px solid rgba(255, 255, 255, 0.1);
  /* 调整边框颜色 */
  transition:
    border-color 0.2s,
    background-color 0.2s;
  /* 添加过渡效果 */
}

.input-with-unit:focus-within {
  /* 当内部元素获得焦点时 */
  background-color: rgba(0, 0, 0, 0.4);
  border-color: rgba(124, 255, 203, 0.5);
  /* 高亮边框 */
}

.numeric-input {
  background: transparent;
  border: none;
  color: white;
  font-size: 13px;
  width: 50px;
  /* 稍微加宽 */
  text-align: right;
  padding: 2px 4px;
  /* 调整内边距 */
  outline: none;
  margin: 0;
  /* 移除可能存在的默认边距 */
  -moz-appearance: textfield;
  /* Firefox 隐藏上下箭头 */
  -webkit-appearance: none;
  /* Chrome, Safari 隐藏上下箭头 */
  appearance: none;
  /* 其他浏览器隐藏上下箭头 */
}

.numeric-input::-webkit-inner-spin-button,
.numeric-input::-webkit-outer-spin-button {
  -webkit-appearance: none;
  /* Chrome, Safari, Edge 隐藏上下箭头 */
  margin: 0;
}

.unit {
  color: rgba(255, 255, 255, 0.6);
  /* 稍微调暗单位颜色 */
  font-size: 13px;
  margin-left: 3px;
  /* 调整间距 */
  user-select: none;
  min-width: 12px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px 0;
  color: rgba(255, 255, 255, 0.6);
}

.empty-icon {
  font-size: 36px;
  margin-bottom: 10px;
}

.empty-text {
  font-size: 16px;
  margin-bottom: 5px;
}

.empty-hint {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.5);
}

.camera-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
  /* 增加项间距 */
}

.camera-item {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.08);
  /* 添加细微边框 */
}

.camera-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.2s;
}

.camera-header:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.camera-name {
  display: flex;
  align-items: center;
  font-weight: 500;
}

.camera-icon {
  margin-right: 8px;
  font-style: normal;
}

.camera-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toggle-btn {
  background-color: rgba(255, 255, 255, 0.1);
  border: none;
  border-radius: 4px;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  padding: 4px 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.toggle-btn.active {
  background-color: rgba(124, 255, 203, 0.3);
  color: rgba(124, 255, 203, 0.9);
}

.expand-icon {
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  width: 16px;
  text-align: center;
}

.camera-details {
  padding: 15px;
  /* 增加内边距 */
  background-color: rgba(0, 0, 0, 0.15);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.parameter-group {
  margin-bottom: 15px;
  /* 增加组间距 */
}

.parameter {
  display: flex;
  align-items: center;
  /* 垂直居中对齐标签和控件 */
  margin-bottom: 8px;
  /* 增加参数项间距 */
  min-height: 34px;
  /* 确保有足够的高度 */
}

.param-label {
  width: 80px;
  /* 稍微缩短标签宽度 */
  font-size: 13px;
  /* 稍微减小字体 */
  color: rgba(255, 255, 255, 0.75);
  padding-top: 0;
  /* 移除顶部内边距 */
  flex-shrink: 0;
  /* 防止标签被压缩 */
  margin-right: 10px;
  /* 增加标签和控件的间距 */
}

.param-value {
  font-size: 14px;
  color: white;
}

.param-input {
  flex: 1;
  display: flex;
  align-items: center;
}

.param-input input[type='text'],
.param-input input[type='number'] {
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  padding: 6px 8px;
  font-size: 14px;
  width: 100%;
}

.location {
  flex-direction: column;
  align-items: flex-start;
}

.location-values {
  margin-left: 90px;
  width: calc(100% - 90px);
}

.location-value {
  font-size: 13px;
  /* 减小字体 */
  margin-bottom: 4px;
  display: flex;
  justify-content: space-between;
}

.location-value span {
  color: rgba(255, 255, 255, 0.8);
}

.camera-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.action-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.3);
  border-color: rgba(255, 255, 255, 0.3);
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.add-btn {
  background: rgba(124, 255, 203, 0.15);
  border-color: rgba(124, 255, 203, 0.3);
  flex-shrink: 0;
}

.add-btn:hover {
  background: rgba(124, 255, 203, 0.25);
  border-color: rgba(124, 255, 203, 0.5);
}

.delete-btn {
  background: rgba(244, 67, 54, 0.15);
  border-color: rgba(244, 67, 54, 0.3);
}

.delete-btn:hover {
  background: rgba(244, 67, 54, 0.25);
  border-color: rgba(244, 67, 54, 0.5);
}

.focus-btn {
  flex: 1;
}

.btn-icon {
  margin-right: 5px;
  font-style: normal;
}

/* 其他样式保持不变 */
.data-io-section {
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 15px;
  /* 增加内边距 */
  margin-bottom: 15px;
}

.divider {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.divider:before,
.divider:after {
  content: '';
  flex: 1;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

.divider-text {
  padding: 0 10px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.7);
}

.io-actions {
  display: flex;
  gap: 12px;
  /* 增加按钮间距 */
}

.export-btn,
.import-btn {
  flex: 1;
  background: rgba(33, 150, 243, 0.15);
  border-color: rgba(33, 150, 243, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 10px;
  /* 微调内边距 */
}

.export-btn:hover,
.import-btn:hover {
  background: rgba(33, 150, 243, 0.25);
  border-color: rgba(33, 150, 243, 0.5);
}

.instruction {
  background-color: rgba(0, 0, 0, 0.2);
  padding: 12px;
  border-radius: 6px;
  margin-top: 15px;
  border-left: 3px solid rgba(255, 193, 7, 0.7);
  position: relative;
}

.instruction-title {
  font-weight: 600;
  margin-bottom: 8px;
  color: rgba(255, 193, 7, 0.9);
}

.instruction-text {
  font-size: 14px;
  margin-bottom: 12px;
}

.cancel-btn {
  background: rgba(255, 255, 255, 0.15);
  border: none;
  border-radius: 4px;
  color: white;
  padding: 6px 12px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.cancel-btn:hover {
  background: rgba(255, 255, 255, 0.25);
}

.optimize-btn:hover:not(:disabled) {
  background: rgba(124, 180, 255, 0.25);
  border-color: rgba(124, 180, 255, 0.5);
}

@media (max-width: 500px) {
  .camera-monitor-panel {
    width: 90vw;
    /* 移动端保持视口宽度 */
    right: 5vw;
  }

  .param-control.horizontal {
    flex-direction: column;
    /* 在窄屏幕上恢复垂直布局 */
    align-items: flex-start;
  }

  .slider-container {
    width: 100%;
    /* 占满宽度 */
  }

  .input-with-unit {
    width: 100px;
    /* 固定宽度 */
  }
}

/* 滚动条 */
.quick-nav-list::-webkit-scrollbar {
  width: 6px;
}

.quick-nav-list::-webkit-scrollbar-track {
  background: rgba(30, 31, 48, 0.5);
  border-radius: 3px;
}

.quick-nav-list::-webkit-scrollbar-thumb {
  background-color: rgba(124, 255, 203, 0.3);
  border-radius: 3px;
}

.quick-nav-list::-webkit-scrollbar-thumb:hover {
  background-color: rgba(124, 255, 203, 0.5);
}

.panel-content::-webkit-scrollbar {
  width: 6px;
}

.panel-content::-webkit-scrollbar-track {
  background: rgba(30, 31, 48, 0.5);
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb {
  background-color: rgba(124, 255, 203, 0.3);
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb:hover {
  background-color: rgba(124, 255, 203, 0.5);
}

@media (max-width: 600px) {

  /* 保持或调整断点 */
  .camera-monitor-panel {
    width: 95vw;
    /* 移动端宽度 */
    right: 2.5vw;
  }

  /* ...existing responsive styles... */
}
</style>

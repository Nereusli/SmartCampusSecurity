<template>
  <div
    id="coordinate-display" class="coordinate-display"
    @click="toggleCoordinateSystem"
  >
    <!-- 笛卡尔坐标信息 -->
    <!-- <div v-show="!collapsed" class="coordinates drag-handle"> -->
    <div class="coordinates">
      <div v-if="showCartesian" class="coord-group">
        <div class="coord-label">
          <span class="label-icon">⊕</span>笛卡尔坐标:
        </div>
        <div class="coord-value">
          {{ cartesianCoords }}
        </div>
      </div>

      <!-- 经纬度坐标信息 - 改为并排显示 -->
      <div v-else class="latlon-container">
        <div class="coord-group-value">
          <div class="coord-value">
            {{ longitude }}
          </div>
        </div>
        <div class="coord-group-value">
          <div class="coord-value">
            {{ latitude }}
          </div>
        </div>
        <div class="coord-group-value">
          <div class="coord-value">
            {{ height }} 米
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import * as Cesium from 'cesium'
import { defineProps, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  viewer: Object,
})

// 坐标数据
const cartesianCoords = ref('--')
const longitude = ref('--')
const latitude = ref('--')
const height = ref('--')

// 坐标系显示状态
const showCartesian = ref(true)
// 跟踪是否已经点击过
const hasClicked = ref(false)

// 事件处理器
let handler = null

// 切换坐标系显示
function toggleCoordinateSystem(event) {
  // 如果点击的是折叠按钮，不切换坐标系
  if (event.target.closest('.panel-toggle'))
    return

  // 记录已点击状态
  if (!hasClicked.value) {
    hasClicked.value = true
  }

  // 切换坐标系类型
  showCartesian.value = !showCartesian.value
}

// 先定义函数，再在watch中使用
// 设置鼠标事件处理器
function setupMouseHandler() {
  if (!props.viewer)
    return

  removeMouseHandler() // 先清理之前的处理器

  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas)

  // 监听鼠标移动事件
  handler.setInputAction((movement) => {
    try {
      // 获取鼠标所在位置的笛卡尔坐标
      const cartesian = getCartesianPosition(movement.endPosition)
      if (!cartesian) {
        resetCoordinates()
        return
      }

      // 显示笛卡尔坐标
      cartesianCoords.value = formatCartesian(cartesian)

      // 转换为经纬度坐标
      const cartographic = Cesium.Cartographic.fromCartesian(cartesian)

      // 显示经纬度和高程
      longitude.value = formatLongitude(Cesium.Math.toDegrees(cartographic.longitude))
      latitude.value = formatLatitude(Cesium.Math.toDegrees(cartographic.latitude))
      height.value = cartographic.height > -100000
        ? cartographic.height.toFixed(2)
        : '--'
    }
    catch (error) {
      console.error('获取坐标时出错:', error)
      resetCoordinates()
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)
}

// 获取鼠标位置的笛卡尔坐标
function getCartesianPosition(windowPosition) {
  if (!props.viewer)
    return null

  // 尝试从地形上获取笛卡尔坐标
  let cartesian = null

  // 先从地形获取
  const ray = props.viewer.camera.getPickRay(windowPosition)
  if (ray) {
    cartesian = props.viewer.scene.globe.pick(ray, props.viewer.scene)
  }

  // 如果从地形获取失败，则从椭球体表面获取
  if (!cartesian) {
    cartesian = props.viewer.camera.pickEllipsoid(
      windowPosition,
      props.viewer.scene.globe.ellipsoid,
    )
  }

  return cartesian
}

// 格式化笛卡尔坐标
function formatCartesian(cartesian) {
  if (!cartesian)
    return '--'
  return `${cartesian.x.toFixed(2)}, ${cartesian.y.toFixed(2)}, ${cartesian.z.toFixed(2)}`
}

// 格式化经度（东经/西经）
function formatLongitude(degree) {
  if (typeof degree !== 'number')
    return '--'

  const absVal = Math.abs(degree)
  const degrees = Math.floor(absVal)
  const minutes = Math.floor((absVal - degrees) * 60)
  const seconds = ((absVal - degrees) * 60 - minutes) * 60

  // 确定方向 - 东经(E)/西经(W)
  const direction = degree >= 0 ? 'E' : 'W'

  return `${degrees}° ${minutes}′ ${seconds.toFixed(2)}″ ${direction}`
}

// 格式化纬度（北纬/南纬）
function formatLatitude(degree) {
  if (typeof degree !== 'number')
    return '--'

  const absVal = Math.abs(degree)
  const degrees = Math.floor(absVal)
  const minutes = Math.floor((absVal - degrees) * 60)
  const seconds = ((absVal - degrees) * 60 - minutes) * 60

  // 确定方向 - 北纬(N)/南纬(S)
  const direction = degree >= 0 ? 'N' : 'S'

  return `${degrees}° ${minutes}′ ${seconds.toFixed(2)}″ ${direction}`
}

// 重置坐标显示
function resetCoordinates() {
  cartesianCoords.value = '--'
  longitude.value = '--'
  latitude.value = '--'
  height.value = '--'
}

// 清理事件处理器
function removeMouseHandler() {
  if (handler) {
    handler.destroy()
    handler = null
  }
}

// 现在函数已定义，可以在watch中使用
// 创建与清理事件处理器
watch(() => props.viewer, (newViewer) => {
  if (newViewer) {
    setupMouseHandler()
  }
}, { immediate: true })

onBeforeUnmount(() => {
  removeMouseHandler()
})
</script>

<style scoped>
.coordinate-display {
  cursor: pointer;
  position: absolute;
  bottom: 70px;
  left: 10px;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0), rgba(25, 26, 38, 0));
  border-radius: 12px;
  padding: 0px 0px;
  box-shadow:
    0 10px 30px rgba(0, 0, 0, 0),
    0 3px 8px rgba(0, 0, 0, 0),
    0 0 0 1px rgba(124, 255, 203, 0);
  backdrop-filter: blur(8px);
  color: white;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
  z-index: 1000;
  /* 增大固定大小 */
  width: 360px;
  min-width: 420px;
  height: auto;
  max-height: 400px;
  max-width: 95vw;
  transition:
    box-shadow 0.3s ease,
    transform 0.2s ease,
    background-color 0.3s ease;
}

.coordinate-display:hover .coordinate-tip {
  background-color: rgba(124, 255, 203, 0.15);
  color: rgba(255, 255, 255, 0.9);
}

/* 添加拖拽区域样式 */
.panel-header {
  display: flex;
  align-items: center;
  margin-bottom: 5px;
  padding-bottom: 5px;
  border-bottom: 1px solid rgba(124, 255, 203, 0.35);
  cursor: move;
}

.drag-indicator {
  font-size: 15px;
  color: rgba(255, 255, 255, 0.6);
  letter-spacing: -1px;
  user-select: none;
}

.title {
  font-size: 16px;
  font-weight: 600;
  color: #ffffff;
  letter-spacing: 0.6px;
  display: flex;
  align-items: center;
  flex-grow: 1;
  justify-content: center;
  user-select: none;
  text-shadow: 0 0 10px rgba(124, 255, 203, 0.3);
}

.icon {
  margin-right: 8px;
  font-style: normal;
  font-size: 18px;
}

.coordinates {
  font-size: 14px;
  transition: all 0.3s ease;
}
.coord-group-value {
  display: flex;
  /* justify-content: center; */
  justify-content: center;
  margin-bottom: 0px;
  margin-top: 0px;
  padding: 0px;
  border-radius: 8px;
  height: 53px;
  background-color: rgba(255, 255, 255, 0.07);
  transition: all 0.25s ease;
  border-left: 0px solid transparent;
  animation: fadeInUp 0.3s ease forwards;
}

.coord-group {
  display: flex;
  /* justify-content: center; */
  justify-content: space-between;
  margin-bottom: 0px;
  margin-top: 0px;
  padding: 0px;
  border-radius: 8px;
  height: 53px;
  background-color: rgba(255, 255, 255, 0.07);
  transition: all 0.25s ease;
  border-left: 0px solid transparent;
  animation: fadeInUp 0.3s ease forwards;
}

.coord-group:last-child {
  margin-bottom: 0;
}

.coord-group:hover {
  background-color: rgba(124, 255, 203, 0.12);
  border-left: 3px solid rgba(124, 255, 203, 0.7);
  transform: translateX(3px);
}

.coord-label {
  color: rgba(255, 255, 255, 0.9);
  margin: 0 0 0 3px;
  display: flex;
  align-items: center;
  font-weight: 500;
}

.label-icon {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 24px;
  height: 24px;
  margin-right: 8px;
  font-size: 15px;
  color: #7cffcb;
  background-color: rgba(124, 255, 203, 0.15);
  border-radius: 50%;
  padding: 2px;
}

.coord-value {
  font-family: 'Consolas', 'Monaco', monospace;
  color: #8dffe0;
  text-align: right;
  /* justify-content: center; */
  display: grid;
  align-items: center;
  text-shadow: 0 0 12px rgba(124, 255, 203, 0.5);
  font-weight: 500;
  letter-spacing: 0.5px;
}

.coordinate-type {
  font-size: 12px;
  font-weight: normal;
  margin-left: 5px;
  padding: 0px 5px;
  background-color: rgba(124, 255, 203, 0.2);
  border-radius: 4px;
  color: #8dffe0;
}

/* 经纬度并排布局 */
.latlon-container {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0px;
}

.latlon-container .coord-group {
  flex-basis: calc(33.33% - 3px);
  margin-bottom: 0;
  flex-direction: column;
  align-items: center;
}

.latlon-container .coord-label {
  margin-right: 0;
  margin-bottom: 2px;
  text-align: center;
  justify-content: center;
}

.latlon-container .coord-value {
  text-align: center;
  word-break: break-word;
}

/* 适配小屏幕的响应式布局 */
@media (max-width: 600px) {
  .latlon-container {
    flex-direction: column;
  }

  .latlon-container .coord-group {
    flex-basis: 100%;
    margin-bottom: 10px;
  }
}

.coordinate-tip {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 8px;
  text-align: center;
  padding: 6px;
  background-color: rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  transition: all 0.3s ease;
  animation: fadeIn 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}

/* 添加淡出动画 */
@keyframes fadeOut {
  from {
    opacity: 1;
  }

  to {
    opacity: 0;
    height: 0;
    margin: 0;
    padding: 0;
  }
}

@media (max-width: 840px) {
  .coordinate-display {
    min-width: 400px;
  }

  .coordinates {
    font-size: 13px;
  }
}

/* 添加入场动画 */
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(15px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.coordinate-display {
  animation: fadeIn 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}

/* 添加折叠按钮样式 */
.panel-toggle {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  font-size: 16px;
  cursor: pointer;
  padding: 0;
  margin-left: 5px;
  transition: color 0.2s;
}

.panel-toggle:hover {
  color: white;
}
</style>

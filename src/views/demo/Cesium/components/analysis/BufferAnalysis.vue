<template>
  <div id="buffer-analysis" v-draggable="{ handle: '.panel-header' }" class="buffer-analysis">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">
        ::::
      </div>
      <div class="panel-title">
        <i class="title-icon">🔄</i> 缓冲区分析
      </div>
      <button class="panel-close" @click="$emit('close')">
        ×
      </button>
    </div>

    <div class="panel-content">
      <!-- 分析对象选择 -->
      <div class="input-section">
        <div class="section-title">
          分析对象
        </div>
        <div class="feature-type-selector">
          <button
            v-for="type in featureTypes"
            :key="type.id"
            class="type-btn" :class="[{ active: selectedFeatureType === type.id }]"
            @click="selectFeatureType(type.id)"
          >
            <i class="type-icon">{{ type.icon }}</i>
            <span>{{ type.name }}</span>
          </button>
        </div>

        <!-- 绘制/选择提示 -->
        <div v-if="isDrawingMode" class="draw-hint">
          <div class="hint-icon">
            ℹ️
          </div>
          <div class="hint-text">
            {{ getDrawHint() }}
            <button class="hint-btn" @click="cancelDrawing">
              取消
            </button>
          </div>
        </div>
      </div>

      <!-- 缓冲区设置 -->
      <div class="buffer-settings">
        <div class="section-title">
          缓冲区设置
        </div>
        <div class="setting-row">
          <label for="buffer-distance">缓冲距离:</label>
          <div class="input-with-unit">
            <input
              id="buffer-distance"
              v-model="bufferDistance"
              type="number"
              min="0.01"
              step="0.1"
              :disabled="isDrawingMode || !hasSelectedFeature"
              @input="validateDistance"
            >
            <select
              v-model="distanceUnit"
              :disabled="isDrawingMode || !hasSelectedFeature"
            >
              <option v-for="unit in distanceUnits" :key="unit.id" :value="unit.id">
                {{ unit.label }}
              </option>
            </select>
          </div>
        </div>

        <div class="setting-row">
          <label for="buffer-segments">分段数:</label>
          <input
            id="buffer-segments"
            v-model="bufferSegments"
            type="number"
            min="8"
            max="128"
            step="4"
            :disabled="isDrawingMode || !hasSelectedFeature"
            @input="validateSegments"
          >
        </div>

        <div class="setting-row">
          <label for="buffer-style">样式:</label>
          <select
            id="buffer-style"
            v-model="bufferStyle"
            :disabled="isDrawingMode || !hasSelectedFeature"
          >
            <option value="solid">
              实线填充
            </option>
            <option value="outline">
              仅轮廓线
            </option>
          </select>
        </div>

        <div class="setting-row">
          <label for="buffer-color">颜色:</label>
          <div class="color-selector">
            <div
              v-for="color in bufferColors"
              :key="color.id"
              class="color-box" :class="[{ active: bufferColor === color.value }]"
              :style="{ backgroundColor: color.value }"
              @click="bufferColor = color.value"
            />
          </div>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="actions">
        <button
          class="execute-btn"
          :disabled="isDrawingMode || !hasSelectedFeature || isCalculating"
          @click="executeBufferAnalysis"
        >
          <div v-if="isCalculating" class="loading-btn-content">
            <LoadingSpinner size="20" color="#ffffff" :text="null" />
            <span>计算中...</span>
          </div>
          <span v-else>生成缓冲区</span>
        </button>
        <button
          class="clear-btn"
          :disabled="isDrawingMode || !hasBufferResult"
          @click="clearAnalysis"
        >
          清除
        </button>
      </div>

      <!-- 分析结果 -->
      <div v-if="analysisResult" class="analysis-result">
        <div class="result-title">
          分析结果
        </div>
        <div class="result-content">
          <div class="result-item">
            <span>原始要素类型:</span>
            <span>{{ getFeatureTypeName() }}</span>
          </div>
          <div class="result-item">
            <span>缓冲区面积:</span>
            <span>{{ formatArea(analysisResult.area) }}</span>
          </div>
          <div class="result-item">
            <span>缓冲区周长:</span>
            <span>{{ formatDistance(analysisResult.perimeter) }}</span>
          </div>
        </div>
      </div>

      <!-- 错误消息 -->
      <div v-if="errorMessage" class="error-message">
        {{ errorMessage }}
      </div>
    </div>

    <!-- 全屏加载状态 -->
    <LoadingSpinner
      v-if="isCalculating"
      overlay
      text="执行缓冲区分析中，请稍候..."
      spinner-style="rhombus"
    />
  </div>
</template>

<script setup>
import LoadingSpinner from '@/views/demo/Cesium/components/common/LoadingSpinner.vue'
import * as turf from '@turf/turf'
import * as Cesium from 'cesium'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  viewer: {
    type: Object,
    required: true,
  },
})

const emit = defineEmits(['close'])

// 特征类型
const featureTypes = [
  { id: 'point', name: '点', icon: '📍' },
  { id: 'line', name: '线', icon: '〰️' },
  { id: 'polygon', name: '面', icon: '🔷' },
  { id: 'select', name: '选择已有要素', icon: '👆' },
]

// 距离单位
const distanceUnits = [
  { id: 'kilometers', label: '千米', factor: 1 },
  { id: 'meters', label: '米', factor: 0.001 },
  { id: 'miles', label: '英里', factor: 1.60934 },
]

// 缓冲区颜色选项
const bufferColors = [
  { id: 'red', value: '#ff5252' },
  { id: 'blue', value: '#448aff' },
  { id: 'green', value: '#4caf50' },
  { id: 'purple', value: '#9c27b0' },
  { id: 'orange', value: '#ff9800' },
  { id: 'teal', value: '#009688' },
]

// 状态变量
const selectedFeatureType = ref('point')
const isDrawingMode = ref(false)
const selectedFeature = ref(null)
const hasSelectedFeature = ref(false)
const bufferDistance = ref(1)
const distanceUnit = ref('kilometers')
const bufferSegments = ref(64)
const bufferStyle = ref('solid')
const bufferColor = ref('#448aff')
const isCalculating = ref(false)
const errorMessage = ref('')
const analysisResult = ref(null)
const hasBufferResult = ref(false)

// 绘制相关变量
const drawHandler = ref(null)
const mouseHandler = ref(null)
const featureEntity = ref(null)
const bufferEntity = ref(null)

// 计算单位转换后的距离（转为千米）
function getConvertedDistance() {
  const unit = distanceUnits.find(u => u.id === distanceUnit.value)
  return Number.parseFloat(bufferDistance.value) * unit.factor
}

// 根据选择的特征类型返回提示信息
function getDrawHint() {
  switch (selectedFeatureType.value) {
    case 'point': return '点击地图添加点'
    case 'line': return '点击地图添加线段顶点，双击结束绘制'
    case 'polygon': return '点击地图添加多边形顶点，双击结束绘制'
    case 'select': return '点击地图上的要素进行选择'
    default: return ''
  }
}

// 根据特征类型获取名称
function getFeatureTypeName() {
  switch (selectedFeature.value?.type) {
    case 'point': return '点'
    case 'line': return '线'
    case 'polygon': return '多边形'
    default: return '未知类型'
  }
}

// 选择特征类型并进入绘制模式
function selectFeatureType(type) {
  // 如果正在绘制，先取消当前绘制
  if (isDrawingMode.value) {
    cancelDrawing()
  }

  selectedFeatureType.value = type
  startDrawing()
}

// 开始绘制
function startDrawing() {
  // 重置之前的状态
  clearSelectedFeature()

  isDrawingMode.value = true

  if (mouseHandler.value) {
    mouseHandler.value.destroy()
  }

  mouseHandler.value = new Cesium.ScreenSpaceEventHandler(props.viewer.canvas)

  switch (selectedFeatureType.value) {
    case 'point':
      setupPointDrawing()
      break
    case 'line':
      setupLineDrawing()
      break
    case 'polygon':
      setupPolygonDrawing()
      break
    case 'select':
      setupFeatureSelection()
      break
  }
}

// 设置点绘制交互
function setupPointDrawing() {
  const positions = []

  mouseHandler.value.setInputAction((event) => {
    const cartesian = getCartesianFromScreenPosition(event.position)
    if (!cartesian)
      return

    positions.push(cartesian)

    // 创建点实体
    createPointEntity(cartesian)

    // 点只需要一次点击就完成
    finishDrawing('point', positions)
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}

// 设置线绘制交互
function setupLineDrawing() {
  const positions = []
  let polyline = null

  // 鼠标移动时更新临时线段
  mouseHandler.value.setInputAction((event) => {
    if (positions.length === 0)
      return

    const cartesian = getCartesianFromScreenPosition(event.endPosition)
    if (!cartesian)
      return

    if (!polyline) {
      polyline = props.viewer.entities.add({
        polyline: {
          positions: new Cesium.CallbackProperty(() => {
            return [...positions, cartesian]
          }, false),
          width: 3,
          material: Cesium.Color.fromCssColorString(bufferColor.value).withAlpha(0.7),
          clampToGround: true,
        },
      })
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)

  // 点击添加顶点
  mouseHandler.value.setInputAction((event) => {
    const cartesian = getCartesianFromScreenPosition(event.position)
    if (!cartesian)
      return

    positions.push(cartesian)

    // 如果是第一个点，添加点实体标记
    if (positions.length === 1) {
      createPointEntity(cartesian, 'A')
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

  // 双击结束绘制
  mouseHandler.value.setInputAction((event) => {
    if (positions.length < 2) {
      cancelDrawing()
      return
    }

    // 移除临时线段
    if (polyline) {
      props.viewer.entities.remove(polyline)
    }

    // 创建最终的线实体
    createLineEntity(positions)

    // 完成绘制
    finishDrawing('line', positions)
  }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK)
}

// 设置多边形绘制交互
function setupPolygonDrawing() {
  const positions = []
  let polygon = null
  let polyline = null

  // 鼠标移动时更新临时多边形
  mouseHandler.value.setInputAction((event) => {
    if (positions.length === 0)
      return

    const cartesian = getCartesianFromScreenPosition(event.endPosition)
    if (!cartesian)
      return

    if (!polyline) {
      polyline = props.viewer.entities.add({
        polyline: {
          positions: new Cesium.CallbackProperty(() => {
            return [...positions, cartesian, positions[0]]
          }, false),
          width: 2,
          material: Cesium.Color.WHITE.withAlpha(0.7),
          clampToGround: true,
        },
      })
    }

    if (!polygon && positions.length > 2) {
      polygon = props.viewer.entities.add({
        polygon: {
          hierarchy: new Cesium.CallbackProperty(() => {
            return new Cesium.PolygonHierarchy([...positions, cartesian])
          }, false),
          material: Cesium.Color.fromCssColorString(bufferColor.value).withAlpha(0.4),
          outline: true,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          height: 0,
        },
      })
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)

  // 点击添加顶点
  mouseHandler.value.setInputAction((event) => {
    const cartesian = getCartesianFromScreenPosition(event.position)
    if (!cartesian)
      return

    positions.push(cartesian)

    // 如果是第一个点，添加点实体标记
    if (positions.length === 1) {
      createPointEntity(cartesian, '1')
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

  // 双击结束绘制
  mouseHandler.value.setInputAction((event) => {
    if (positions.length < 3) {
      cancelDrawing()
      return
    }

    // 移除临时图形
    if (polyline)
      props.viewer.entities.remove(polyline)
    if (polygon)
      props.viewer.entities.remove(polygon)

    // 创建最终的多边形实体
    createPolygonEntity(positions)

    // 完成绘制
    finishDrawing('polygon', positions)
  }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK)
}

// 设置要素选择交互
function setupFeatureSelection() {
  mouseHandler.value.setInputAction((event) => {
    const pickedObject = props.viewer.scene.pick(event.position)

    if (Cesium.defined(pickedObject) && pickedObject.id) {
      const entity = pickedObject.id

      // 判断实体类型并提取有用数据
      let featureType = null
      let positions = []

      if (entity.billboard) {
        featureType = 'point'
        positions = [entity.position.getValue(Cesium.JulianDate.now())]
      }
      else if (entity.polyline) {
        featureType = 'line'
        positions = entity.polyline.positions.getValue(Cesium.JulianDate.now())
      }
      else if (entity.polygon) {
        featureType = 'polygon'
        const hierarchy = entity.polygon.hierarchy.getValue(Cesium.JulianDate.now())
        positions = hierarchy.positions
      }
      else {
        return // 不支持的实体类型
      }

      // 如果有有效数据，设置为当前选中要素
      if (positions.length > 0) {
        // 高亮选中的要素
        highlightSelectedFeature(entity, featureType)

        // 完成选择
        finishDrawing(featureType, positions)
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}

// 高亮显示选中的要素
function highlightSelectedFeature(entity, type) {
  // 创建一个新实体来表示选中状态
  switch (type) {
    case 'point':
      featureEntity.value = props.viewer.entities.add({
        position: entity.position,
        point: {
          pixelSize: 12,
          color: Cesium.Color.YELLOW,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
        },
      })
      break
    case 'line':
      featureEntity.value = props.viewer.entities.add({
        polyline: {
          positions: entity.polyline.positions.getValue(Cesium.JulianDate.now()),
          width: entity.polyline.width ? entity.polyline.width.getValue() + 2 : 5,
          material: Cesium.Color.YELLOW.withAlpha(0.7),
          clampToGround: true,
        },
      })
      break
    case 'polygon':
      const hierarchy = entity.polygon.hierarchy.getValue(Cesium.JulianDate.now())
      featureEntity.value = props.viewer.entities.add({
        polygon: {
          hierarchy,
          material: Cesium.Color.YELLOW.withAlpha(0.3),
          outline: true,
          outlineColor: Cesium.Color.YELLOW,
          outlineWidth: 2,
          height: 0,
        },
      })
      break
  }
}

// 从屏幕坐标获取空间坐标
function getCartesianFromScreenPosition(screenPosition) {
  // 确保开启深度测试
  props.viewer.scene.globe.depthTestAgainstTerrain = true

  // 使用scene.pickPosition，它会考虑模型和地形的深度
  const cartesian = props.viewer.scene.pickPosition(screenPosition)

  // 如果直接获取失败，尝试射线法
  if (!Cesium.defined(cartesian)) {
    const ray = props.viewer.camera.getPickRay(screenPosition)
    if (ray) {
      return props.viewer.scene.globe.pick(ray, props.viewer.scene)
    }
    return null
  }

  return cartesian
}

// 创建点实体
function createPointEntity(position, label = '') {
  featureEntity.value = props.viewer.entities.add({
    position,
    point: {
      pixelSize: 10,
      color: Cesium.Color.fromCssColorString(bufferColor.value),
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
    },
    label: label
      ? {
          text: label,
          font: '14px sans-serif',
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          outlineWidth: 2,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -10),
          showBackground: true,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        }
      : undefined,
  })
}

// 创建线实体
function createLineEntity(positions) {
  featureEntity.value = props.viewer.entities.add({
    polyline: {
      positions,
      width: 3,
      material: Cesium.Color.fromCssColorString(bufferColor.value),
      clampToGround: true,
    },
  })
}

// 创建多边形实体
function createPolygonEntity(positions) {
  // 确保坐标点适合地形
  featureEntity.value = props.viewer.entities.add({
    polygon: {
      hierarchy: new Cesium.PolygonHierarchy(positions),
      material: Cesium.Color.fromCssColorString(bufferColor.value).withAlpha(0.5),
      outline: true,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
      // 使用地形高度而不是固定高度
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      height: undefined,
    },
  })
}

// 完成绘制
function finishDrawing(type, positions) {
  isDrawingMode.value = false
  hasSelectedFeature.value = true

  // 清除鼠标交互
  if (mouseHandler.value) {
    mouseHandler.value.destroy()
    mouseHandler.value = null
  }

  // 保存选中的要素数据
  selectedFeature.value = {
    type,
    positions: positions.map((pos) => {
      const cartographic = Cesium.Cartographic.fromCartesian(pos)
      return [
        Cesium.Math.toDegrees(cartographic.longitude),
        Cesium.Math.toDegrees(cartographic.latitude),
      ]
    }),
  }
}

// 取消绘制
function cancelDrawing() {
  isDrawingMode.value = false

  // 清除鼠标交互
  if (mouseHandler.value) {
    mouseHandler.value.destroy()
    mouseHandler.value = null
  }

  // 清除临时实体
  clearSelectedFeature()
}

// 清除选中的要素
function clearSelectedFeature() {
  if (featureEntity.value) {
    props.viewer.entities.remove(featureEntity.value)
    featureEntity.value = null
  }

  selectedFeature.value = null
  hasSelectedFeature.value = false
}

// 验证缓冲距离
function validateDistance() {
  const value = Number.parseFloat(bufferDistance.value)
  if (isNaN(value) || value <= 0) {
    bufferDistance.value = 1
  }
}

// 验证分段数
function validateSegments() {
  const value = Number.parseInt(bufferSegments.value)
  if (isNaN(value) || value < 8) {
    bufferSegments.value = 8
  }
  else if (value > 128) {
    bufferSegments.value = 128
  }
  else {
    bufferSegments.value = value
  }
}

// 执行缓冲区分析
async function executeBufferAnalysis() {
  try {
    if (!selectedFeature.value) {
      errorMessage.value = '请先选择要素'
      return
    }

    isCalculating.value = true
    errorMessage.value = ''

    // 添加延迟，确保加载动画有时间显示
    await new Promise(resolve => setTimeout(resolve, 50))

    // 准备GeoJSON格式的特征
    let feature = null
    const { type, positions } = selectedFeature.value

    switch (type) {
      case 'point':
        feature = turf.point(positions[0])
        break
      case 'line':
        feature = turf.lineString(positions)
        break
      case 'polygon':
        // 确保多边形坐标是闭合的
        const polygonCoords = [...positions]
        if (JSON.stringify(polygonCoords[0]) !== JSON.stringify(polygonCoords[polygonCoords.length - 1])) {
          polygonCoords.push(polygonCoords[0])
        }
        feature = turf.polygon([polygonCoords])
        break
      default:
        throw new Error('不支持的要素类型')
    }

    // 转换距离为千米并执行缓冲区分析
    const distance = getConvertedDistance()
    const options = { steps: bufferSegments.value }

    // 执行缓冲区计算
    const buffered = turf.buffer(feature, distance, options)

    // 计算面积和周长
    const area = turf.area(buffered)
    const perimeter = type === 'point'
      ? 2 * Math.PI * distance * 1000 // 点的缓冲区周长 = 2πr
      : turf.length(turf.polygonToLine(buffered)) * 1000 // 线和面的缓冲区周长

    // 设置分析结果
    analysisResult.value = {
      feature: buffered,
      area,
      perimeter,
    }
    hasBufferResult.value = true

    // 在地图上显示缓冲区
    displayBufferOnMap(buffered)
  }
  catch (error) {
    console.error('缓冲区分析失败:', error)
    errorMessage.value = `分析失败: ${error.message}`
  }
  finally {
    isCalculating.value = false
  }
}

// 在地图上显示缓冲区
function displayBufferOnMap(buffered) {
  // 移除之前的缓冲区
  if (bufferEntity.value) {
    props.viewer.entities.remove(bufferEntity.value)
  }

  // 获取缓冲区多边形坐标
  const coordinates = buffered.geometry.coordinates

  // 处理多边形坐标
  const positions = []
  // GeoJSON的坐标是[经度,纬度]格式，需要转换为Cartesian3
  coordinates[0].forEach((coord) => {
    positions.push(Cesium.Cartesian3.fromDegrees(coord[0], coord[1]))
  })

  // 创建缓冲区实体
  const color = Cesium.Color.fromCssColorString(bufferColor.value)

  bufferEntity.value = props.viewer.entities.add({
    polygon: {
      hierarchy: new Cesium.PolygonHierarchy(positions),
      material: bufferStyle.value === 'solid'
        ? color.withAlpha(0.5)
        : Cesium.Color.TRANSPARENT,
      outline: true,
      outlineColor: color,
      outlineWidth: 2,
      height: 0,
    },
  })

  // 自动缩放到缓冲区范围
  props.viewer.flyTo(bufferEntity.value, {
    duration: 1.5,
    offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-45), 0),
  })
}

// 清除分析结果
function clearAnalysis() {
  // 移除缓冲区实体
  if (bufferEntity.value) {
    props.viewer.entities.remove(bufferEntity.value)
    bufferEntity.value = null
  }

  // 重置分析结果
  analysisResult.value = null
  hasBufferResult.value = false
}

// 格式化距离
function formatDistance(meters) {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(3)} 公里`
  }
  else {
    return `${meters.toFixed(2)} 米`
  }
}

// 格式化面积
function formatArea(squareMeters) {
  if (squareMeters >= 1000000) {
    return `${(squareMeters / 1000000).toFixed(4)} 平方公里`
  }
  else {
    return `${squareMeters.toFixed(2)} 平方米`
  }
}

// 组件挂载时
onMounted(() => {
  // 初始化交互
  // 确保深度测试打开
  props.viewer.scene.globe.depthTestAgainstTerrain = true
})

// 组件卸载前
onBeforeUnmount(() => {
  // 清理资源
  if (mouseHandler.value) {
    mouseHandler.value.destroy()
  }

  clearSelectedFeature()
  clearAnalysis()
})
</script>

<style scoped>
.buffer-analysis {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 380px;
  max-width: 95vw;
  max-height: 80vh;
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
  display: flex;
  flex-direction: column;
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
  padding: 15px;
  overflow-y: auto;
  max-height: calc(80vh - 60px);
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 10px;
  color: rgba(124, 255, 203, 0.9);
}

.feature-type-selector {
  display: flex;
  gap: 8px;
  margin-bottom: 15px;
}

.type-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px 4px;
  background-color: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  color: white;
  cursor: pointer;
  transition: all 0.2s;
}

.type-btn:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.type-btn.active {
  background-color: rgba(124, 255, 203, 0.2);
  border-color: rgba(124, 255, 203, 0.5);
}

.type-icon {
  font-size: 18px;
  margin-bottom: 5px;
  font-style: normal;
}

.draw-hint {
  display: flex;
  align-items: center;
  padding: 10px;
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  margin-bottom: 15px;
}

.hint-icon {
  margin-right: 10px;
  font-style: normal;
}

.hint-text {
  flex: 1;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.hint-btn {
  background-color: rgba(255, 255, 255, 0.1);
  border: none;
  color: white;
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  margin-left: 10px;
}

.hint-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.buffer-settings {
  margin-bottom: 15px;
}

.setting-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.setting-row label {
  width: 80px;
  font-size: 14px;
}

.setting-row input[type='number'],
.setting-row select {
  flex: 1;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  padding: 8px 10px;
  font-size: 14px;
}

/* 添加下拉选项样式 */
.setting-row select option {
  background-color: #2a2a3a;
  color: white;
  padding: 8px;
}

/* 为不同浏览器提供样式支持 */
@supports (-moz-appearance: none) {
  .setting-row select option {
    background-color: #2a2a3a;
    color: white;
  }
}

@supports (-webkit-appearance: none) {
  .setting-row select option {
    background-color: #2a2a3a;
    color: white;
  }
}

.setting-row input[type='number']:disabled,
.setting-row select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.input-with-unit {
  flex: 1;
  display: flex;
  gap: 5px;
}

.input-with-unit input {
  flex: 2;
}

.input-with-unit select {
  flex: 1;
}

.color-selector {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.color-box {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  border: 2px solid transparent;
}

.color-box:hover {
  transform: scale(1.1);
}

.color-box.active {
  border-color: white;
  box-shadow: 0 0 5px rgba(255, 255, 255, 0.5);
}

.actions {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.execute-btn {
  flex: 3;
  padding: 10px;
  background: linear-gradient(135deg, #4caf50, #2e7d32);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s;
  display: flex;
  justify-content: center;
  align-items: center;
}

.execute-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #5cbf60, #3e8d42);
  transform: translateY(-1px);
}

.execute-btn:disabled {
  background: linear-gradient(135deg, #999, #777);
  cursor: not-allowed;
  opacity: 0.7;
}

.clear-btn {
  flex: 1;
  padding: 10px;
  background-color: rgba(255, 255, 255, 0.1);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
}

.clear-btn:hover:not(:disabled) {
  background-color: rgba(255, 255, 255, 0.2);
}

.clear-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 加载按钮内容样式 */
.loading-btn-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.analysis-result {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
}

.result-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 10px;
  color: rgba(124, 255, 203, 0.9);
}

.result-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 13px;
}

.result-item:last-child {
  margin-bottom: 0;
}

.error-message {
  padding: 10px;
  background-color: rgba(231, 76, 60, 0.2);
  border-left: 3px solid #e74c3c;
  color: #ffcccc;
  font-size: 13px;
  border-radius: 4px;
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

@media (max-width: 500px) {
  .buffer-analysis {
    width: 90vw;
    left: 5vw;
    right: 5vw;
  }
}
</style>

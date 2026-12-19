<template>
  <div id="data-loader" class="data-loader" :class="{ 'collapsed': collapsed }" @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave">
    <!-- 贴边时显示的标签 -->
    <div v-if="collapsed" class="collapsed-tab" @click="expand">
      <div class="tab-content">
        <i class="loader-icon">📦</i>
        <span class="tab-text">数据加载</span>
      </div>
    </div>

    <!-- 完整面板 -->
    <div v-if="!collapsed" class="panel-full">
      <div class="panel-header">
        <div class="loader-title">
          <i class="loader-icon">📦</i> 数据加载
        </div>
        <button class="panel-collapse" @click="collapse" title="贴边隐藏">
          ➤
        </button>
      </div>

      <div class="panel-content">
        <!-- 数据类型选择器 - 固定部分 -->
        <div class="data-type-tabs">
          <button v-for="type in dataTypes" :key="type.id" class="tab-btn"
            :class="[{ active: currentType === type.id }]" @click="currentType = type.id">
            {{ type.name }}
          </button>
        </div>

        <!-- 可滚动内容区域 -->
        <div class="scrollable-content">
          <!-- 根据所选类型加载对应组件 -->
          <GltfLoader v-if="currentType === 'gltf'" :viewer="viewer" @data-loaded="addLoadedData"
            @data-error="handleError" />

          <TilesLoader v-else-if="currentType === '3dtiles'" :viewer="viewer" @data-loaded="addLoadedData"
            @data-error="handleError" />

          <GeoJsonLoader v-else-if="currentType === 'geojson'" :viewer="viewer" @data-loaded="addLoadedData"
            @data-error="handleError" />

          <!-- GeoJSON数据可视化控制面板 -->
          <GeoJsonStyler v-if="selectedGeoJson" :selected-data="selectedGeoJson" :viewer="viewer"
            @style-change="handleStyleChange" @apply-style="applyGeoJsonStyle" />

          <!-- GeoJSON数据注记控制面板 -->
          <GeoJsonLabeler v-if="selectedGeoJson" :selected-data="selectedGeoJson" :viewer="viewer"
            @labels-applied="handleLabelsApplied" @labels-reset="handleLabelsReset" />

          <!-- 已加载数据列表 -->
          <div v-if="loadedData.length > 0" class="loaded-data-list">
            <div class="list-title">
              已加载数据
            </div>
            <div v-for="data in loadedData" :key="data.id" class="loaded-data-item"
              :class="[{ selected: selectedGeoJson && selectedGeoJson.id === data.id }]" @click="selectData(data)">
              <div class="data-name">
                {{ data.name }}
              </div>
              <div class="data-controls">
                <button class="control-btn" :class="{ active: data.visible }" @click.stop="toggleDataVisibility(data)">
                  <span v-if="data.visible">👁️</span>
                  <span v-else>👁️‍🗨️</span>
                </button>
                <button class="control-btn remove" @click.stop="removeData(data)">
                  ❌
                </button>
              </div>
            </div>
          </div>

          <!-- 错误信息 -->
          <div v-if="errorMessage" class="error-message">
            <div class="error-text">
              {{ errorMessage }}
            </div>
            <button class="error-close" @click="errorMessage = ''">
              ×
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import * as Cesium from 'cesium' // 添加Cesium导入
import { onBeforeUnmount, ref } from 'vue'
import GeoJsonLabeler from './GeoJsonLabeler.vue' // 添加新组件导入
import GeoJsonLoader from './GeoJsonLoader.vue'
import GeoJsonStyler from './GeoJsonStyler.vue'
import GltfLoader from './GltfLoader.vue'
import TilesLoader from './TilesLoader.vue'

const props = defineProps({
  viewer: Object,
})

// 当前选中的数据类型
const currentType = ref('gltf')
const loadedData = ref([])
const errorMessage = ref('')
const selectedGeoJson = ref(null)

// 当前样式设置
const currentStyles = ref({})

// 数据类型定义
const dataTypes = [
  { id: 'gltf', name: 'glTF模型' },
  { id: '3dtiles', name: '3D Tiles' },
  { id: 'geojson', name: 'GeoJSON' },
]
// 贴边隐藏状态
const collapsed = ref(false)
let hoverTimer = null

// 展开面板
function expand() {
  collapsed.value = false
  console.log('面板已展开')
}

// 收起面板（贴边隐藏）
function collapse() {
  collapsed.value = true
  console.log('面板已贴边隐藏')
}

// 鼠标进入事件
function onMouseEnter() {
  if (hoverTimer) {
    clearTimeout(hoverTimer)
    hoverTimer = null
  }
}

// 鼠标离开事件
function onMouseLeave() {
  // 延迟收起，避免误操作
  hoverTimer = setTimeout(() => {
    if (!collapsed.value) {
      // 可选：自动收起（根据需要启用）
      // collapse()
    }
  }, 3000) // 3秒后自动收起
}

// 添加加载的数据到列表
function addLoadedData(data) {
  loadedData.value.push(data)

  // 如果是GeoJSON数据，自动选中以便编辑样式
  if (data.type === 'geojson') {
    selectData(data)
  }
}

// 处理加载错误
function handleError(error) {
  errorMessage.value = error.message || '数据加载错误'
  console.error('数据加载错误:', errorMessage.value)
}

// 选择数据进行样式编辑
function selectData(data) {
  if (data.type === 'geojson') {
    selectedGeoJson.value = data
  }
  else {
    selectedGeoJson.value = null
  }
}

// 加载GeoJSON选择器和样式编辑器
function handleStyleChange(styles) {
  currentStyles.value = styles
  console.log('样式已更新:', styles)
}

// 应用GeoJSON样式
function applyGeoJsonStyle(styles) {
  if (!selectedGeoJson.value || !selectedGeoJson.value.entity)
    return

  // 检查是否是高级高度可视化模式
  if (styles.renderMode === 'height-advanced') {
    console.log('应用高级高度可视化模式，由GeoJsonHeightVisualizer组件处理')
    return // 由高度可视化组件直接处理
  }

  const dataSource = selectedGeoJson.value.entity

  try {
    console.log(`正在应用样式到GeoJSON数据`, styles)

    // 检查是否是高级高度可视化模式
    if (styles.renderMode === 'height-advanced') {
      console.log('应用高级高度可视化模式，由GeoJsonHeightVisualizer组件处理')
      return // 由高度可视化组件直接处理，不需要在这里处理
    }

    // 先收集所有可能的属性值，用于计算值域范围
    const propertyValues = []
    let minValue = Number.MAX_VALUE
    let maxValue = Number.MIN_VALUE

    if (styles.renderMode !== 'default') {
      dataSource.entities.values.forEach((entity) => {
        try {
          const propertyValue = entity.properties?.[styles.property]
          if (propertyValue) {
            const value = propertyValue.getValue()
            if (value !== undefined && value !== null) {
              const numValue = Number.parseFloat(value)
              if (!isNaN(numValue)) {
                propertyValues.push(numValue)
                minValue = Math.min(minValue, numValue)
                maxValue = Math.max(maxValue, numValue)
              }
            }
          }
        }
        catch (e) {
          console.warn('属性值提取失败:', e)
        }
      })
    }

    console.log(`属性 ${styles.property} 的值域范围: ${minValue} - ${maxValue}`)

    // 应用样式
    dataSource.entities.values.forEach((entity) => {
      // 获取属性值
      let propertyValue
      try {
        propertyValue = entity.properties?.[styles.property]?.getValue()
      }
      catch (e) {
        console.warn(`获取属性 ${styles.property} 失败:`, e)
      }

      // 基于渲染模式应用样式
      switch (styles.renderMode) {
        case 'property':
          // 分色渲染 - 基于属性值生成颜色
          if (propertyValue !== undefined) {
            const color = getColorFromValue(propertyValue, styles.colorScheme, minValue, maxValue)

            if (entity.polygon) {
              // 显式创建颜色材质并设置透明度
              entity.polygon.material = new Cesium.ColorMaterialProperty(color.withAlpha(styles.fillOpacity))

              // 始终设置高度为0和轮廓线
              entity.polygon.height = 0
              entity.polygon.outline = true
              entity.polygon.outlineColor = Cesium.Color.WHITE
              entity.polygon.outlineWidth = styles.outlineWidth
            }

            if (entity.polyline) {
              entity.polyline.material = new Cesium.ColorMaterialProperty(color)
              entity.polyline.width = styles.outlineWidth
              entity.polyline.clampToGround = false // 不贴合地形
            }

            if (entity.point) {
              entity.point.color = color
            }
          }
          break

        case 'height':
          // 高度可视化
          if (propertyValue !== undefined && entity.polygon) {
            // 确保数值有效
            const numValue = Number.parseFloat(propertyValue)
            if (!isNaN(numValue)) {
              const height = numValue * styles.heightScale

              // 显式设置多边形材质颜色
              const heightColor = getHeightColor(height, minValue * styles.heightScale, maxValue * styles.heightScale)
              entity.polygon.material = new Cesium.ColorMaterialProperty(
                heightColor.withAlpha(styles.fillOpacity),
              )

              // 设置多边形高度
              entity.polygon.height = 0
              entity.polygon.extrudedHeight = height > 0 ? height : 0
              entity.polygon.outline = true
              entity.polygon.outlineColor = Cesium.Color.WHITE
              entity.polygon.outlineWidth = styles.outlineWidth
            }
          }
          break

        default:
          // 默认样式 - 确保有颜色
          if (entity.polygon) {
            // 使用明确的蓝色而不是ROYALBLUE常量
            const defaultColor = Cesium.Color.fromCssColorString(`rgba(65, 105, 225, ${styles.fillOpacity || 0.6})`)
            entity.polygon.material = new Cesium.ColorMaterialProperty(defaultColor)

            // 始终设置高度和轮廓线
            entity.polygon.height = 0
            entity.polygon.extrudedHeight = undefined
            entity.polygon.outline = true
            entity.polygon.outlineColor = Cesium.Color.WHITE
            entity.polygon.outlineWidth = styles.outlineWidth
          }

          if (entity.polyline) {
            entity.polyline.material = new Cesium.ColorMaterialProperty(Cesium.Color.DODGERBLUE)
            entity.polyline.width = styles.outlineWidth
            entity.polyline.clampToGround = styles.clampToGround
          }

          if (entity.point) {
            entity.point.color = Cesium.Color.ROYALBLUE
          }
          break
      }

      // 移除注记处理代码，交由GeoJsonLabeler组件处理
    })

    console.log(`GeoJSON样式应用成功 (地形贴合: ${styles.clampToGround ? '启用' : '禁用'})`)
  }
  catch (error) {
    handleError({ message: `应用GeoJSON样式失败: ${error.message}` })
  }
}

// 根据高度生成颜色
function getHeightColor(height, minHeight, maxHeight) {
  // 归一化高度值到0-1范围
  let normalizedHeight = 0.5

  if (maxHeight !== minHeight) {
    normalizedHeight = (height - minHeight) / (maxHeight - minHeight)
  }

  // 限制范围在0-1之间
  normalizedHeight = Math.max(0, Math.min(1, normalizedHeight))

  // 颜色梯度: 蓝色->青色->黄色->红色
  if (normalizedHeight < 0.25) {
    // 蓝色 -> 青色
    const t = normalizedHeight * 4
    return Cesium.Color.fromBytes(0, Math.floor(255 * t), 255)
  }
  else if (normalizedHeight < 0.5) {
    // 青色 -> 绿色
    const t = (normalizedHeight - 0.25) * 4
    return Cesium.Color.fromBytes(0, 255, Math.floor(255 * (1 - t)))
  }
  else if (normalizedHeight < 0.75) {
    // 绿色 -> 黄色
    const t = (normalizedHeight - 0.5) * 4
    return Cesium.Color.fromBytes(Math.floor(255 * t), 255, 0)
  }
  else {
    // 黄色 -> 红色
    const t = (normalizedHeight - 0.75) * 4
    return Cesium.Color.fromBytes(255, Math.floor(255 * (1 - t)), 0)
  }
}

// 更新颜色映射函数，增加对值域范围的支持
function getColorFromValue(value, colorScheme = 'rainbow', minValue = 0, maxValue = 100) {
  try {
    // 不同颜色方案的颜色数组
    const colorMaps = {
      rainbow: [
        '#FF0000',
        '#FFA500',
        '#FFFF00',
        '#00FF00',
        '#0000FF',
        '#4B0082',
        '#EE82EE',
      ],
      terrain: [
        '#006400',
        '#228B22',
        '#ADFF2F',
        '#FFD700',
        '#CD853F',
        '#A0522D',
        '#FFFFFF',
      ],
      population: [
        '#0C2C84',
        '#225EA8',
        '#1D91C0',
        '#41B6C4',
        '#7FCDBB',
        '#C7E9B4',
        '#FFFFCC',
      ],
      temperature: [
        '#053061',
        '#2166AC',
        '#4393C3',
        '#92C5DE',
        '#D1E5F0',
        '#FDDBC7',
        '#F4A582',
        '#D6604D',
        '#B2182B',
        '#67001F',
      ],
    }

    const colors = colorMaps[colorScheme] || colorMaps.rainbow

    // 处理数字值
    const numValue = Number.parseFloat(value)
    if (!isNaN(numValue)) {
      // 将数值映射到颜色索引
      let normalizedValue
      if (maxValue === minValue) {
        normalizedValue = 0.5
      }
      else {
        // 归一化到0-1范围
        normalizedValue = (numValue - minValue) / (maxValue - minValue)
        normalizedValue = Math.max(0, Math.min(1, normalizedValue))
      }

      // 将0-1映射到颜色索引
      const index = Math.floor(normalizedValue * (colors.length - 1))
      const color = Cesium.Color.fromCssColorString(colors[index])

      console.log(`数值${numValue} → 归一化值${normalizedValue.toFixed(2)} → 索引${index} → 颜色${colors[index]}`)
      return color
    }
    else {
      // 字符串类型的处理保持不变
      let hash = 0
      for (let i = 0; i < value.toString().length; i++) {
        hash = value.toString().charCodeAt(i) + ((hash << 5) - hash)
      }

      const index = Math.abs(hash) % colors.length
      const color = Cesium.Color.fromCssColorString(colors[index])

      return color
    }
  }
  catch (e) {
    console.error('颜色生成错误:', e)
    return Cesium.Color.CORNFLOWERBLUE
  }
}

// 切换数据可见性
function toggleDataVisibility(data) {
  const { entity, type, isPrimitive } = data

  if (!entity)
    return

  // 根据数据类型切换可见性
  if (isPrimitive) {
    // Primitive的显示切换
    entity.show = !entity.show
  }
  else {
    switch (type) {
      case 'gltf':
        entity.show = !entity.show
        break

      case '3dtiles':
        entity.show = !entity.show
        break

      case 'geojson':
        entity.show = !entity.show
        break

      default:
        return
    }
  }

  // 更新状态
  data.visible = !data.visible
}

// 移除数据
function removeData(data) {
  try {
    const { entity, type, isPrimitive } = data

    // 根据数据类型进行移除
    if (isPrimitive) {
      props.viewer.scene.primitives.remove(entity)
    }
    else {
      switch (type) {
        case 'gltf':
          props.viewer.entities.remove(entity)
          break

        case '3dtiles':
          props.viewer.scene.primitives.remove(entity)
          break

        case 'geojson':
          props.viewer.dataSources.remove(entity)
          break

        default:
          break
      }
    }

    // 从列表中移除
    loadedData.value = loadedData.value.filter(item => item.id !== data.id)
    console.log(`已移除: ${data.name}`)

    // 如果被移除的是当前选中的GeoJSON，重置选中状态
    if (selectedGeoJson.value && selectedGeoJson.value.id === data.id) {
      selectedGeoJson.value = null
    }
  }
  catch (error) {
    console.error(`移除数据失败: ${error.message}`)
  }
}

// 处理标签应用
function handleLabelsApplied(data) {
  console.log(`已应用标签到数据: ${data.dataId}, 共 ${data.count} 个标签`)

  // 确保注记可见性
  if (selectedGeoJson.value && selectedGeoJson.value.id === data.dataId) {
    const dataSource = selectedGeoJson.value.entity

    // 强制刷新所有标签的可见性
    if (dataSource && dataSource.entities) {
      dataSource.entities.values.forEach((entity) => {
        if (entity.label) {
          // 重新设置show属性以确保可见性
          entity.label.show = true
        }
      })

      // 主动请求场景重绘 - 使用props.viewer而不是viewer
      if (props.viewer) {
        props.viewer.scene.requestRender()

        // 如果标签仍然不显示，尝试缩放到整个数据范围以确保可见
        setTimeout(() => {
          try {
            // 使用更合适的视角
            props.viewer.zoomTo(dataSource, new Cesium.HeadingPitchRange(0, -Math.PI / 4, 0))
          }
          catch (e) {
            console.warn('自动缩放到数据范围失败:', e)
          }
        }, 200)
      }
    }
  }
}

// 处理标签重置
function handleLabelsReset(data) {
  console.log(`已重置数据 ${data.dataId} 的标签`)
}

// 组件销毁前清理资源
onBeforeUnmount(() => {
  if (hoverTimer) {
    clearTimeout(hoverTimer)
  }

  // 清理所有加载的数据
  loadedData.value.forEach((data) => {
    try {
      removeData(data)
    }
    catch (e) {
      console.warn(`清理数据失败: ${e.message}`)
    }
  })
})
</script>

<style scoped>
.data-loader {
  position: fixed;
  right: 0px;
  z-index: 1000;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* 贴边隐藏状态 */
.data-loader.collapsed {
  /* 贴边时向右移动，只露出标签 */
  right: 35px;
  /* top: 50px; */
  /* 面板宽度320px - 标签宽度35px = 285px */
}

/* 贴边时显示的标签 */
.collapsed-tab {
  position: fixed;
  right: 0;
  /* 固定在面板左侧 */
  /* top: 50%; */
  /* transform: translateY(-50%); */
  width: 35px;
  height: 100px;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.95), rgba(25, 26, 38, 0.93));
  border-radius: 8px 0 0 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: -4px 0 12px rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-right: none;
  backdrop-filter: blur(6px);
  transition: all 0.3s ease;
}

.collapsed-tab:hover {
  right: 5px;
  background: linear-gradient(135deg, rgba(124, 255, 203, 0.2), rgba(30, 31, 48, 0.95));
  box-shadow: -6px 0 16px rgba(0, 0, 0, 0.4);
}

.tab-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: white;
  font-size: 12px;
}

.tab-text {
  writing-mode: vertical-rl;
  text-orientation: mixed;
  font-weight: 500;
  letter-spacing: 2px;
}

/* 完整面板样式 */
.panel-full {
  width: 320px;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border-radius: 10px;
  padding: 5px;
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.4),
    0 2px 4px rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(6px);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.1);
  max-height: 85vh;
  /* 限制最大高度 */
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding-bottom: 2px;
  border-bottom: 1px solid rgba(124, 255, 203, 0.3);
  cursor: move;
  user-select: none;
}

.loader-title {
  font-size: 15px;
  font-weight: 500;
  display: flex;
  align-items: center;
}

.loader-icon {
  margin-right: 6px;
  font-style: normal;
}

/* 收起按钮样式 */
.panel-collapse {
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.8);
  font-size: 12px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.panel-collapse:hover {
  color: white;
  background-color: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.4);
  transform: translateX(2px);
}

.panel-content {
  display: flex;
  flex-direction: column;
  height: auto;
}

.data-type-tabs {
  display: flex;
  margin-bottom: 3px;
  border-radius: 6px;
  overflow: hidden;
  background-color: rgba(255, 255, 255, 0.05);
  position: sticky;
  top: 0;
  z-index: 10;
}

.tab-btn {
  flex: 1;
  padding: 8px 4px;
  background: none;
  border: none;
  color: white;
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
  transition: all 0.2s;
}

.tab-btn:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.tab-btn.active {
  background-color: rgba(124, 255, 203, 0.2);
  color: #7cffcb;
}

/* 可滚动内容区域 */
.scrollable-content {
  max-height: 70vh;
  /* 调整最大高度 */
  overflow-y: auto;
  padding-right: 5px;
  padding-left: 5px;
  scrollbar-width: thin;
  scrollbar-color: rgba(124, 255, 203, 0.3) rgba(30, 31, 48, 0.5);
}

/* 滚动条美化 - WebKit (Chrome, Safari, Edge等) */
.scrollable-content::-webkit-scrollbar {
  width: 6px;
}

.scrollable-content::-webkit-scrollbar-track {
  background: rgba(30, 31, 48, 0.5);
  border-radius: 3px;
}

.scrollable-content::-webkit-scrollbar-thumb {
  background-color: rgba(124, 255, 203, 0.3);
  border-radius: 3px;
}

.scrollable-content::-webkit-scrollbar-thumb:hover {
  background-color: rgba(124, 255, 203, 0.5);
}

.list-title {
  font-size: 13px;
  font-weight: 500;
  margin: 10px 0;
  padding-bottom: 2px;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.8);
}

.loaded-data-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px;
  border-radius: 6px;
  background-color: rgba(255, 255, 255, 0.07);
  margin-bottom: 6px;
  transition: all 0.2s;
  cursor: pointer;
}

.loaded-data-item:hover {
  background-color: rgba(255, 255, 255, 0.12);
}

.loaded-data-item.selected {
  border: 1px solid rgba(124, 255, 203, 0.5);
  background-color: rgba(124, 255, 203, 0.1);
}

.data-name {
  font-size: 12px;
  font-weight: 500;
  padding-right: 8px;
}

.data-controls {
  display: flex;
  gap: 4px;
}

.control-btn {
  background: none;
  border: none;
  width: 26px;
  height: 26px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s;
  background-color: rgba(255, 255, 255, 0.1);
}

.control-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.control-btn.active {
  color: #7cffcb;
}

.control-btn.remove:hover {
  background-color: rgba(255, 99, 71, 0.7);
}

/* 错误消息样式 */
.error-message {
  margin-top: 10px;
  padding: 8px 10px;
  background-color: rgba(255, 80, 80, 0.2);
  border-left: 3px solid #ff5050;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.error-text {
  font-size: 12px;
  color: #ffcccc;
  flex: 1;
}

.error-close {
  background: none;
  border: none;
  color: #ffcccc;
  font-size: 16px;
  cursor: pointer;
  padding: 0;
  margin-left: 8px;
}

/* 响应式适配 */
@media (max-width: 768px) {
  .data-loader {
    top: 15px;
    right: 15px;
  }

  .panel-full {
    width: 300px;
    max-height: 80vh;
  }

  .data-loader.collapsed {
    right: -265px;
    /* 调整小屏幕下的隐藏距离 */
  }
}

/* 超小屏幕适配 */
@media (max-width: 480px) {
  .data-loader {
    top: 10px;
    right: 10px;
  }

  .panel-full {
    width: calc(100vw - 20px);
    max-width: 280px;
  }

  .collapsed-tab {
    width: 30px;
    height: 80px;
  }

  .data-loader.collapsed {
    right: -250px;
    /* 调整超小屏幕下的隐藏距离 */
  }
}
</style>
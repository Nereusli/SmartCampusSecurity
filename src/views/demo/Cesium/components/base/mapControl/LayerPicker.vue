<template>
  <div class="layer-control-container">
    <!-- 图层控制面板 -->
    <n-popover
      trigger="click" placement="right-start" :show="showLayerControl"
      :width="320" :raw="true" class="custom-dark-popover" @update:show="showLayerControl = $event"
    >
      <template #trigger>
        <button class="layer-control-button" @click="toggleLayerControl">
          <n-icon size="20">
            <LayersOutline />
          </n-icon>
          <span class="button-text">图层</span>
        </button>
      </template>

      <!-- 图层控制面板内容 -->
      <div class="layer-control-panel">
        <div class="panel-header">
          <div class="panel-icon">
            🌍
          </div>
          <div class="panel-title">
            图层控制面板
          </div>
        </div>
        <n-space vertical class="panel-content">
          <!-- 影像图层选择 -->
          <div class="layer-section">
            <div class="section-title">
              影像图层
            </div>
            <div class="option-container">
              <n-select
                v-model:value="selectedImagery" :options="imageryOptions"
                @update:value="changeImageryLayer"
              />
            </div>
          </div> <!-- 地形图层选择 -->
          <div class="layer-section">
            <div class="section-title">
              地形图层
            </div>
            <div class="option-container">
              <n-select
                v-model:value="selectedTerrain" :options="terrainOptions"
                :disabled="!terrainEnabled" @update:value="changeTerrainProvider"
              />
              <n-checkbox v-model:checked="terrainEnabled" class="mt-2" @update:checked="toggleTerrain">
                启用地形
              </n-checkbox>
            </div>
          </div> <!-- 附加图层选择 -->
          <div class="layer-section">
            <div class="section-title">
              附加图层
            </div>
            <div class="option-container">
              <div class="layer-toggles">
                <div class="layer-toggle">
                  <n-checkbox
                    v-model:checked="annotationLayerEnabled"
                    @update:checked="toggleAnnotationLayer"
                  >
                    天地图注记
                  </n-checkbox>
                </div>
                <div class="layer-toggle">
                  <n-checkbox
                    v-model:checked="boundaryLayerEnabled"
                    @update:checked="toggleBoundaryLayer"
                  >
                    国界线
                  </n-checkbox>
                </div>
              </div>
            </div>
          </div> <!-- 视图模式选择 -->
          <div class="layer-section">
            <div class="section-title">
              视图模式
            </div>
            <div class="option-container">
              <div class="view-mode-buttons">
                <button
                  class="view-mode-btn" :class="{ active: sceneMode === '3D' }"
                  title="三维" @click="changeSceneMode('3D')"
                >
                  <n-icon>
                    <GlobeOutline />
                  </n-icon>
                  <span>3D</span>
                </button>
                <button
                  class="view-mode-btn" :class="{ active: sceneMode === '2D' }"
                  title="二维" @click="changeSceneMode('2D')"
                >
                  <n-icon>
                    <Scan />
                  </n-icon>
                  <span>2D</span>
                </button>
                <button
                  class="view-mode-btn" :class="{ active: sceneMode === 'columbus' }"
                  title="哥伦布视图" @click="changeSceneMode('columbus')"
                >
                  <n-icon>
                    <MapOutline />
                  </n-icon>
                  <span>2.5D</span>
                </button>
              </div>
            </div>
          </div>
        </n-space>
      </div>
    </n-popover>
  </div>
</template>

<script setup>
import { GlobeOutline, LayersOutline, MapOutline, Scan } from '@vicons/ionicons5'
import * as Cesium from 'cesium'
import { darkTheme, useMessage } from 'naive-ui'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  viewer: {
    type: Object,
    required: true,
  },
  imageryProviderViewModels: {
    type: Array,
    default: () => [],
  },
  terrainProviderViewModels: {
    type: Array,
    default: () => [],
  },
})
import.meta.env.VITE_TDT_KEY
// import { fixPopoverStyles } from './FixPopoverStyles';

// 创建一个消息服务
let message = {
  success: msg => console.log('成功:', msg),
  error: msg => console.error('错误:', msg),
}

// 创建一个合成事件，在组件挂载后尝试获取message实例
onMounted(() => {
  try {
    const messageInstance = useMessage()
    if (messageInstance) {
      message = messageInstance
    }
  }
  catch (error) {
    console.warn('无法获取Naive UI消息服务，将使用回退方法', error)
  }
})

// 控制面板显示状态
const showLayerControl = ref(false)

// 应用样式修复
const styleCleanup = null

// 当前选中的图层
const selectedImagery = ref('天地图')
const selectedTerrain = ref('Cesium ion地形')
const sceneMode = ref('3D')

// 图层启用状态
const terrainEnabled = ref(false)
const annotationLayerEnabled = ref(false)
const boundaryLayerEnabled = ref(false)

// 保存图层引用
const annotationLayer = ref(null)
const boundaryLayer = ref(null)

// 为n-select组件准备选项
const imageryOptions = ref([])
const terrainOptions = ref([])

// 切换图层控制面板显示
function toggleLayerControl() {
  showLayerControl.value = !showLayerControl.value
}
// 设置天地图密钥
const token = import.meta.env.VITE_TDT_KEY

// 更改影像图层
async function changeImageryLayer(value) {
  if (!props.viewer)
    return

  try {
    // 移除现有的图层
    let tempLayerNum = 0
    if (annotationLayerEnabled.value) {
      tempLayerNum++
    }
    if (boundaryLayerEnabled.value) {
      tempLayerNum++
    }
    while (props.viewer.imageryLayers.length > tempLayerNum) {
      props.viewer.imageryLayers.remove(props.viewer.imageryLayers.get(0), false)
    }
    console.log('当前影像图层数量:', props.viewer.imageryLayers.length, '临时图层数量:', tempLayerNum)

    console.log('当前影像图层:', value)
    // 根据图层名称直接创建对应的提供者，而不是调用creationFunction
    let newProvider
    switch (value) {
      case '天地图':
        console.log('切换到天地图影像图层')
        newProvider = new Cesium.UrlTemplateImageryProvider({
          url: `https://t{s}.tianditu.gov.cn/DataServer?T=img_w&x={x}&y={y}&l={z}&tk=${token}`,
          minimumLevel: 0,
          subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
          tilingScheme: new Cesium.WebMercatorTilingScheme(),
          maximumLevel: 18,
        })
        break
      case '高德地图':
        newProvider = new Cesium.UrlTemplateImageryProvider({
          url: 'http://webst01.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}',
          minimumLevel: 0,
          maximumLevel: 20,
          tilingScheme: new Cesium.WebMercatorTilingScheme(), // 明确指定瓦片方案
        })
        break
      case 'ArcGIS影像':
        // 使用await处理Promise
        newProvider = await Cesium.ArcGisMapServerImageryProvider.fromUrl(
          'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer',
        )
        break
      case 'Google地图':
        newProvider = new Cesium.UrlTemplateImageryProvider({
          url: 'https://mt{s}.google.com/vt/lyrs=s&hl=zh-CN&x={x}&y={y}&z={z}',
          subdomains: ['0', '1', '2', '3'],
          minimumLevel: 1,
          maximumLevel: 20,
          tilingScheme: new Cesium.WebMercatorTilingScheme(), // 明确指定瓦片方案
        })
        break
      case 'OSM地图':
        newProvider = new Cesium.OpenStreetMapImageryProvider({
          url: 'https://a.tile.openstreetmap.org/', // 修改为完整URL
          tilingScheme: new Cesium.WebMercatorTilingScheme(), // 明确指定瓦片方案
        })
        break
      default:
        // 默认使用天地图
        newProvider = new Cesium.UrlTemplateImageryProvider({
          url: `https://t{s}.tianditu.gov.cn/DataServer?T=img_w&x={x}&y={y}&l={z}&tk=${token}`,
          minimumLevel: 0,
          subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
          tilingScheme: new Cesium.WebMercatorTilingScheme(),
          maximumLevel: 18,
        })
    }

    // 添加到图层集合的底部
    props.viewer.imageryLayers.addImageryProvider(newProvider, 0)
    message.success(`已切换到${value}影像图层`)
  }
  catch (error) {
    console.error('更改影像图层失败:', error)
    message.error('更改影像图层失败')
  }
}

// 更改地形提供者
async function changeTerrainProvider(value) {
  if (!props.viewer)
    return

  try {
    // 根据地形名称直接创建对应的提供者，而不是调用creationFunction
    let terrainProvider
    switch (value) {
      case 'ArcGIS地形':
        terrainProvider = await Cesium.ArcGISTiledElevationTerrainProvider.fromUrl(
          'https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer',
        )
        break
      case 'Cesium ion地形':
        terrainProvider = await Cesium.createWorldTerrainAsync({
          requestWaterMask: true,
          requestVertexNormals: true,
        })
        break
      case '天地图地形':
        var terrainUrls = []
        var token = import.meta.env.VITE_TDT_KEY
        var tdtUrl = 'https://t{s}.tianditu.gov.cn/'
        var subdomains = ['0', '1', '2', '3', '4', '5', '6', '7']
        for (let i = 0; i < subdomains.length; i++) {
          const url = `${tdtUrl.replace('{s}', subdomains[i])}mapservice/swdx?T=elv_c&tk=${token}`
          terrainUrls.push(url)
        }
        terrainProvider = await Cesium.createWorldTerrainAsync({
          url: terrainUrls,
          requestVertexNormals: true,
          requestWaterMask: true,
        })
        break
      default:
        // 默认使用Cesium ion地形
        terrainProvider = await Cesium.createWorldTerrainAsync({
          requestWaterMask: true,
          requestVertexNormals: true,
        })
    }

    // 设置地形提供者
    props.viewer.terrainProvider = terrainProvider

    // 如果地形被禁用，需要重新禁用
    if (!terrainEnabled.value) {
      props.viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider()
    }

    message.success(`已切换到${value}地形图层`)
  }
  catch (error) {
    console.error('更改地形图层失败:', error)
    message.error('更改地形图层失败')
  }
}

// 切换地形启用状态
async function toggleTerrain(enabled) {
  if (!props.viewer)
    return

  try {
    if (enabled) {
      // 重新应用选择的地形
      await changeTerrainProvider(selectedTerrain.value) // 调用上面修改过的函数
      message.success('已启用地形')
      terrainOptions.value.disabled = false
    }
    else {
      // 使用椭球体地形（平坦地形）
      props.viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider()
      message.success('已禁用地形')
      terrainOptions.value.disabled = true
    }
  }
  catch (error) {
    console.error('切换地形状态失败:', error)
    message.error('切换地形状态失败')
  }
}

// 切换注记图层
function toggleAnnotationLayer(enabled) {
  if (!props.viewer)
    return

  try {
    // 查找注记图层
    if (annotationLayer.value) {
      annotationLayer.value.show = enabled
    }
    else if (enabled) {
      // 如果没有引用但需要启用，重新添加
      annotationLayer.value = props.viewer.imageryLayers.addImageryProvider(
        new Cesium.UrlTemplateImageryProvider({
          url: `https://t{s}.tianditu.gov.cn/DataServer?T=cia_w&x={x}&y={y}&l={z}&tk=${token}`,
          subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
          tilingScheme: new Cesium.WebMercatorTilingScheme(),
          maximumLevel: 18,
        }),
        props.viewer.imageryLayers.length, // 插入到最顶层
      )
      annotationLayerEnabled.value = true // 更新状态
    }
    if (!enabled) {
      annotationLayer.value = null // 清除引用
      annotationLayerEnabled.value = false // 更新状态
    }

    message.success(`已${enabled ? '启用' : '禁用'}天地图注记图层`)
  }
  catch (error) {
    console.error('切换注记图层失败:', error)
    message.error('切换注记图层失败')
  }
}

// 切换国界线图层
function toggleBoundaryLayer(enabled) {
  if (!props.viewer)
    return

  try {
    // 查找国界线图层
    if (boundaryLayer.value) {
      boundaryLayer.value.show = enabled
    }
    else if (enabled) {
      // 如果没有引用但需要启用，重新添加
      boundaryLayer.value = props.viewer.imageryLayers.addImageryProvider(
        new Cesium.UrlTemplateImageryProvider({
          url: `https://t{s}.tianditu.gov.cn/DataServer?T=ibo_w&x={x}&y={y}&l={z}&tk=${token}`,
          subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
          tilingScheme: new Cesium.WebMercatorTilingScheme(),
          maximumLevel: 18,
        }),
        props.viewer.imageryLayers.length, // 插入到最顶层
      )
      boundaryLayerEnabled.value = true // 更新状态
    }
    if (!enabled) {
      boundaryLayer.value = null // 清除引用
      boundaryLayerEnabled.value = false // 更新状态
    }

    message.success(`已${enabled ? '启用' : '禁用'}国界线图层`)
  }
  catch (error) {
    console.error('切换国界线图层失败:', error)
    message.error('切换国界线图层失败')
  }
}

// 更改场景模式
function changeSceneMode(value) {
  if (!props.viewer)
    return

  try {
    let mode
    switch (value) {
      case '2D':
        mode = Cesium.SceneMode.SCENE2D
        props.viewer.scene.morphTo2D(2)
        break
      case 'columbus':
        mode = Cesium.SceneMode.COLUMBUS_VIEW
        props.viewer.scene.morphToColumbusView(2)
        break
      case '3D':
      default:
        mode = Cesium.SceneMode.SCENE3D
        props.viewer.scene.morphTo3D(2)
        break
    }
    sceneMode.value = value // 更新场景模式状态
    message.success(`已切换到${value}模式`)
  }
  catch (error) {
    console.error('更改场景模式失败:', error)
    message.error('更改场景模式失败')
  }
}

// 组件初始化时设置
onMounted(() => {
  // 应用popover样式修复
  // styleCleanup = fixPopoverStyles();

  // 初始化选项数组
  imageryOptions.value = [
    { label: '天地图', value: '天地图' },
    { label: '高德地图', value: '高德地图' },
    { label: 'ArcGIS影像', value: 'ArcGIS影像' },
    { label: 'Google地图', value: 'Google地图' },
    { label: 'OSM地图', value: 'OSM地图' },
  ]

  terrainOptions.value = [
    { label: 'ArcGIS地形', value: 'ArcGIS地形' },
    { label: 'Cesium ion地形', value: 'Cesium ion地形' },
    { label: '天地图地形', value: '天地图地形' },
  ]

  // 初始化选中的图层
  if (props.imageryProviderViewModels.length > 0) {
    selectedImagery.value = props.imageryProviderViewModels[0].name
  }

  if (props.terrainProviderViewModels.length > 0) {
    selectedTerrain.value = props.terrainProviderViewModels[0].name
  }

  // 确保注记、国界图层初始状态为关闭
  annotationLayerEnabled.value = false
  boundaryLayer.value = false
  // 保存注记和国界线图层引用
  if (props.viewer && props.viewer.imageryLayers.length >= 2) {
    annotationLayer.value = props.viewer.imageryLayers.get(props.viewer.imageryLayers.length - 2)
    boundaryLayer.value = props.viewer.imageryLayers.get(props.viewer.imageryLayers.length - 1)
  }

  // 组件加载完成后调用一次toggleAnnotationLayer以应用初始状态
  nextTick(() => {
    if (annotationLayer.value) {
      annotationLayer.value.show = false
    }
    if (boundaryLayer.value) {
      boundaryLayer.value.show = false
    }
  })
})

// 组件卸载前清理样式
onBeforeUnmount(() => {
  if (styleCleanup) {
    styleCleanup.cleanup()
  }
})

// 导出组件方法
defineExpose({
  changeImageryLayer,
  changeTerrainProvider,
  toggleTerrain,
  toggleAnnotationLayer,
  toggleBoundaryLayer,
  changeSceneMode,
})
</script>

<style scoped>
/* 控制按钮样式 */
.layer-control-container {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 1000;
}

.layer-control-button {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border: none;
  border-radius: 8px;
  box-shadow:
    0 4px 12px rgba(0, 0, 0, 0.3),
    0 0 0 1px rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(4px);
  color: white;
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.3s;
}

.layer-control-button:hover {
  background: linear-gradient(135deg, rgba(40, 41, 58, 0.94), rgba(35, 36, 48, 0.92));
  box-shadow:
    0 4px 15px rgba(0, 0, 0, 0.4),
    0 0 0 1px rgba(124, 255, 203, 0.3);
}

.button-text {
  margin-left: 6px;
  font-size: 12px;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

/* 面板整体样式 */
.layer-control-panel {
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border-radius: 12px;
  overflow: hidden;
  color: rgb(255, 255, 255, 1);
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

.panel-header {
  display: flex;
  align-items: center;
  padding: 12px 15px;
  background-color: rgba(0, 0, 0, 0.2);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.panel-icon {
  font-size: 16px;
  margin-right: 10px;
}

.panel-title {
  font-size: 14px;
  font-weight: 600;
}

.panel-content {
  padding: 15px;
  max-height: 60vh;
  overflow-y: auto;
}

/* 各部分样式 */
.layer-section {
  margin-bottom: 15px;
}

.section-title {
  font-size: 13px;
  color: rgba(124, 255, 203, 0.9);
  margin-bottom: 10px;
  padding-bottom: 4px;
  border-bottom: 1px dashed rgba(124, 255, 203, 0.3);
  font-weight: 500;
}

.option-container {
  margin-bottom: 10px;
}

/* 图层切换项样式 */
.layer-toggles {
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: white;
}

.layer-toggle {
  padding: 8px 10px;
  background-color: rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  transition: all 0.3s;
  color: white;
}

.layer-toggle:hover {
  background-color: rgba(255, 255, 255, 0.12);
}

/* 视图模式按钮样式 */
.view-mode-buttons {
  display: flex;
  gap: 8px;
}

.view-mode-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 10px;
  border: none;
  background: rgba(255, 255, 255, 0.08);
  color: white;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s;
}

.view-mode-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}

.view-mode-btn.active {
  background: rgba(124, 255, 203, 0.15);
  box-shadow: 0 0 0 1px rgba(124, 255, 203, 0.5);
}

.view-mode-btn span {
  margin-top: 4px;
  font-size: 12px;
}

.mt-2 {
  margin-top: 8px;
  color: white;
}

/* 复选框文本 */
.layer-control-panel :deep(.n-checkbox) {
  --n-text-color: white !important;
}

/* 滚动条 */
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
</style>

<template>
  <n-config-provider>
    <n-message-provider>
      <div id="cesiumContainer">
        <div class="ui-controls">
          <!-- <button class="reset-positions-btn" @click="resetComponentPositions"> -->
          <!-- 重置面板位置 -->
          <!-- </button> -->
        </div>

        <!-- 核心组件 -->
        <!-- <MapControlPanel :viewer="viewerRef" /> -->
        <CoordinateDisplay :viewer="viewerRef" />
        <!-- <ViewModeSwitcher :viewer="viewerRef" /> -->
        <DataLoader :viewer="viewerRef" />
        <LayerPicker id="layer-picker" :viewer="viewerRef" />

        <!-- 分析工具箱 -->
        <Toolbar v-model:tool-states="toolStates" @tool-change="handleToolChange" />

        <!-- 分析组件（根据工具栏选择显示） -->
        <PlaceSearch v-if="toolStates.showPlaceSearch" :viewer="viewerRef"
          @close="toolStates.showPlaceSearch = false" />
        <RouteAnalysis v-if="toolStates.showRouteAnalysis" :viewer="viewerRef"
          @close="toolStates.showRouteAnalysis = false" />

        <BufferAnalysis v-if="toolStates.showBufferAnalysis" :viewer="viewerRef"
          @close="toolStates.showBufferAnalysis = false" />

        <ViewshedAnalysis v-if="toolStates.showViewshedAnalysis" :viewer="viewerRef"
          @close="toolStates.showViewshedAnalysis = false" />
        <ViewshedPanelPlus v-if="toolStates.showViewshedAnalysisPlus" :viewer="viewerRef"
          @close="toolStates.showViewshedAnalysisPlus = false" />

        <!-- 增强可视域分析组件 -->
        <EnhancedViewshedAnalysis v-if="toolStates.showEnhancedViewshed" :viewer="viewerRef"
          @close="toolStates.showEnhancedViewshed = false" />

        <SunlightShadowAnalysis v-if="toolStates.showSunlightShadowAnalysis" :viewer="viewerRef"
          @close="toolStates.showSunlightShadowAnalysis = false" />

        <LineOfSightAnalysis v-if="toolStates.showLineOfSightAnalysis" :viewer="viewerRef"
          @close="toolStates.showLineOfSightAnalysis = false" />
        <FloodAnalysis v-if="toolStates.showFloodAnalysis" :viewer="viewerRef"
          @close="toolStates.showFloodAnalysis = false" />

        <SlopeAnalysis v-if="toolStates.showSlopeAnalysis" :viewer="viewerRef"
          @close="toolStates.showSlopeAnalysis = false" />

        <SunlightShadowAnalysis v-if="toolStates.showSunlightShadowAnalysis" :viewer="viewerRef"
          @close="toolStates.showSunlightShadowAnalysis = false" />

        <SkylineAnalysis v-if="toolStates.showSkylineAnalysis" :viewer="viewerRef"
          @close="toolStates.showSkylineAnalysis = false" />

        <weatherControl v-if="toolStates.showWeatherControl" :viewer="viewerRef"
          @close="toolStates.showWeatherControl = false" />

        <!-- 添加天气效果Plus组件 -->
        <WeatherEffectsPlus v-if="toolStates.showWeatherEffectsPlus" :viewer="viewerRef"
          @close="toolStates.showWeatherEffectsPlus = false" />

        <!-- 添加地形剖面图分析组件 -->
        <TerrainProfilerPanel v-if="toolStates.showTerrainProfiler" :viewer="viewerRef"
          @close="toolStates.showTerrainProfiler = false" />

        <!-- 添加摄像头监控管理组件 -->
        <CameraMonitor v-if="toolStates.showCameraMonitor" :viewer="viewerRef"
          @close="toolStates.showCameraMonitor = false" />

        <!-- 添加逃逸路径追踪组件 -->
        <RouteAnalysisPanel v-if="toolStates.showEscapeRouteAnalysis" :viewer="viewerRef" :analysis-state="{ active: toolStates.showEscapeRouteAnalysis }"
          @close="toolStates.showEscapeRouteAnalysis = false" />

        <!-- 新增：视频透射组件 -->
        <VideoProjection v-if="toolStates.showVideoProjection" :viewer="viewerRef"
          @close="toolStates.showVideoProjection = false" />

        <!-- 新增：校园分区组件 -->
        <CampusZoning v-if="toolStates.showCampusZoning" :viewer="viewerRef"
          @close="toolStates.showCampusZoning = false" />

        <!-- 新增：校园游览组件 -->
        <Campustours v-if="toolStates.showCampusTours" :viewer="viewerRef"
          @close="toolStates.showCampusTours = false" />

        <!-- 添加校园安全巡航组件 -->
        <DronePatrol v-if="toolStates.showDronePatrol" :viewer="viewerRef"
          @close="toolStates.showDronePatrol = false" />

        <!-- 添加应急响应组件 -->
        <Contingency v-if="toolStates.showContingency" :viewer="viewerRef"
          @close="toolStates.showContingency = false" />
        
        <!-- UI 环境检查组件 -->
        <!-- <UIEnvChecker /> -->
      </div>
    </n-message-provider>
  </n-config-provider>
</template>

<script setup>

import * as Cesium from 'cesium'
const CUG_COORDINATES = {
  longitude: 114.61315,
  latitude: 30.457571,
  height: 2500 // 高度可以根据实际需要调整
}

// 🌏 设置默认视图矩形（以CUG为中心的合理范围）
Cesium.Camera.DEFAULT_VIEW_RECTANGLE = Cesium.Rectangle.fromDegrees(
  CUG_COORDINATES.longitude,  // 西边界
  CUG_COORDINATES.latitude ,  // 南边界
  CUG_COORDINATES.longitude , // 东边界
  CUG_COORDINATES.latitude+0.005    // 北边界
);

Cesium.Camera.DEFAULT_VIEW_FACTOR = 0.0002; // 控制默认高度

import BufferAnalysis from '@/views/demo/Cesium/components/analysis/BufferAnalysis.vue'
import FloodAnalysis from '@/views/demo/Cesium/components/analysis/FloodAnalysis.vue'
import LineOfSightAnalysis from '@/views/demo/Cesium/components/analysis/LineOfSightAnalysis.vue'
// 分析组件导入
import RouteAnalysis from '@/views/demo/Cesium/components/analysis/RouteAnalysis.vue'
import SkylineAnalysis from '@/views/demo/Cesium/components/analysis/SkylineAnalysis.vue'
import SlopeAnalysis from '@/views/demo/Cesium/components/analysis/SlopeAnalysis.vue'
import SunlightShadowAnalysis from '@/views/demo/Cesium/components/analysis/SunlightShadowAnalysis.vue'

import TerrainProfilerPanel from '@/views/demo/Cesium/components/analysis/TerrainProfilerPanel.vue'
import Toolbar from '@/views/demo/Cesium/components/analysis/Toolbar.vue'
import EnhancedViewshedAnalysis from '@/views/demo/Cesium/components/analysis/Viewshed/EnhancedViewshedAnalysis.vue' // 新增强版可视域分析
import ViewshedAnalysis from '@/views/demo/Cesium/components/analysis/Viewshed/ViewshedAnalysis.vue'
import ViewshedPanelPlus from '@/views/demo/Cesium/components/analysis/Viewshed/ViewshedPanelPlus.vue' // 修改为使用已有组件
// 添加逃逸路径追踪组件导入
import RouteAnalysisPanel from '@/views/demo/Cesium/components/analysis/RouteAnalysisPanel.vue'
// 新增：视频透射组件导入
import VideoProjection from '@/views/demo/Cesium/components/analysis/VideoProjection.vue'
// 新增：校园分区和游览组件导入
import CampusZoning from '@/views/demo/Cesium/components/analysis/CampusZoning.vue'
import Campustours from '@/views/demo/Cesium/components/analysis/Campustours.vue'
// import MapControlPanel from '@/views/demo/Cesium/base/mapControl/MapControlPanel.vue';
import CoordinateDisplay from '@/views/demo/Cesium/components/base/CoordinateDisplay.vue'
import DataLoader from '@/views/demo/Cesium/components/base/dataLoader/DataLoader.vue'
import LayerPicker from '@/views/demo/Cesium/components/base/mapControl/LayerPicker.vue'
// import ViewModeSwitcher from '@/views/demo/Cesium/components/base/mapControl/ViewModeSwitcher.vue'
// 导入摄像头监控管理组件
import CameraMonitor from '@/views/demo/Cesium/components/monitor/CameraMonitor.vue'
import PlaceSearch from '@/views/demo/Cesium/components/search/PlaceSearch.vue'
import UIEnvChecker from '@/views/demo/Cesium/components/utils/UIEnvChecker.vue'
// import weatherControl from '@/views/demo/Cesium/shader/WeatherControl.vue'
import WeatherEffectsPlus from '@/views/demo/Cesium/shader/WeatherEffectsPlus.vue'
// 导入Cesium管理工具
import cesiumManager from '@/views/demo/Cesium/utils/cesiumManager'
// import LoadingSpinner from '@/views/demo/Cesium/components/common/LoadingSpinner.vue';

//导入校园安全巡航组件
import DronePatrol from '@/views/demo/Cesium/components/analysis/DronePatrol.vue'

import Contingency from '@/views/demo/Cesium/components/analysis/Contingency.vue';

import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'

defineOptions({ name: 'Cesium' })

const viewerRef = ref(null)

// 工具状态集中管理
const toolStates = reactive({
  showPlaceSearch: false, // 地点搜索
  showRouteAnalysis: false, // 路径分析  
  showBufferAnalysis: false,// 缓冲区分析
  showViewshedAnalysis: false, // 可视域分析
  showViewshedAnalysisPlus: false, // 可视域分析增强版
  showEnhancedViewshed: false, // 增强可视域分析 (包含面积计算)
  showLineOfSightAnalysis: false, // 视线分析
  showFloodAnalysis: false, // 洪水分析
  showSlopeAnalysis: false, // 坡度分析
  showSunlightShadowAnalysis: false, // 日照阴影分析
  showSkylineAnalysis: false, // 天际线分析
  showWeatherControl: false, // 天气效果控制
  showWeatherEffectsPlus: false, // 天气效果Plus
  showTerrainProfiler: false, // 地形剖面分析
  showCameraMonitor: false, // 摄像头监控管理
  showEscapeRouteAnalysis: false, // 逃逸路径追踪
  // 新增工具状态
  showVideoProjection: false, // 视频透射
  showCampusZoning: false, // 校园分区
  showCampusTours: false, // 校园游览
  showDronePatrol: false, // 校园安全巡航
  showContingency: false // 应急响应
})

// 处理工具状态变化
function handleToolChange(event) {
  console.log(`分析工具状态变化: ${event.name} = ${event.active}`)
}

onMounted(() => {
  // 使用CesiumManager初始化Viewer
  viewerRef.value = cesiumManager.initViewer('cesiumContainer')
})

// 清理资源
onBeforeUnmount(() => {
  cesiumManager.destroyViewer()
  viewerRef.value = null
})
</script>

<style scoped>
#cesiumContainer {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  position: relative;
}

/* 添加重置按钮样式 */
.ui-controls {
  position: fixed;
  bottom: 10px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
}

.reset-positions-btn {
  background: rgba(30, 30, 40, 0.7);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 4px;
  padding: 8px 16px;
  font-size: 12px;
  cursor: pointer;
  backdrop-filter: blur(4px);
  transition: all 0.2s;
}

.reset-positions-btn:hover {
  background: rgba(40, 40, 60, 0.8);
  border-color: rgba(124, 255, 203, 0.5);
}
</style>
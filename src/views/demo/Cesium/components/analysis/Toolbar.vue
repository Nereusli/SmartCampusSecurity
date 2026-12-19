<template>
  <div class="toolbar-container">
    <div class="toolbar-header">
      <span class="toolbar-title">🔧 分析工具箱</span>
      <button class="collapse-btn" @click="toggleCollapse">
        {{ isCollapsed ? '展开' : '收起' }}
      </button>
    </div>

    <div v-if="!isCollapsed" class="toolbar-content">
      <!-- 现有的分析工具 -->
      <div class="tool-section">
        <h3 class="section-title">📍 位置分析</h3>
        <div class="tool-item">
          <span>🔍 地点搜索</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showPlaceSearch" @change="emitToolChange('showPlaceSearch')" />
            <span class="slider"></span>
          </label>
        </div>
      </div>

      <div class="tool-section">
        <h3 class="section-title">🛣️ 路径分析</h3>
        <div class="tool-item">
          <span>📍 路径分析</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showRouteAnalysis"
              @change="emitToolChange('showRouteAnalysis')" />
            <span class="slider"></span>
          </label>
        </div>
        <div class="tool-item">
          <span>🏃 逃逸路径追踪</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showEscapeRouteAnalysis"
              @change="emitToolChange('showEscapeRouteAnalysis')" />
            <span class="slider"></span>
          </label>
        </div>
      </div>

      <div class="tool-section">
        <h3 class="section-title">📐 几何分析</h3>
        <div class="tool-item">
          <span>🔵 缓冲区分析</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showBufferAnalysis"
              @change="emitToolChange('showBufferAnalysis')" />
            <span class="slider"></span>
          </label>
        </div>
      </div>

      <div class="tool-section">
        <h3 class="section-title">👁️ 视线分析</h3>
        <!-- <div class="tool-item">
          <span>👀 可视域分析</span>
          <label class="switch">
            <input
              type="checkbox"
              v-model="toolStates.showViewshedAnalysis"
              @change="emitToolChange('showViewshedAnalysis')"
            />
            <span class="slider"></span>
          </label>
        </div> -->
        <!-- <div class="tool-item">
          <span>👁️ 可视域Plus</span>
          <label class="switch">
            <input
              type="checkbox"
              v-model="toolStates.showViewshedAnalysisPlus"
              @change="emitToolChange('showViewshedAnalysisPlus')"
            />
            <span class="slider"></span>
          </label>
        </div> -->
        <!-- <div class="tool-item">
          <span>🎯 增强可视域</span>
          <label class="switch">
            <input
              type="checkbox"
              v-model="toolStates.showEnhancedViewshed"
              @change="emitToolChange('showEnhancedViewshed')"
            />
            <span class="slider"></span>
          </label>
        </div> -->
        <div class="tool-item">
          <span>📏 视线分析</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showLineOfSightAnalysis"
              @change="emitToolChange('showLineOfSightAnalysis')" />
            <span class="slider"></span>
          </label>
        </div>
        <!-- <div class="tool-item">
          <span>🌅 天际线分析</span>
          <label class="switch">
            <input
              type="checkbox"
              v-model="toolStates.showSkylineAnalysis"
              @change="emitToolChange('showSkylineAnalysis')"
            />
            <span class="slider"></span>
          </label>
        </div> -->
      </div>

      <div class="tool-section">
        <h3 class="section-title">🌍 地形分析</h3>
        <div class="tool-item">
          <span>🌊 洪水分析</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showFloodAnalysis"
              @change="emitToolChange('showFloodAnalysis')" />
            <span class="slider"></span>
          </label>
        </div>
        <div class="tool-item">
          <span>⛰️ 坡度分析</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showSlopeAnalysis"
              @change="emitToolChange('showSlopeAnalysis')" />
            <span class="slider"></span>
          </label>
        </div>
        <div class="tool-item">
          <span>📊 地形剖面</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showTerrainProfiler"
              @change="emitToolChange('showTerrainProfiler')" />
            <span class="slider"></span>
          </label>
        </div>
      </div>

      <div class="tool-section">
        <h3 class="section-title">☀️ 环境分析</h3>
        <div class="tool-item">
          <span>☀️ 日照阴影</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showSunlightShadowAnalysis"
              @change="emitToolChange('showSunlightShadowAnalysis')" />
            <span class="slider"></span>
          </label>
        </div>
        <!-- <div class="tool-item">
          <span>🌦️ 天气控制</span>
          <label class="switch">
            <input
              type="checkbox"
              v-model="toolStates.showWeatherControl"
              @change="emitToolChange('showWeatherControl')"
            />
            <span class="slider"></span>
          </label>
        </div> -->
        <div class="tool-item">
          <span>🌈 天气控制</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showWeatherEffectsPlus"
              @change="emitToolChange('showWeatherEffectsPlus')" />
            <span class="slider"></span>
          </label>
        </div>
      </div>

      <div class="tool-section">
        <h3 class="section-title">📹 监控系统</h3>
        <div class="tool-item">
          <span>📹 摄像头监控</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showCameraMonitor"
              @change="emitToolChange('showCameraMonitor')" />
            <span class="slider"></span>
          </label>
        </div>
        <div class="tool-item">
          <span>📽️ 视频透射</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showVideoProjection"
              @change="emitToolChange('showVideoProjection')" />
            <span class="slider"></span>
          </label>
        </div>
      </div>

      <!-- 新增校园功能区域 -->
      <div class="tool-section">
        <h3 class="section-title">🏫 校园功能</h3>

        <!-- 添加校园安全巡航 -->
        <div class="tool-item">
          <span>🛸 安全巡航</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showDronePatrol" @change="emitToolChange('showDronePatrol')" />
            <span class="slider"></span>
          </label>
        </div>

        <!-- 添加突发事件处理 -->
        <div class="tool-item">
          <span>🚨 突发事件巡检</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showContingency" @change="emitToolChange('showContingency')" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="tool-item">
          <span>🏙️ 重点区域分区</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showCampusZoning" @change="emitToolChange('showCampusZoning')" />
            <span class="slider"></span>
          </label>
        </div>
        <div class="tool-item">
          <span>🎥 校园游览</span>
          <label class="switch">
            <input type="checkbox" v-model="toolStates.showCampusTours" @change="emitToolChange('showCampusTours')" />
            <span class="slider"></span>
          </label>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { defineProps, defineEmits } from 'vue'
import { ref } from 'vue'

const props = defineProps({
  toolStates: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['tool-change'])
const isCollapsed = ref(false)

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

const emitToolChange = (toolName) => {
  emit('tool-change', {
    name: toolName,
    active: props.toolStates[toolName]
  })
}
</script>

<style scoped>
.toolbar-container {
  position: fixed;
  bottom: 10px;
  right: 10px;
  background: rgba(30, 30, 40, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  min-width: 280px;
  max-width: 320px;
  max-height: 80vh;
  z-index: 1000;
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  color: white;
  font-size: 13px;
}

.toolbar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.toolbar-title {
  font-weight: 600;
  font-size: 14px;
}

.collapse-btn {
  background: rgba(124, 255, 203, 0.2);
  color: #7cffcb;
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 4px;
  padding: 4px 8px;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s;
}

.collapse-btn:hover {
  background: rgba(124, 255, 203, 0.3);
}

.toolbar-content {
  padding: 8px;
  max-height: calc(80vh - 60px);
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.3) transparent;
}

.toolbar-content::-webkit-scrollbar {
  width: 6px;
}

.toolbar-content::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
}

.toolbar-content::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.3);
  border-radius: 3px;
}

.toolbar-content::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.5);
}

.tool-section {
  margin-bottom: 12px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  padding: 8px;
}

.section-title {
  font-size: 12px;
  font-weight: 600;
  margin: 0 0 8px 0;
  color: #7cffcb;
  border-bottom: 1px solid rgba(124, 255, 203, 0.2);
  padding-bottom: 4px;
}

.tool-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.tool-item:last-child {
  border-bottom: none;
}

.switch {
  position: relative;
  display: inline-block;
  width: 36px;
  height: 20px;
  flex-shrink: 0;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(255, 255, 255, 0.2);
  transition: 0.3s;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.slider:before {
  position: absolute;
  content: '';
  height: 14px;
  width: 14px;
  left: 2px;
  bottom: 2px;
  background-color: white;
  transition: 0.3s;
  border-radius: 50%;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

input:checked+.slider {
  background-color: #7cffcb;
  border-color: #7cffcb;
}

input:checked+.slider:before {
  transform: translateX(16px);
}

.slider:hover {
  background-color: rgba(124, 255, 203, 0.3);
}
</style>
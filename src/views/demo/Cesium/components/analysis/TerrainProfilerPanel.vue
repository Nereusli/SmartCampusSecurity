<template>
  <div id="terrain-profiler-panel" class="terrain-profiler-panel" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">📊</i> 地形剖面图分析
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>
    
    <div class="panel-content">
      <div class="intro-text">
        通过绘制线条生成地形剖面图，展示任意区域的高程变化。
      </div>
      
      <div class="visualization-settings">
        <div class="settings-title">可视化设置</div>
        
        <div class="setting-row">
          <label>线条颜色:</label>
          <div class="color-picker">
            <div 
              v-for="color in lineColors" 
              :key="color.value"
              :class="['color-option', { active: selectedLineColor === color.value }]"
              :style="{ backgroundColor: color.value }"
              @click="selectedLineColor = color.value">
            </div>
          </div>
        </div>
        
        <div class="setting-row">
          <label>剖面图颜色:</label>
          <div class="color-picker">
            <div 
              v-for="color in profileColors" 
              :key="color.value"
              :class="['color-option', { active: selectedProfileColor === color.value }]"
              :style="{ backgroundColor: color.value }"
              @click="selectedProfileColor = color.value">
            </div>
          </div>
        </div>
        
        <div class="setting-row">
          <label>采样点数量:</label>
          <div class="slider-container">
            <input 
              type="range" 
              min="20" 
              max="300" 
              step="10" 
              v-model.number="sampleCount">
            <span class="slider-value">{{ sampleCount }}</span>
          </div>
        </div>
      </div>
      
      <!-- 嵌入地形剖面图组件 -->
      <TerrainProfiler
        :viewer="viewer" 
        :lineColor="selectedLineColor"
        :profileColor="selectedProfileColor"
        :sampleCount="sampleCount"
        ref="profilerRef" />
    </div>
  </div>
  
  <!-- 需要时添加加载动画 - 使用方块交换样式 -->
  <LoadingSpinner 
    v-if="isProcessing" 
    :overlay="true" 
    text="地形剖面分析中..." 
    spinnerStyle="squares"
  />
</template>

<script setup>
import { ref, onMounted } from 'vue';
import * as Cesium from 'cesium';
import TerrainProfiler from './TerrainProfiler.vue';
import LoadingSpinner from '@/views/demo/Cesium/components/common/LoadingSpinner.vue';  // 确保正确导入

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// 引用地形剖面图组件
const profilerRef = ref(null);

// 可视化设置
const selectedLineColor = ref('#42A5F5'); // 默认线条颜色
const selectedProfileColor = ref('#7cffcb'); // 默认剖面图颜色
const sampleCount = ref(100); // 默认采样点数量

// 颜色选项
const lineColors = [
  { value: '#42A5F5' }, // 蓝色
  { value: '#FFEB3B' }, // 黄色
  { value: '#4CAF50' }, // 绿色
  { value: '#F44336' }, // 红色
  { value: '#9C27B0' }  // 紫色
];

const profileColors = [
  { value: '#7cffcb' }, // 青绿色
  { value: '#00BCD4' }, // 青色
  { value: '#FFEB3B' }, // 黄色
  { value: '#FF9800' }, // 橙色
  { value: '#9C27B0' }  // 紫色
];

// 组件挂载时确保深度测试开启
onMounted(() => {
  props.viewer.scene.globe.depthTestAgainstTerrain = true;
});
</script>

<style scoped>
.terrain-profiler-panel {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 380px;
  max-width: 95vw;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  overflow: hidden;
  color: white;
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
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

.intro-text {
  background-color: rgba(0, 0, 0, 0.2);
  padding: 10px;
  border-radius: 6px;
  margin-bottom: 15px;
  font-size: 14px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.9);
}

.visualization-settings {
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
}

.settings-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 10px;
  color: rgba(124, 255, 203, 0.9);
}

.setting-row {
  margin-bottom: 12px;
}

.setting-row:last-child {
  margin-bottom: 0;
}

.setting-row label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.9);
}

.color-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 5px;
}

.color-option {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  border: 2px solid transparent;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.color-option:hover {
  transform: scale(1.1);
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.3);
}

.color-option.active {
  border-color: white;
  box-shadow: 0 0 8px rgba(255, 255, 255, 0.7);
}

.slider-container {
  display: flex;
  align-items: center;
}

.slider-container input {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.2);
  outline: none;
  margin-right: 10px;
}

.slider-container input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: rgba(124, 255, 203, 0.8);
  cursor: pointer;
}

.slider-value {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
  min-width: 30px;
  text-align: right;
}

@media (max-width: 500px) {
  .terrain-profiler-panel {
    width: 90vw;
    left: 5vw;
    right: 5vw;
  }
}
</style>

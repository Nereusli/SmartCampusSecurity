<template>
  <div class="geojson-styler">
    <div class="styler-header">GeoJSON可视化控制</div>
    
    <div v-if="!selectedData" class="no-selection-message">
      请先从列表中选择一个GeoJSON数据
    </div>
    
    <template v-else>
      <!-- 添加可视化模式选项卡 -->
      <div class="visualization-tabs">
        <button 
          :class="['tab-btn', { active: activeTab === 'basic' }]"
          @click="activeTab = 'basic'">
          基本样式
        </button>
        <button 
          :class="['tab-btn', { active: activeTab === 'height' }]"
          @click="activeTab = 'height'">
          高度可视化
        </button>
      </div>
      
      <!-- 基本样式控制区域 -->
      <div v-if="activeTab === 'basic'" class="basic-style-content">
        <div class="control-group">
          <label>渲染方式:</label>
          <select v-model="styles.renderMode" @change="applyChanges">
            <option value="default">默认样式</option>
            <option value="property">按属性分色</option>
            <option value="height">按属性设置高度</option>
          </select>
        </div>
        
        <div class="control-group" v-if="styles.renderMode !== 'default'">
          <label>属性字段:</label>
          <select v-model="styles.property" @change="applyChanges">
            <option v-for="prop in availableProperties" :key="prop" :value="prop">{{ prop }}</option>
          </select>
        </div>

        <!-- 移除注记相关控件 -->
        
        <div class="control-group" v-if="styles.renderMode === 'height'">
          <label>高度缩放:</label>
          <div class="slider-container">
            <input 
              type="range" 
              min="0" 
              max="5" 
              step="0.1" 
              v-model.number="styles.heightScale" 
              @input="applyChanges" />
            <span class="slider-value">{{ styles.heightScale.toFixed(1) }}</span>
          </div>
        </div>
        
        <div class="control-group color-selector" v-if="styles.renderMode === 'property'">
          <label>颜色方案:</label>
          <div class="color-scheme-selector">
            <div 
              v-for="scheme in colorSchemes" 
              :key="scheme.name"
              class="color-scheme" 
              :class="{ active: styles.colorScheme === scheme.name }"
              @click="selectColorScheme(scheme.name)">
              <div class="scheme-preview">
                <span 
                  v-for="color in scheme.colors" 
                  :key="color"
                  class="scheme-color"
                  :style="{ backgroundColor: color }">
                </span>
              </div>
              <span class="scheme-name">{{ scheme.label }}</span>
            </div>
          </div>
        </div>
        
        <div class="control-buttons">
          <button class="reset-button" @click="resetStyles" title="重置样式">
            <i class="reset-icon">↺</i>
          </button>
        </div>
        
        <div class="advanced-options">
          <div class="advanced-header" @click="showAdvanced = !showAdvanced">
            <span>高级选项</span>
            <span class="advanced-toggle">{{ showAdvanced ? '▼' : '▶' }}</span>
          </div>
          
          <div class="advanced-content" v-if="showAdvanced">
            <div class="control-group">
              <label>填充不透明度:</label>
              <div class="slider-container">
                <input 
                  type="range" 
                  min="0" 
                  max="1" 
                  step="0.05" 
                  v-model.number="styles.fillOpacity" 
                  @input="applyChanges" />
                <span class="slider-value">{{ styles.fillOpacity.toFixed(2) }}</span>
              </div>
            </div>
            
            <div class="control-group">
              <label>轮廓宽度:</label>
              <div class="input-container">
                <input 
                  type="number"
                  min="0.5"
                  max="5"
                  step="0.5"
                  v-model.number="styles.outlineWidth"
                  @input="applyChanges"
                  class="number-input" />
                <span class="input-unit">px</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- 高度可视化区域 -->
      <div v-else-if="activeTab === 'height'" class="height-visualization-content">
        <GeoJsonHeightVisualizer
          :selectedData="selectedData"
          :viewer="viewer"
          @visualization-applied="handleHeightVisualizationApplied"
          @config-changed="handleHeightConfigChanged"
        />
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, defineProps, defineEmits, computed, watch } from 'vue';
import * as Cesium from 'cesium';
import GeoJsonHeightVisualizer from './GeoJsonHeightVisualizer.vue';

const props = defineProps({
  selectedData: {
    type: Object,
    default: null
  },
  viewer: Object
});

const emit = defineEmits(['style-change', 'apply-style']);

// 控制高级选项的显示
const showAdvanced = ref(false);
// 当前激活的选项卡
const activeTab = ref('basic');

// 样式设置 - 移除showLabels和labelProperty属性
const styles = ref({
  renderMode: 'default',
  property: '',
  heightScale: 1.0,
  fillOpacity: 0.7,
  outlineWidth: 2.0,
  colorScheme: 'rainbow' // 默认颜色方案
});

// 可用的颜色方案
const colorSchemes = [
  { 
    name: 'rainbow', 
    label: '彩虹',
    colors: ['#FF0000', '#FFA500', '#FFFF00', '#008000', '#0000FF', '#4B0082', '#EE82EE']
  },
  { 
    name: 'terrain', 
    label: '地形',
    colors: ['#006400', '#228B22', '#ADFF2F', '#FFD700', '#CD853F', '#A0522D', '#FFFFFF']
  },
  { 
    name: 'population', 
    label: '人口',
    colors: ['#FFFFCC', '#C7E9B4', '#7FCDBB', '#41B6C4', '#1D91C0', '#225EA8', '#0C2C84']
  },
  { 
    name: 'temperature', 
    label: '温度',
    colors: ['#053061', '#2166AC', '#4393C3', '#92C5DE', '#D1E5F0', '#FDDBC7', '#F4A582', '#D6604D', '#B2182B', '#67001F']
  }
];

// 获取数据中的可用属性
const availableProperties = computed(() => {
  if (!props.selectedData || !props.selectedData.entity) return [];
  
  try {
    if (props.selectedData.type === 'geojson') {
      const entities = props.selectedData.entity.entities?.values;
      if (!entities || entities.length === 0) return [];
      
      // 查找有属性的第一个实体
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.properties && entity.properties.propertyNames) {
          console.log('找到可用属性:', entity.properties.propertyNames);
          return entity.properties.propertyNames;
        }
      }
    }
  } catch (e) {
    console.error('提取GeoJSON属性失败:', e);
  }
  return [];
});

// 选择颜色方案
const selectColorScheme = (schemeName) => {
  styles.value.colorScheme = schemeName;
  applyChanges();
};

// 发出样式变更事件并自动应用
const applyChanges = () => {
  emit('style-change', { ...styles.value });
  // 自动应用样式
  emit('apply-style', { ...styles.value });
};

// 重置样式
const resetStyles = () => {
  // 保留当前选择的属性字段，便于用户操作
  const currentProperty = styles.value.property;
  
  styles.value = {
    renderMode: 'default',
    property: currentProperty || availableProperties.value[0] || '',
    heightScale: 1.0,
    fillOpacity: 0.7,
    outlineWidth: 2.0,
    colorScheme: 'rainbow'
  };
  applyChanges(); // 自动应用重置后的样式
};

// 处理高度可视化的应用
const handleHeightVisualizationApplied = (data) => {
  console.log('高度可视化已应用:', data);
  // 可以将高度可视化的结果通知父组件
  emit('style-change', { 
    renderMode: 'height-advanced', 
    heightVisualization: data 
  });
};

// 处理高度配置变更
const handleHeightConfigChanged = (config) => {
  console.log('高度配置已更改:', config);
  // 可以向父组件通知配置变更
  emit('style-change', { 
    renderMode: 'height-advanced',
    heightConfig: config
  });
};

// 当选中数据变更时，更新控制条件
watch(() => props.selectedData, (newData) => {
  if (newData) {
    // 如果有新选中的数据，等待属性加载完成，然后设置默认属性
    setTimeout(() => {
      if (availableProperties.value.length > 0) {
        console.log('设置初始属性:', availableProperties.value[0]);
        styles.value.property = availableProperties.value[0];
        applyChanges(); // 自动应用初始样式
      }
    }, 100);
  } else {
    // 重置样式
    resetStyles();
  }
}, { immediate: true });

// 确保属性字段变更时更新UI
watch(() => availableProperties.value, (newProps) => {
  if (newProps.length > 0 && !styles.value.property) {
    styles.value.property = newProps[0];
    applyChanges();
  }
});
</script>

<style scoped>
.geojson-styler {
  background: linear-gradient(135deg, rgba(38, 38, 52, 0.85), rgba(30, 30, 42, 0.9));
  border-radius: 10px;
  padding: 15px;
  margin: 10px 0;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
  border: 1px solid rgba(124, 255, 203, 0.12);
  color: white;
}

/* 添加选项卡样式 */
.visualization-tabs {
  display: flex;
  margin-bottom: 15px;
  border-radius: 6px;
  overflow: hidden;
  background-color: rgba(255, 255, 255, 0.05);
}

.tab-btn {
  flex: 1;
  padding: 10px;
  background: none;
  border: none;
  color: white;
  cursor: pointer;
  font-size: 13px;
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

.styler-header {
  font-size: 14px;
  font-weight: 500;
  color: #7cffcb;
  margin-bottom: 12px;
  text-align: center;
  letter-spacing: 0.5px;
}

.no-selection-message {
  text-align: center;
  color: rgba(255, 255, 255, 0.6);
  font-size: 13px;
  padding: 20px 0;
  font-style: italic;
}

.control-group {
  margin: 12px 0;
  display: flex;
  flex-direction: column;
}

.control-group label {
  margin-bottom: 4px;
  color: rgba(255, 255, 255, 0.8);
  font-size: 12px;
}

.control-group select {
  background-color: rgba(40, 44, 52, 0.8);  /* 更深的背景色 */
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  padding: 6px 8px;
  font-size: 12px;
  cursor: pointer;
  outline: none;
  transition: all 0.2s;
}

/* 改进下拉选择器选项样式 */
.control-group select option {
  background-color: #282c34;  /* 深色背景 */
  color: white;               /* 白色文字 */
  padding: 10px;
  font-size: 12px;
}

/* 确保在所有浏览器中都有良好的对比度 */
@supports (-moz-appearance:none) {
  /* Firefox特定样式 */
  .control-group select {
    color: white;
    background-color: #282c34;
    text-shadow: 0 0 0 white;
  }
}

@supports (-webkit-appearance:none) {
  /* Webkit浏览器特定样式 */
  .control-group select option {
    background-color: #282c34;
    color: white;
  }
  
  .control-group select {
    background-color: #282c34;
    color: white;
  }
}

.control-group select:hover {
  background-color: rgba(255, 255, 255, 0.15);
}

.control-group select:focus {
  border-color: rgba(124, 255, 203, 0.5);
  box-shadow: 0 0 0 2px rgba(124, 255, 203, 0.2);
}

.checkbox-label {
  display: flex;
  align-items: center;
  cursor: pointer;
  user-select: none;
}

.checkbox-label input {
  margin-right: 8px;
}

.hint-text {
  font-size: 11px;
  color: rgba(255, 193, 7, 0.8);
  margin-top: 4px;
  font-style: italic;
}

.slider-container {
  display: flex;
  align-items: center;
}

.slider-container input[type="range"] {
  flex: 1;
  -webkit-appearance: none;
  appearance: none;
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.1);
  outline: none;
  margin-right: 10px;
}

.slider-container input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: rgba(124, 255, 203, 0.8);
  cursor: pointer;
}

.slider-value {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  min-width: 30px;
  text-align: right;
}

.color-scheme-selector {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 5px;
}

.color-scheme {
  width: calc(50% - 4px);
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
  padding: 5px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.color-scheme:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.color-scheme.active {
  background-color: rgba(124, 255, 203, 0.1);
  border-color: rgba(124, 255, 203, 0.5);
}

.scheme-preview {
  display: flex;
  height: 10px;
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 3px;
}

.scheme-color {
  flex: 1;
  height: 100%;
}

.scheme-name {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.7);
}

.control-buttons {
  display: flex;
  justify-content: flex-end;
  margin-top: 15px;
}

.reset-button {
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 50%;
  font-size: 16px;
  cursor: pointer;
  transition: all 0.3s;
  border: none;
  background-color: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
}

.reset-button:hover {
  background-color: rgba(255, 255, 255, 0.2);
  transform: rotate(180deg);
}

.reset-icon {
  font-style: normal;
  font-weight: bold;
}

.advanced-options {
  margin-top: 15px;
  border-top: 1px dashed rgba(255, 255, 255, 0.1);
  padding-top: 10px;
}

.advanced-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  padding: 5px 0;
}

.advanced-toggle {
  font-size: 10px;
}

.advanced-content {
  padding-top: 8px;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}

.advanced-content {
  animation: fadeIn 0.3s ease-out;
}

.feature-label {
  font-weight: 500;
  color: rgba(255, 255, 255, 0.9);
}

.feature-hint {
  font-size: 11px;
  color: rgba(255, 193, 7, 0.9);
  margin-top: 4px;
  margin-left: 8px;
  display: flex;
  align-items: center;
}

.hint-icon {
  font-style: normal;
  margin-right: 4px;
}

.input-container {
  display: flex;
  align-items: center;
}

.number-input {
  width: 60px;
  padding: 6px 8px;
  background-color: rgba(40, 44, 52, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  font-size: 12px;
  outline: none;
  transition: all 0.2s;
  text-align: center;
}

.number-input:hover {
  background-color: rgba(255, 255, 255, 0.15);
}

.number-input:focus {
  border-color: rgba(124, 255, 203, 0.5);
  box-shadow: 0 0 0 2px rgba(124, 255, 203, 0.2);
}

.input-unit {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-left: 8px;
}

/* 修改输入框spinners按钮样式 */
.number-input::-webkit-inner-spin-button,
.number-input::-webkit-outer-spin-button {
  opacity: 1;
  height: 20px;
  background-color: rgba(124, 255, 203, 0.1);
}
</style>

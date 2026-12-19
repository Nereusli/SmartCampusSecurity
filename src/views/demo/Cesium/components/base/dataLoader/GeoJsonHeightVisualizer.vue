<template>
  <div class="height-visualizer">
    <div class="visualizer-header">
      <div class="title">GeoJSON高度可视化</div>
      <div class="subtitle">根据属性数据生成三维立体效果</div>
    </div>
    
    <div v-if="!selectedData" class="no-selection-message">
      请先选择一个GeoJSON数据
    </div>
    
    <template v-else>
      <div class="control-section">
        <!-- 高度字段选择 -->
        <div class="control-group">
          <label>高度属性字段:</label>
          <select v-model="heightConfig.heightField" @change="processHeightField">
            <option value="">-- 请选择高度字段 --</option>
            <option v-for="prop in numericProperties" :key="prop" :value="prop">{{ prop }}</option>
          </select>
          
          <div class="field-info" v-if="heightConfig.heightField && fieldStats.min !== undefined">
            字段范围: {{ fieldStats.min.toFixed(2) }} - {{ fieldStats.max.toFixed(2) }}
            <span class="field-stats">平均值: {{ fieldStats.avg.toFixed(2) }}</span>
          </div>
        </div>
        
        <!-- 高度缩放控制 -->
        <div class="control-group" v-if="heightConfig.heightField">
          <label>高度缩放系数:</label>
          <div class="slider-container">
            <input 
              type="range" 
              min="0.1" 
              max="10" 
              step="0.1" 
              v-model.number="heightConfig.heightScale" 
              @input="onConfigChange" />
            <span class="slider-value">{{ heightConfig.heightScale.toFixed(1) }}</span>
          </div>
          
          <div class="scale-quick-presets">
            <button 
              v-for="preset in heightScalePresets" 
              :key="preset.value"
              @click="heightConfig.heightScale = preset.value; onConfigChange()"
              :class="['preset-btn', { active: heightConfig.heightScale === preset.value }]">
              {{ preset.label }}
            </button>
          </div>
        </div>
        
        <!-- 渲染模式选择 -->
        <div class="control-group" v-if="heightConfig.heightField">
          <label>渲染模式:</label>
          <div class="render-mode-options">
            <div 
              v-for="mode in renderModes" 
              :key="mode.id"
              :class="['render-mode-option', { active: heightConfig.renderMode === mode.id }]"
              @click="heightConfig.renderMode = mode.id; onConfigChange()">
              <div class="mode-icon">{{ mode.icon }}</div>
              <div class="mode-info">
                <div class="mode-name">{{ mode.name }}</div>
                <div class="mode-desc">{{ mode.description }}</div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- 颜色方案选择 -->
        <div class="control-group" v-if="heightConfig.heightField">
          <label>颜色方案:</label>
          <div class="color-scheme-selector">
            <div 
              v-for="scheme in colorSchemes" 
              :key="scheme.name"
              class="color-scheme" 
              :class="{ active: heightConfig.colorScheme === scheme.name }"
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
        
        <!-- 特效选项 -->
        <div class="control-group" v-if="heightConfig.heightField">
          <label class="effects-label">特效选项</label>
          
          <div class="effect-option">
            <label class="checkbox-label">
              <input type="checkbox" v-model="heightConfig.useGradient" @change="onConfigChange">
              <span class="label-text">渐变填充</span>
            </label>
            <div class="effect-desc">底部到顶部颜色渐变效果</div>
          </div>
          
          <div class="effect-option">
            <label class="checkbox-label">
              <input type="checkbox" v-model="heightConfig.addLighting" @change="onConfigChange">
              <span class="label-text">增强光照效果</span>
            </label>
            <div class="effect-desc">提高模型表面光照反应</div>
          </div>
          
          <div class="effect-option">
            <label class="checkbox-label">
              <input type="checkbox" v-model="heightConfig.animateHeight" @change="onConfigChange">
              <span class="label-text">高度动画</span>
            </label>
            <div class="effect-desc">模型从地面升起的动画效果</div>
          </div>
        </div>
        
        <!-- 底部高度设置 -->
        <div class="control-group" v-if="heightConfig.heightField">
          <label>基准高度:</label>
          <div class="base-height-input">
            <input 
              type="number" 
              v-model.number="heightConfig.baseHeight" 
              @input="onConfigChange" 
              step="10"
              class="numeric-input" />
            <span class="input-unit">米</span>
          </div>
          <div class="input-description">设置模型的基准高度</div>
        </div>
      </div>
      
      <!-- 操作按钮 -->
      <div class="action-buttons" v-if="heightConfig.heightField">
        <button class="apply-btn" @click="applyHeightVisualization">
          应用
        </button>
        <button class="reset-btn" @click="resetConfig">
          重置
        </button>
      </div>
      
      <!-- 应用提示 -->
      <div class="apply-hint" v-if="showApplyHint">
        <div class="hint-icon">✨</div>
        <div class="hint-text">高度可视化已应用</div>
      </div>
      
      <!-- 错误提示 -->
      <div class="error-hint" v-if="errorMessage">
        <div class="error-icon">❌</div>
        <div class="error-text">{{ errorMessage }}</div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, defineProps, defineEmits, computed, watch } from 'vue';
import * as Cesium from 'cesium';

const props = defineProps({
  selectedData: {
    type: Object,
    default: null
  },
  viewer: Object
});

const emit = defineEmits(['visualization-applied', 'config-changed']);

// 高度可视化配置
const heightConfig = ref({
  heightField: '', // 用于高度的属性字段
  heightScale: 1.0, // 高度缩放系数
  renderMode: 'extrude', // 渲染模式: extrude(挤出), walls(墙体), points(点云)
  colorScheme: 'terrain', // 颜色方案
  useGradient: true, // 是否使用渐变色
  addLighting: true, // 是否增强光照效果
  animateHeight: false, // 是否添加高度动画
  baseHeight: 0 // 基准高度
});

// 字段统计数据
const fieldStats = ref({
  min: 0,
  max: 0,
  avg: 0
});

// 提示状态
const showApplyHint = ref(false);

// 高度缩放预设值
const heightScalePresets = [
  { label: '0.5x', value: 0.5 },
  { label: '1x', value: 1 },
  { label: '2x', value: 2 },
  { label: '5x', value: 5 }
];

// 渲染模式选项
const renderModes = [
  { 
    id: 'extrude', 
    name: '挤出模式', 
    icon: '🏙️', 
    description: '从地面向上挤出多边形' 
  },
  { 
    id: 'walls', 
    name: '墙体模式', 
    icon: '🧱', 
    description: '创建边界墙体' 
  },
  { 
    id: 'points', 
    name: '点云模式', 
    icon: '✨', 
    description: '使用3D点表示高度' 
  }
];

// 颜色方案
const colorSchemes = [
  { 
    name: 'terrain', 
    label: '地形',
    colors: ['#006400', '#228B22', '#ADFF2F', '#FFD700', '#CD853F', '#A0522D', '#FFFFFF']
  },
  { 
    name: 'height', 
    label: '高度',
    colors: ['#00495e', '#0272a2', '#07b4f0', '#3fccff', '#86e5ff', '#c0f0ff', '#ffffff']
  },
  { 
    name: 'temperature', 
    label: '温度',
    colors: ['#053061', '#2166AC', '#4393C3', '#92C5DE', '#D1E5F0', '#FDDBC7', '#F4A582', '#D6604D', '#B2182B', '#67001F']
  },
  { 
    name: 'urban', 
    label: '城市',
    colors: ['#1a2639', '#3e4a61', '#6a7185', '#aaaaaa', '#d5d5d5', '#f0f0f0', '#ffffff']
  }
];

// 获取数据中可用的数值属性
const numericProperties = computed(() => {
  if (!props.selectedData || !props.selectedData.entity) return [];
  
  try {
    if (props.selectedData.type === 'geojson') {
      const entities = props.selectedData.entity.entities?.values;
      if (!entities || entities.length === 0) return [];
      
      // 查找所有属性
      const allProperties = [];
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        if (entity.properties && entity.properties.propertyNames) {
          allProperties.push(...entity.properties.propertyNames);
          break;
        }
      }
      
      // 筛选出包含数值的属性
      const numericFields = [];
      for (const prop of allProperties) {
        // 检查该属性是否为数值类型
        for (let i = 0; i < entities.length; i++) {
          const entity = entities[i];
          try {
            const value = entity.properties[prop]?.getValue();
            if (value !== undefined) {
              const numValue = parseFloat(value);
              if (!isNaN(numValue)) {
                numericFields.push(prop);
                break;
              }
            }
          } catch (e) {
            console.warn(`检查属性${prop}时出错:`, e);
          }
        }
      }
      
      console.log('找到可用的数值属性:', numericFields);
      return numericFields;
    }
  } catch (e) {
    console.error('提取GeoJSON数值属性失败:', e);
  }
  return [];
});

// 选择颜色方案
const selectColorScheme = (schemeName) => {
  heightConfig.value.colorScheme = schemeName;
  onConfigChange();
};

// 处理高度字段选择
const processHeightField = () => {
  if (!heightConfig.value.heightField || !props.selectedData || !props.selectedData.entity) return;
  
  try {
    // 计算所选字段的统计数据
    const entities = props.selectedData.entity.entities?.values;
    if (!entities || entities.length === 0) return;
    
    let min = Number.MAX_VALUE;
    let max = Number.MIN_VALUE;
    let sum = 0;
    let count = 0;
    
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      try {
        const value = entity.properties[heightConfig.value.heightField]?.getValue();
        if (value !== undefined) {
          const numValue = parseFloat(value);
          if (!isNaN(numValue)) {
            min = Math.min(min, numValue);
            max = Math.max(max, numValue);
            sum += numValue;
            count++;
          }
        }
      } catch (e) {
        console.warn(`读取实体#${i}的高度字段失败:`, e);
      }
    }
    
    if (count > 0) {
      fieldStats.value = {
        min,
        max,
        avg: sum / count
      };
      
      // 根据数值范围自动调整缩放系数
      const range = max - min;
      if (range > 0) {
        // 如果范围非常小，增加缩放系数
        if (range < 10) {
          heightConfig.value.heightScale = 5.0;
        } 
        // 如果范围非常大，减少缩放系数
        else if (range > 1000) {
          heightConfig.value.heightScale = 0.1;
        } 
        // 适中范围
        else {
          heightConfig.value.heightScale = 1.0;
        }
      }
      
      console.log(`字段${heightConfig.value.heightField}的统计数据:`, fieldStats.value);
    }
    
    // 通知配置变更
    onConfigChange();
    
  } catch (e) {
    console.error('处理高度字段时出错:', e);
  }
};

// 配置变更时触发
const onConfigChange = () => {
  emit('config-changed', { ...heightConfig.value });
};

// 应用高度可视化 - 完全重写
const applyHeightVisualization = () => {
  if (!props.selectedData || !props.selectedData.entity || !heightConfig.value.heightField) return;
  
  try {
    console.log(`正在应用高度可视化 (字段: ${heightConfig.value.heightField}, 缩放: ${heightConfig.value.heightScale})`);
    
    // 直接使用已加载的数据源中的实体，不再尝试创建新实体
    const dataSource = props.selectedData.entity;
    
    // 确保实体集合存在
    if (!dataSource.entities || !dataSource.entities.values) {
      console.error('数据源中没有发现实体集合');
      return;
    }
    
    const entities = dataSource.entities.values;
    console.log(`找到 ${entities.length} 个实体进行高度可视化处理`);
    
    // 获取高度字段的值域范围 (使用已计算好的统计值)
    const { min, max } = fieldStats.value;
    console.log(`高度字段值域范围: ${min} - ${max}`);
    
    // 对每个实体应用高度
    let successCount = 0;
    let failCount = 0;
    
    entities.forEach((entity, index) => {
      try {
        // 仅处理多边形实体
        if (!entity.polygon) return;
        
        // 获取高度属性值
        let heightValue;
        try {
          if (entity.properties && entity.properties[heightConfig.value.heightField]) {
            heightValue = entity.properties[heightConfig.value.heightField].getValue();
          }
        } catch (e) {
          console.warn(`获取实体 #${index} 的高度属性失败:`, e);
        }
        
        // 如果没有找到有效高度值，继续下一个实体
        if (heightValue === undefined || heightValue === null) {
          failCount++;
          return;
        }
        
        // 转换为数值
        const numValue = parseFloat(heightValue);
        if (isNaN(numValue)) {
          failCount++;
          return;
        }
        
        // 计算实际高度
        const baseHeight = heightConfig.value.baseHeight;
        const extrudedHeight = baseHeight + (numValue * heightConfig.value.heightScale);
        
        // 获取颜色
        const color = getColorFromValue(numValue, min, max);
        
        console.log(`实体 #${index} 高度值: ${numValue}, 应用高度: ${extrudedHeight}, 颜色: ${color.toString()}`);
        
        // 设置多边形的高度和颜色
        entity.polygon.height = new Cesium.ConstantProperty(baseHeight);
        entity.polygon.extrudedHeight = new Cesium.ConstantProperty(extrudedHeight);
        
        // 根据渲染模式设置材质
        if (heightConfig.value.useGradient) {
          // 使用渐变色
          entity.polygon.material = new Cesium.ColorMaterialProperty(color);
        } else {
          // 使用固定颜色
          entity.polygon.material = new Cesium.ColorMaterialProperty(color);
        }
        
        // 设置光照和轮廓线
        entity.polygon.shadows = heightConfig.value.addLighting ? 
          Cesium.ShadowMode.ENABLED : Cesium.ShadowMode.DISABLED;
        entity.polygon.outline = true;
        entity.polygon.outlineColor = Cesium.Color.WHITE;
        entity.polygon.outlineWidth = 2;
        
        // 如果需要动画效果，设置初始高度并添加动画
        if (heightConfig.value.animateHeight && entity.polygon.extrudedHeight) {
          const originalExtrudedHeight = entity.polygon.extrudedHeight._value;
          
          // 设置初始高度为基准高度
          entity.polygon.extrudedHeight = new Cesium.ConstantProperty(baseHeight);
          
          // 创建动画效果
          const startTime = new Date().getTime();
          const animationDuration = 2000; // 2秒
          
          const animationCallback = () => {
            const now = new Date().getTime();
            const elapsed = now - startTime;
            
            if (elapsed >= animationDuration) {
              // 动画结束，设置为最终高度
              entity.polygon.extrudedHeight = new Cesium.ConstantProperty(originalExtrudedHeight);
              return false; // 结束动画
            }
            
            // 计算当前高度
            const progress = elapsed / animationDuration;
            const easedProgress = easeOutCubic(progress);
            const currentHeight = baseHeight + (originalExtrudedHeight - baseHeight) * easedProgress;
            
            // 更新高度
            entity.polygon.extrudedHeight = new Cesium.ConstantProperty(currentHeight);
            return true; // 继续动画
          };
          
          // 添加到场景的渲染循环
          props.viewer.scene.postRender.addEventListener(animationCallback);
          
          // 确保在动画完成后移除回调
          setTimeout(() => {
            props.viewer.scene.postRender.removeEventListener(animationCallback);
          }, animationDuration + 500);
        }
        
        successCount++;
      } catch (error) {
        console.error(`处理实体 #${index} 失败:`, error);
        failCount++;
      }
    });
    
    console.log(`高度可视化处理完成: 成功 ${successCount} 个, 失败 ${failCount} 个`);
    
    // 如果至少有一个实体处理成功，显示成功提示
    if (successCount > 0) {
      // 确保视图看到整个数据集
      setTimeout(() => {
        props.viewer.zoomTo(dataSource);
      }, 500);
      
      showApplyHint.value = true;
      setTimeout(() => {
        showApplyHint.value = false;
      }, 3000);
      
      // 通知应用完成
      emit('visualization-applied', {
        dataId: props.selectedData.id,
        config: { ...heightConfig.value },
        stats: {
          successCount,
          failCount,
          totalCount: entities.length
        }
      });
    } else {
      errorMessage.value = `未能应用高度效果，请检查GeoJSON数据是否包含属性: ${heightConfig.value.heightField}`;
    }
  } catch (error) {
    console.error('应用高度可视化失败:', error);
    errorMessage.value = `应用高度可视化失败: ${error.message}`;
  }
};

// 简化版的颜色映射函数
const getColorFromValue = (value, min, max) => {
  try {
    const scheme = colorSchemes.find(s => s.name === heightConfig.value.colorScheme) || colorSchemes[0];
    const colors = scheme.colors;
    
    // 归一化值到0-1范围
    let normalizedValue;
    if (max === min) {
      normalizedValue = 0.5;
    } else {
      normalizedValue = (value - min) / (max - min);
      normalizedValue = Math.max(0, Math.min(1, normalizedValue));
    }
    
    // 映射到颜色索引
    const index = Math.floor(normalizedValue * (colors.length - 1));
    const color = Cesium.Color.fromCssColorString(colors[index]);
    
    return color;
  } catch (e) {
    console.error("颜色生成错误:", e);
    return Cesium.Color.YELLOW;
  }
};

// 添加错误消息状态
const errorMessage = ref('');

// 重置配置
const resetConfig = () => {
  heightConfig.value = {
    heightField: heightConfig.value.heightField, // 保留当前选择的高度字段
    heightScale: 1.0,
    renderMode: 'extrude',
    colorScheme: 'terrain',
    useGradient: true,
    addLighting: true,
    animateHeight: false,
    baseHeight: 0
  };
  
  onConfigChange();
};

// 监听选中数据变化
watch(() => props.selectedData, (newData) => {
  // 重置高度字段选择
  heightConfig.value.heightField = '';
  fieldStats.value = { min: 0, max: 0, avg: 0 };
}, { immediate: true });
</script>

<style scoped>
.height-visualizer {
  background: linear-gradient(135deg, rgba(38, 38, 52, 0.85), rgba(30, 30, 42, 0.9));
  border-radius: 10px;
  padding: 15px;
  margin: 15px 0;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
  border: 1px solid rgba(124, 255, 203, 0.12);
  color: white;
}

.visualizer-header {
  text-align: center;
  margin-bottom: 15px;
}

.title {
  font-size: 15px;
  font-weight: 500;
  color: #7cffcb;
  letter-spacing: 0.5px;
}

.subtitle {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 2px;
}

.no-selection-message {
  text-align: center;
  color: rgba(255, 255, 255, 0.6);
  font-size: 13px;
  padding: 20px 0;
  font-style: italic;
}

.control-section {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.control-group {
  background-color: rgba(255, 255, 255, 0.03);
  border-radius: 8px;
  padding: 12px;
  border-left: 3px solid rgba(124, 255, 203, 0.3);
}

.control-group label {
  display: block;
  margin-bottom: 8px;
  color: rgba(255, 255, 255, 0.85);
  font-size: 13px;
  font-weight: 500;
}

.control-group select {
  width: 100%;
  padding: 8px 10px;
  background-color: rgba(40, 44, 52, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  font-size: 12px;
  outline: none;
  transition: all 0.2s;
}

/* 修复下拉选项样式 */
.control-group select option {
  background-color: #ffffff;
  color: #333333; /* 深色文字 */
  padding: 8px;
}

/* 为不同浏览器提供样式支持 */
@supports (-moz-appearance:none) {
  .control-group select option {
    background-color: #ffffff;
    color: #333333;
  }
}

@supports (-webkit-appearance:none) {
  .control-group select option {
    background-color: #ffffff;
    color: #333333;
  }
}

.control-group select:hover {
  background-color: rgba(255, 255, 255, 0.15);
}

.control-group select:focus {
  border-color: rgba(124, 255, 203, 0.5);
  box-shadow: 0 0 0 2px rgba(124, 255, 203, 0.2);
}

.field-info {
  margin-top: 8px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.7);
  background-color: rgba(0, 0, 0, 0.2);
  padding: 6px 8px;
  border-radius: 4px;
}

.field-stats {
  margin-left: 8px;
  color: rgba(124, 255, 203, 0.8);
}

.slider-container {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.slider-container input[type="range"] {
  flex: 1;
  -webkit-appearance: none;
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

.scale-quick-presets {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}

.preset-btn {
  flex: 1;
  padding: 4px 0;
  background-color: rgba(255, 255, 255, 0.1);
  border: none;
  border-radius: 4px;
  color: rgba(255, 255, 255, 0.8);
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s;
}

.preset-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.preset-btn.active {
  background-color: rgba(124, 255, 203, 0.25);
  color: #7cffcb;
}

.render-mode-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.render-mode-option {
  display: flex;
  align-items: center;
  padding: 8px;
  background-color: rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.render-mode-option:hover {
  background-color: rgba(255, 255, 255, 0.12);
}

.render-mode-option.active {
  background-color: rgba(124, 255, 203, 0.12);
  border-color: rgba(124, 255, 203, 0.5);
}

.mode-icon {
  font-size: 16px;
  margin-right: 10px;
}

.mode-info {
  flex: 1;
}

.mode-name {
  font-size: 13px;
  margin-bottom: 2px;
}

.mode-desc {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
}

.color-scheme-selector {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.color-scheme {
  width: calc(50% - 4px);
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  padding: 8px;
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
  margin-bottom: 5px;
}

.scheme-color {
  flex: 1;
  height: 100%;
}

.scheme-name {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.8);
}

.effects-label {
  margin-bottom: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  padding-bottom: 5px;
}

.effect-option {
  margin-bottom: 8px;
  padding-left: 5px;
}

.effect-option:last-child {
  margin-bottom: 0;
}

.checkbox-label {
  display: flex;
  align-items: center;
  cursor: pointer;
}

.label-text {
  font-size: 12px;
  margin-left: 8px;
}

.effect-desc {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.5);
  margin-left: 20px;
  margin-top: 2px;
}

.base-height-input {
  display: flex;
  align-items: center;
  margin-bottom: 5px;
}

.numeric-input {
  width: 100px;
  padding: 6px 10px;
  background-color: rgba(40, 44, 52, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  font-size: 12px;
  outline: none;
}

.input-unit {
  margin-left: 8px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.input-description {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.5);
  margin-top: 5px;
}

.action-buttons {
  display: flex;
  justify-content: space-between;
  margin-top: 20px;
}

.apply-btn {
  flex: 3;
  background: linear-gradient(135deg, rgba(124, 255, 203, 0.3), rgba(124, 255, 203, 0.5));
  color: white;
  border: none;
  border-radius: 6px;
  padding: 10px;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.3s;
  margin-right: 10px;
}

.apply-btn:hover {
  background: linear-gradient(135deg, rgba(124, 255, 203, 0.4), rgba(124, 255, 203, 0.6));
  transform: translateY(-1px);
}

.reset-btn {
  flex: 1;
  background-color: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.8);
  border: none;
  border-radius: 6px;
  padding: 10px;
  cursor: pointer;
  transition: all 0.3s;
}

.reset-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.apply-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(124, 255, 203, 0.15);
  border-radius: 6px;
  padding: 8px;
  margin-top: 15px;
}

.hint-icon {
  font-size: 16px;
  margin-right: 8px;
  color: #7cffcb;
}

.hint-text {
  font-size: 13px;
  color: #7cffcb;
}

/* 动画效果 */
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.apply-hint {
  animation: fadeIn 0.3s ease-out;
}

/* 添加错误提示样式 */
.error-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(255, 76, 76, 0.15);
  border-radius: 6px;
  padding: 8px;
  margin-top: 15px;
}

.error-icon {
  font-size: 16px;
  margin-right: 8px;
  color: #ff7676;
}

.error-text {
  font-size: 13px;
  color: #ff9898;
}

/* 修改核心动画样式，确保平滑过渡 */
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(-5px); }
  to { opacity: 1; transform: translateY(0); }
}

.apply-hint, .error-hint {
  animation: fadeIn 0.3s ease-out;
}
</style>

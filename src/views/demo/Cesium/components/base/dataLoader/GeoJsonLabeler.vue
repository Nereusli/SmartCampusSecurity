<template>
  <div class="geojson-labeler">
    <div class="labeler-header">GeoJSON属性注记</div>
    
    <div v-if="!selectedData" class="no-selection-message">
      请先从列表中选择一个GeoJSON数据
    </div>
    
    <template v-else>
      <div class="control-group">
        <label class="checkbox-label">
          <input type="checkbox" v-model="labelOptions.showLabels" @change="handleLabelChange">
          <span class="label-text">显示注记</span>
        </label>
        <div class="option-desc" v-if="labelOptions.showLabels">显示矢量要素的属性信息作为标签</div>
      </div>
      
      <div class="control-group" v-if="labelOptions.showLabels">
        <label>注记字段:</label>
        <select v-model="labelOptions.labelProperty" @change="handleLabelChange">
          <option value="">-- 请选择属性字段 --</option>
          <option v-for="prop in availableProperties" :key="prop" :value="prop">{{ prop }}</option>
        </select>
      </div>
      
      <div class="label-style-section" v-if="labelOptions.showLabels">
        <div class="section-title">标签样式</div>
        
        <div class="style-row">
          <label>字号:</label>
          <div class="slider-container">
            <input 
              type="range" 
              min="8" 
              max="24" 
              step="1" 
              v-model.number="labelOptions.fontSize" 
              @input="handleLabelChange" />
            <span class="slider-value">{{ labelOptions.fontSize }}px</span>
          </div>
        </div>
        
        <div class="style-row">
          <label>颜色:</label>
          <div class="color-selector">
            <div 
              v-for="color in labelColors" 
              :key="color.id"
              :class="['color-box', { active: labelOptions.color === color.value }]"
              :style="{ backgroundColor: color.value }"
              @click="selectLabelColor(color.value)">
            </div>
          </div>
        </div>
        
        <div class="style-row">
          <label>背景:</label>
          <div class="style-controls">
            <label class="checkbox-label">
              <input type="checkbox" v-model="labelOptions.showBackground" @change="handleLabelChange">
              <span class="label-text">显示背景</span>
            </label>
            
            <div class="background-color-selector" v-if="labelOptions.showBackground">
              <div 
                v-for="color in backgroundColors" 
                :key="color.id"
                :class="['color-box small', { active: labelOptions.backgroundColor === color.value }]"
                :style="{ backgroundColor: color.value }"
                @click="selectBackgroundColor(color.value)">
              </div>
            </div>
          </div>
        </div>
        
        <div class="style-row">
          <label>位置:</label>
          <select v-model="labelOptions.verticalOrigin" @change="handleLabelChange">
            <option value="top">上方</option>
            <option value="center">居中</option>
            <option value="bottom">下方</option>
          </select>
        </div>
      </div>
      
      <div class="actions" v-if="labelOptions.showLabels">
        <button class="apply-btn" @click="applyLabels">应用</button>
        <button class="reset-btn" @click="resetLabels">重置</button>
      </div>
      
      <div class="label-info" v-if="showLabelCount">
        已显示 {{ labelCount }} 个标签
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

const emit = defineEmits(['labels-applied', 'labels-reset']);

const labelOptions = ref({
  showLabels: false,
  labelProperty: '',
  fontSize: 14,
  color: '#FFFFFF',
  showBackground: true,
  backgroundColor: 'rgba(42, 42, 58, 0.8)',
  verticalOrigin: 'bottom'
});

const labelCount = ref(0);
const showLabelCount = ref(false);

// 标签颜色选项 - 更新为更美观的颜色
const labelColors = [
  { id: 'white', value: '#FFFFFF' },      // 白色
  { id: 'yellow', value: '#FFEB3B' },     // 黄色
  { id: 'cyan', value: '#00BCD4' },       // 青色
  { id: 'lime', value: '#CDDC39' },       // 酸橙色
  { id: 'pink', value: '#E91E63' },       // 粉色
  { id: 'orange', value: '#FF9800' },     // 橙色
  { id: 'lightgreen', value: '#8BC34A' }, // 浅绿色
  { id: 'red', value: '#F44336' }         // 红色
];

// 背景颜色选项 - 更新为更美观的颜色
const backgroundColors = [
  { id: 'dark', value: 'rgba(42, 42, 58, 0.8)' },        // 暗蓝色
  { id: 'black', value: 'rgba(0, 0, 0, 0.7)' },          // 黑色
  { id: 'blue', value: 'rgba(33, 150, 243, 0.7)' },      // 蓝色
  { id: 'green', value: 'rgba(76, 175, 80, 0.7)' },      // 绿色
  { id: 'red', value: 'rgba(244, 67, 54, 0.7)' },        // 红色
  { id: 'purple', value: 'rgba(156, 39, 176, 0.7)' },    // 紫色
  { id: 'teal', value: 'rgba(0, 150, 136, 0.7)' },       // 青绿色
  { id: 'brown', value: 'rgba(121, 85, 72, 0.7)' }       // 棕色
];

// 获取可用属性
const availableProperties = computed(() => {
  if (!props.selectedData || !props.selectedData.entity) return [];
  
  try {
    const dataSource = props.selectedData.entity;
    if (!dataSource.entities) return [];
    
    const entities = dataSource.entities.values;
    if (!entities || entities.length === 0) return [];
    
    // 获取第一个实体的所有属性
    const properties = [];
    if (entities[0].properties) {
      const propertyNames = entities[0].properties.propertyNames;
      for (let i = 0; i < propertyNames.length; i++) {
        properties.push(propertyNames[i]);
      }
    }
    
    return properties;
  } catch (e) {
    console.warn('获取GeoJSON属性失败:', e);
    return [];
  }
});

// 选择标签颜色
const selectLabelColor = (color) => {
  labelOptions.value.color = color;
  handleLabelChange();
};

// 选择背景颜色
const selectBackgroundColor = (color) => {
  labelOptions.value.backgroundColor = color;
  handleLabelChange();
};

// 处理标签变化
const handleLabelChange = () => {
  // 如果取消显示标签，直接清空
  if (!labelOptions.value.showLabels) {
    resetLabels();
    return;
  }
};

// 应用标签
const applyLabels = () => {
  if (!props.selectedData || !props.selectedData.entity) return;
  
  try {
    const dataSource = props.selectedData.entity;
    if (!dataSource.entities) return;
    
    const entities = dataSource.entities.values;
    
    // 计数器
    let count = 0;
    
    // 应用标签到每个实体
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      
      // 确保entity有properties
      if (!entity.properties) continue;
      
      // 获取标签文本
      let labelText;
      try {
        if (entity.properties[labelOptions.value.labelProperty]) {
          labelText = entity.properties[labelOptions.value.labelProperty].getValue();
        }
      } catch (e) {
        console.warn(`获取实体 #${i} 标签文本失败:`, e);
        continue; // 跳过无法获取属性的实体
      }
      
      if (labelText === undefined || labelText === null || labelText === '') continue;
      
      console.log(`应用标签: ${labelText} 到实体 #${i}`);
      
      try {
        // 只处理多边形实体
        if (entity.polygon) {
          // 关键改进：使用BoundingSphere计算多边形中心
          const pointsArray = entity.polygon.hierarchy.getValue(Cesium.JulianDate.now()).positions;
          const centerPoint = Cesium.BoundingSphere.fromPoints(pointsArray).center;
          
          // 将中心点设置为实体的位置
          entity.position = centerPoint;
          
          // 为实体创建或更新标签
          entity.label = {
            text: labelText.toString(),
            font: `${labelOptions.value.fontSize}px sans-serif`,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            outlineWidth: 2,
            verticalOrigin: getVerticalOrigin(labelOptions.value.verticalOrigin),
            horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
            pixelOffset: getPixelOffset(labelOptions.value.verticalOrigin),
            showBackground: labelOptions.value.showBackground,
            backgroundColor: Cesium.Color.fromCssColorString(labelOptions.value.backgroundColor),
            backgroundPadding: new Cesium.Cartesian2(7, 5),
            fillColor: Cesium.Color.fromCssColorString(labelOptions.value.color),
            outlineColor: Cesium.Color.BLACK,
            // 增强可视性的关键属性
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
            // 可视距离条件，近处和远处都可见
            distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 10000000),
            // 缩放比例随距离变化，确保在各种距离下都有合适大小
            scaleByDistance: new Cesium.NearFarScalar(1000, 1.0, 5000000, 0.8),
            // 确保标签高度是贴地的
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
          };
          
          // 显式设置为可见
          entity.label.show = true;
          count++;
        }
      } catch (error) {
        console.error(`为实体 #${i} 创建标签失败:`, error);
      }
    }
    
    // 更新标签计数
    labelCount.value = count;
    showLabelCount.value = true;
    
    // 触发事件
    emit('labels-applied', {
      dataId: props.selectedData.id,
      options: { ...labelOptions.value },
      count: count
    });
    
    console.log(`成功应用 ${count} 个标签`);
    
    // 确保标签可见 - 强制更新视图
    if (props.viewer) {
      // 强制刷新视图以确保标签渲染
      setTimeout(() => {
        props.viewer.scene.requestRender();
        
        // 如果有对应的数据范围，适当缩放视图以查看标签
        if (count > 0) {
          try {
            props.viewer.zoomTo(dataSource, new Cesium.HeadingPitchRange(0, -Math.PI/4, 0));
          } catch (e) {
            console.warn('缩放到数据范围失败:', e);
          }
        }
      }, 100);
    }
    
  } catch (error) {
    console.error('应用GeoJSON标签失败:', error);
  }
};

// 重置标签
const resetLabels = () => {
  if (!props.selectedData || !props.selectedData.entity) return;
  
  try {
    const dataSource = props.selectedData.entity;
    if (!dataSource.entities) return;
    
    const entities = dataSource.entities.values;
    
    // 隐藏所有标签
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      if (entity.label) {
        entity.label.show = false;
      }
    }
    
    // 重置状态
    showLabelCount.value = false;
    labelCount.value = 0;
    
    // 触发事件
    emit('labels-reset', {
      dataId: props.selectedData.id
    });
    
  } catch (error) {
    console.error('重置GeoJSON标签失败:', error);
  }
};

// 获取垂直对齐方式
const getVerticalOrigin = (value) => {
  switch (value) {
    case 'top': return Cesium.VerticalOrigin.TOP;
    case 'center': return Cesium.VerticalOrigin.CENTER;
    case 'bottom': return Cesium.VerticalOrigin.BOTTOM;
    default: return Cesium.VerticalOrigin.BOTTOM;
  }
};

// 获取像素偏移
const getPixelOffset = (verticalOrigin) => {
  switch (verticalOrigin) {
    case 'top': return new Cesium.Cartesian2(0, 10);
    case 'center': return new Cesium.Cartesian2(0, 0);
    case 'bottom': return new Cesium.Cartesian2(0, -10);
    default: return new Cesium.Cartesian2(0, -10);
  }
};

// 重置状态
const resetState = () => {
  labelOptions.value = {
    showLabels: false,
    labelProperty: '',
    fontSize: 14,
    color: '#FFFFFF',
    showBackground: true,
    backgroundColor: 'rgba(42, 42, 58, 0.8)',
    verticalOrigin: 'bottom'
  };
  showLabelCount.value = false;
  labelCount.value = 0;
};

// 监听数据变化
watch(() => props.selectedData, (newData) => {
  if (newData) {
    // 检查新数据的标签状态，决定是否重置选项
    resetState();
  } else {
    // 无数据时重置
    resetState();
  }
}, { immediate: true });

</script>

<style scoped>
.geojson-labeler {
  background: linear-gradient(135deg, rgba(38, 38, 52, 0.85), rgba(30, 30, 42, 0.9));
  border-radius: 10px;
  padding: 15px;
  margin: 15px 0;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
  border: 1px solid rgba(124, 255, 203, 0.12);
  color: white;
}

.labeler-header {
  font-size: 15px;
  font-weight: 500;
  color: #7cffcb;
  margin-bottom: 15px;
  text-align: center;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  border-bottom: 1px solid rgba(124, 255, 203, 0.3);
  padding-bottom: 10px;
}

.no-selection-message {
  text-align: center;
  color: rgba(255, 255, 255, 0.6);
  font-size: 13px;
  padding: 20px 0;
  font-style: italic;
}

.control-group {
  margin-bottom: 15px;
  background-color: rgba(255, 255, 255, 0.03);
  border-radius: 8px;
  padding: 12px;
}

.checkbox-label {
  display: flex;
  align-items: center;
  cursor: pointer;
}

.label-text {
  margin-left: 8px;
  font-size: 14px;
}

.option-desc {
  margin-top: 8px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  padding-left: 24px;
}

.control-group label {
  display: block;
  margin-bottom: 8px;
  font-size: 14px;
}

.control-group select {
  width: 100%;
  padding: 8px 10px;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  font-size: 13px;
}

/* 下拉选项样式 */
.control-group select option {
  background-color: #2a2a3a;
  color: white;
  padding: 8px;
}

@supports (-moz-appearance:none) {
  .control-group select option {
    background-color: #2a2a3a;
    color: white;
  }
}

@supports (-webkit-appearance:none) {
  .control-group select option {
    background-color: #2a2a3a;
    color: white;
  }
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: rgba(124, 255, 203, 0.8);
  margin-bottom: 12px;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.2);
  padding-bottom: 6px;
}

.label-style-section {
  background-color: rgba(255, 255, 255, 0.04); /* 修复了这里的拼写错误，之前是"04" */
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
  border-left: 3px solid rgba(124, 255, 203, 0.3); /* 添加左侧边框美化 */
}

.style-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  padding: 4px 0; /* 添加内边距 */
}

.style-row:last-child {
  margin-bottom: 0;
}

.style-row label {
  width: 60px;
  font-size: 13px;
}

.style-row select {
  flex: 1;
  padding: 8px 10px;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  font-size: 13px;
}

.slider-container {
  flex: 1;
  display: flex;
  align-items: center;
}

.slider-container input[type="range"] {
  flex: 1;
  -webkit-appearance: none;
  appearance: none;
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.2);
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
  min-width: 40px;
  text-align: right;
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
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2); /* 添加阴影效果 */
}

.color-box.small {
  width: 20px;
  height: 20px;
}

.color-box:hover {
  transform: scale(1.1);
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.3); /* 悬停时增强阴影 */
}

.color-box.active {
  border-color: white;
  box-shadow: 0 0 8px rgba(255, 255, 255, 0.7); /* 选中状态增强发光效果 */
}

.style-controls {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.background-color-selector {
  padding-left: 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.actions {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.apply-btn {
  flex: 3;
  padding: 8px;
  background: linear-gradient(135deg, #4CAF50, #2E7D32);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2); /* 添加按钮阴影 */
}

.apply-btn:hover {
  background: linear-gradient(135deg, #5CBF60, #3E8D42);
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3); /* 悬停时增强阴影 */
}

.reset-btn {
  flex: 1;
  padding: 8px;
  background-color: rgba(255, 255, 255, 0.1);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1); /* 添加按钮阴影 */
}

.reset-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2); /* 悬停时增强阴影 */
}

.label-info {
  font-size: 12px;
  text-align: center;
  color: rgba(124, 255, 203, 0.8);
  padding: 8px;
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
}

@media (max-width: 500px) {
  .style-row {
    flex-direction: column;
    align-items: flex-start;
  }
  
  .style-row label {
    width: 100%;
    margin-bottom: 6px;
  }
}
</style>

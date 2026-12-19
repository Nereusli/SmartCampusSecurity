<template>
  <div class="analysis-panel campus-zoning-panel">
    <div class="panel-header">
      <div class="drag-indicator">⋮⋮</div>
      <span class="panel-title">
        <span class="title-icon">🏙️</span>
        校园分区管理
      </span>
      <button class="panel-close" @click="$emit('close')">✕</button>
    </div>
    
    <div class="panel-content">
      <!-- 错误提示信息 -->
      <div v-if="errorMessage" class="error-message">
        <span class="error-icon">⚠️</span>
        {{ errorMessage }}
      </div>

      <!-- 操作说明 -->
      <div class="instruction-box">
        <div class="instruction-title">
          <span class="instruction-icon">📋</span>
          操作说明
        </div>
        <div class="instruction-content">
          选择要显示的校园分区类型，系统将在地图上以3D墙体形式展示各功能区域。
        </div>
      </div>

      <!-- 分区控制区域 -->
      <div class="control-section">
        <div class="section-header">
          <span class="section-icon">🏗️</span>
          分区显示控制
        </div>
        
        <!-- 全局控制 -->
        <div class="global-controls">
          <button 
            class="control-button" 
            :class="{ active: allAreasVisible }"
            @click="toggleAllAreas"
          >
            <span class="button-icon">{{ allAreasVisible ? '👁️' : '👁️‍🗨️' }}</span>
            {{ allAreasVisible ? '隐藏所有分区' : '显示所有分区' }}
          </button>
          
          <button 
            class="control-button secondary" 
            @click="resetView"
          >
            <span class="button-icon">🎯</span>
            重置视角
          </button>
        </div>

        <!-- 分区类型选择 -->
        <div class="area-grid">
          <div 
            v-for="(area, key) in areaColors" 
            :key="key"
            class="area-card"
            :class="{ active: selectedAreas[key] }"
            @click="toggleArea(key)"
          >
            <div class="area-color-indicator" :style="{ backgroundColor: area.color }"></div>
            <div class="area-info">
              <div class="area-name">{{ getAreaName(key) }}</div>
              <div class="area-details">高度: {{ area.height }}m</div>
            </div>
            <div class="area-toggle">
              <span class="toggle-icon">{{ selectedAreas[key] ? '✅' : '⬜' }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 统计信息 -->
      <div v-if="hasVisibleAreas" class="stats-section">
        <div class="section-header">
          <span class="section-icon">📊</span>
          显示统计
        </div>
        <div class="stats-grid">
          <div class="stat-item">
            <div class="stat-label">已显示分区</div>
            <div class="stat-value">{{ visibleAreasCount }}/{{ totalAreasCount }}</div>
          </div>
          <div class="stat-item">
            <div class="stat-label">实体数量</div>
            <div class="stat-value">{{ totalEntitiesCount }}</div>
          </div>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="action-buttons">
        <button 
          class="action-button primary" 
          @click="refreshAreas"
          :disabled="isLoading"
        >
          <span class="button-icon">🔄</span>
          {{ isLoading ? '加载中...' : '刷新分区' }}
        </button>
        
        <button 
          class="action-button secondary" 
          @click="clearAllAreas"
          :disabled="!hasVisibleAreas"
        >
          <span class="button-icon">🗑️</span>
          清除所有
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import * as Cesium from 'cesium';
import { ref, defineProps, onMounted, onBeforeUnmount, watch, computed } from 'vue';

const props = defineProps({
  viewer: {
    type: Object,
    required: true,
  },
});

// 添加emit定义
const emit = defineEmits(['close'])

const areaEntities = ref({});
const errorMessage = ref(''); // 添加错误消息状态
const isLoading = ref(false);
const selectedAreas = ref({
  '宿舍': false,
  '教学楼': false,
  '图书馆': false,
  '活动中心': false,
  '国家重点实验室': false,
  '食堂': false,
  '运动场': false,
  '学院': false,
  '湖面':false,
});

// 区域颜色和高度配置
const areaColors = {
  '宿舍': { color: 'rgba(255, 99, 71, 0.7)', height: 40 },
  '教学楼': { color: 'rgba(0, 128, 128, 0.7)', height: 50 },
  '图书馆': { color: 'rgba(106, 90, 205, 0.7)', height: 70 },
  '活动中心': { color: 'rgba(255, 165, 0, 0.7)', height: 50 },
  '国家重点实验室': { color: 'rgba(0, 128, 0, 0.7)', height: 50 },
  '食堂': { color: 'rgba(255, 215, 0, 0.7)', height: 40 },
  '运动场': { color: 'rgba(70, 130, 180, 0.7)', height: 40 },
  '学院': { color: 'rgba(138, 43, 226, 0.7)', height: 40 },
  '湖面':{ color: 'rgba(70, 130, 180, 0.5)', height: 25 }, 
};

// 计算属性
const allAreasVisible = computed(() => {
  return Object.values(selectedAreas.value).every(visible => visible);
});

const hasVisibleAreas = computed(() => {
  return Object.values(selectedAreas.value).some(visible => visible);
});

const visibleAreasCount = computed(() => {
  return Object.values(selectedAreas.value).filter(visible => visible).length;
});

const totalAreasCount = computed(() => {
  return Object.keys(areaColors).length;
});

const totalEntitiesCount = computed(() => {
  return Object.values(areaEntities.value).reduce((total, entities) => {
    return total + (entities ? entities.length : 0);
  }, 0);
});

const getAreaName = (key) => key;

// 显示错误消息的辅助函数
const showError = (message) => {
  errorMessage.value = message;
  console.error(message);
  // 5秒后自动清除错误消息
  setTimeout(() => {
    errorMessage.value = '';
  }, 5000);
};

// 显示警告消息的辅助函数
const showWarning = (message) => {
  errorMessage.value = message;
  console.warn(message);
  // 3秒后自动清除警告消息
  setTimeout(() => {
    errorMessage.value = '';
  }, 3000);
};

// 加载 GeoJSON 文件
const loadAreaGeoJson = async (areaName) => {
  try {
    // 使用新的文件名（带 _1 后缀）
    const response = await fetch(`/area/json/${areaName}_1.json`);
    if (!response.ok) {
      showError(`无法加载 ${areaName} 区域数据，状态码: ${response.status}`);
      throw new Error(`无法加载 ${areaName} 区域数据，状态码: ${response.status}`);
    }

    const data = await response.json();
    console.log(`Loaded GeoJSON for ${areaName}:`, data);

    if (!data || !data.features || data.features.length === 0) {
      showWarning(`${areaName} 区域数据为空`);
      return null;
    }

    // 验证坐标有效性
    data.features.forEach((feature, index) => {
      if (feature.geometry.type !== 'LineString') {
        console.warn(`Invalid geometry type for ${areaName}-${index}:`, feature.geometry.type);
        return;
      }
      feature.geometry.coordinates.forEach((coord, coordIndex) => {
        const [lon, lat] = coord;
        if (isNaN(lon) || isNaN(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90) {
          console.warn(`Invalid coordinate at ${areaName}-${index}-${coordIndex}:`, coord);
        }
      });
    });

    return data;
  } catch (error) {
    showError(`加载 ${areaName} 区域失败: ${error.message}`);
    console.error(`加载 ${areaName} 区域失败:`, error.message);
    return null;
  }
};

// 创建区域墙体
const createAreaWall = (areaName, geoJsonData) => {
  if (!props.viewer || !geoJsonData) {
    console.error('Invalid viewer or geoJsonData:', { viewer: props.viewer, geoJsonData });
    return null;
  }

  const areaConfig = areaColors[areaName];
  if (!areaConfig) {
    console.error('Invalid area config for:', areaName);
    return null;
  }

  console.log(`Creating wall for ${areaName}`);
  const entities = [];

  geoJsonData.features.forEach((feature, index) => {
    if (feature.geometry.type !== 'LineString') {
      console.warn(`Unsupported geometry type for ${areaName}-${index}:`, feature.geometry.type);
      return;
    }

    let coordinates = feature.geometry.coordinates;

    // 验证坐标数量
    if (!coordinates || coordinates.length < 3) {
      console.warn(`Insufficient coordinates for ${areaName}-${index}:`, coordinates);
      return;
    }

    // 确保路径闭合
    if (
      coordinates[0][0] !== coordinates[coordinates.length - 1][0] ||
      coordinates[0][1] !== coordinates[coordinates.length - 1][1]
    ) {
      console.log(`Closing path for ${areaName}-${index}`);
      coordinates = [...coordinates, coordinates[0]];
    } else {
      console.log(`Path already closed for ${areaName}-${index}`);
    }

    console.log(`Coordinates for ${areaName}-${index}:`, coordinates);

    // 创建墙体
    const wall = props.viewer.entities.add({
      name: `${areaName}-${index}`,
      wall: {
        positions: Cesium.Cartesian3.fromDegreesArrayHeights(
          coordinates.flatMap(coord => [coord[0], coord[1], 0])
        ),
        maximumHeights: Array(coordinates.length).fill(areaConfig.height),
        minimumHeights: Array(coordinates.length).fill(0),
        material: Cesium.Color.fromCssColorString(areaConfig.color),
        outline: true,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
      },
    });

    entities.push(wall);

    // 创建顶部标签
    const centerPos = calculateCenter(coordinates);
    const label = props.viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(centerPos[0], centerPos[1], areaConfig.height + 10),
      label: {
        text: areaName,
        font: '14px sans-serif',
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
        pixelOffset: new Cesium.Cartesian2(0, -10),
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 5000),
      },
    });

    entities.push(label);
  });

  return entities;
};

// 计算坐标中心
const calculateCenter = (coordinates) => {
  let sumX = 0;
  let sumY = 0;

  coordinates.forEach(coord => {
    sumX += coord[0];
    sumY += coord[1];
  });

  return [sumX / coordinates.length, sumY / coordinates.length];
};

// 切换单个区域
const toggleArea = async (areaName) => {
  if (!props.viewer) {
    console.error('Viewer not initialized');
    showError('Cesium viewer 未初始化');
    return;
  }

  selectedAreas.value[areaName] = !selectedAreas.value[areaName];
  console.log(`Toggling area: ${areaName}, selected: ${selectedAreas.value[areaName]}`);

  if (areaEntities.value[areaName]) {
    areaEntities.value[areaName].forEach(entity => {
      entity.show = selectedAreas.value[areaName];
    });
    return;
  }

  if (selectedAreas.value[areaName]) {
    isLoading.value = true;
    try {
      const geoJsonData = await loadAreaGeoJson(areaName);
      if (geoJsonData) {
        const entities = createAreaWall(areaName, geoJsonData);
        if (entities && entities.length > 0) {
          areaEntities.value[areaName] = entities;
        } else {
          console.warn(`No entities created for ${areaName}`);
          showWarning(`无法为 ${areaName} 创建实体`);
          selectedAreas.value[areaName] = false;
        }
      } else {
        selectedAreas.value[areaName] = false;
      }
    } finally {
      isLoading.value = false;
    }
  }
};

// 切换所有区域
const toggleAllAreas = async () => {
  const newState = !allAreasVisible.value;
  
  for (const areaName in selectedAreas.value) {
    selectedAreas.value[areaName] = newState;
    
    if (areaEntities.value[areaName]) {
      areaEntities.value[areaName].forEach(entity => {
        entity.show = newState;
      });
    } else if (newState) {
      await toggleArea(areaName);
    }
  }
};

// 重置视角
const resetView = () => {
  if (props.viewer) {
    props.viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(114.61315, 30.438881, 2000),
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-45),
      },
      duration: 2.0
    });
  }
};

// 刷新分区
const refreshAreas = async () => {
  isLoading.value = true;
  try {
    // 清除现有实体
    clearAllAreas();
    
    // 重新加载所有选中的分区
    for (const areaName in selectedAreas.value) {
      if (selectedAreas.value[areaName]) {
        await toggleArea(areaName);
      }
    }
  } finally {
    isLoading.value = false;
  }
};

// 清除所有分区
const clearAllAreas = () => {
  if (props.viewer) {
    for (const areaName in areaEntities.value) {
      if (areaEntities.value[areaName]) {
        areaEntities.value[areaName].forEach(entity => {
          props.viewer.entities.remove(entity);
        });
      }
    }
  }
  
  areaEntities.value = {};
  for (const areaName in selectedAreas.value) {
    selectedAreas.value[areaName] = false;
  }
};

// 初始加载
onMounted(() => {
  if (!props.viewer) {
    console.error('Viewer prop is not initialized');
    showError('Cesium viewer 未初始化');
    return;
  }

  console.log('CampusZoning component mounted, viewer:', props.viewer);
  resetView();
});

// 清理资源
onBeforeUnmount(() => {
  clearAllAreas();
});

// 监听 viewer 变化
watch(() => props.viewer, (newViewer) => {
  if (newViewer && hasVisibleAreas.value) {
    console.log('Viewer changed, re-loading areas');
    refreshAreas();
  }
});
</script>

<style scoped>
/* 基础面板样式 - 参考 BufferAnalysis.vue */
.analysis-panel {
  position: fixed;
  top: 20px;
  right: 20px;
  width: 380px;
  max-height: 85vh;
  background: rgba(30, 30, 40, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 12px;
  z-index: 1000;
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  color: white;
  font-size: 13px;
  overflow: hidden;
  transition: all 0.3s ease;
}

.panel-header {
  display: flex;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(0, 0, 0, 0.3);
  cursor: move;
}

.drag-indicator {
  color: rgba(255, 255, 255, 0.4);
  margin-right: 12px;
  font-size: 14px;
  line-height: 1;
}

.panel-title {
  display: flex;
  align-items: center;
  font-weight: 600;
  font-size: 15px;
  color: #7cffcb;
  flex: 1;
}

.title-icon {
  margin-right: 8px;
  font-size: 16px;
}

.panel-close {
  background: none;
  border: none;
  color: #ff6b6b;
  font-size: 18px;
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  transition: all 0.2s;
  line-height: 1;
}

.panel-close:hover {
  background: rgba(255, 107, 107, 0.2);
  transform: scale(1.1);
}

.panel-content {
  padding: 20px;
  max-height: calc(85vh - 70px);
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(124, 255, 203, 0.3) transparent;
}

.panel-content::-webkit-scrollbar {
  width: 6px;
}

.panel-content::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb {
  background: rgba(124, 255, 203, 0.4);
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb:hover {
  background: rgba(124, 255, 203, 0.6);
}

/* 错误消息样式 */
.error-message {
  display: flex;
  align-items: center;
  background: rgba(255, 77, 79, 0.15);
  color: #ff6b6b;
  border: 1px solid rgba(255, 107, 107, 0.3);
  border-radius: 8px;
  padding: 12px 16px;
  margin-bottom: 16px;
  font-size: 13px;
  animation: slideIn 0.3s ease-out;
}

.error-icon {
  margin-right: 8px;
  font-size: 16px;
}

@keyframes slideIn {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}

/* 操作说明 */
.instruction-box {
  background: rgba(124, 255, 203, 0.1);
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 20px;
}

.instruction-title {
  display: flex;
  align-items: center;
  font-weight: 600;
  color: #7cffcb;
  margin-bottom: 8px;
  font-size: 14px;
}

.instruction-icon {
  margin-right: 8px;
  font-size: 16px;
}

.instruction-content {
  color: rgba(255, 255, 255, 0.9);
  line-height: 1.5;
  font-size: 13px;
}

/* 控制区域 */
.control-section {
  margin-bottom: 20px;
}

.section-header {
  display: flex;
  align-items: center;
  font-weight: 600;
  font-size: 14px;
  color: #7cffcb;
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(124, 255, 203, 0.2);
}

.section-icon {
  margin-right: 8px;
  font-size: 16px;
}

/* 全局控制 */
.global-controls {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}

.control-button {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 8px;
  background: rgba(124, 255, 203, 0.1);
  color: #7cffcb;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 13px;
  flex: 1;
  justify-content: center;
}

.control-button.active {
  background: rgba(124, 255, 203, 0.2);
  border-color: rgba(124, 255, 203, 0.5);
}

.control-button.secondary {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.3);
  color: rgba(255, 255, 255, 0.9);
}

.control-button:hover {
  background: rgba(124, 255, 203, 0.2);
  border-color: rgba(124, 255, 203, 0.5);
  transform: translateY(-1px);
}

.control-button.secondary:hover {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.5);
}

.button-icon {
  margin-right: 6px;
  font-size: 14px;
}

/* 分区网格 */
.area-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.area-card {
  display: flex;
  align-items: center;
  padding: 12px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.area-card:hover {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(124, 255, 203, 0.3);
  transform: translateY(-1px);
}

.area-card.active {
  background: rgba(124, 255, 203, 0.15);
  border-color: rgba(124, 255, 203, 0.4);
}

.area-color-indicator {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  margin-right: 12px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  flex-shrink: 0;
}

.area-info {
  flex: 1;
}

.area-name {
  font-weight: 600;
  font-size: 14px;
  color: white;
  margin-bottom: 2px;
}

.area-details {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.area-toggle {
  margin-left: 8px;
}

.toggle-icon {
  font-size: 16px;
}

/* 统计信息 */
.stats-section {
  margin-bottom: 20px;
}

.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.stat-item {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
  padding: 12px;
  text-align: center;
}

.stat-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-bottom: 4px;
}

.stat-value {
  font-size: 16px;
  font-weight: 600;
  color: #7cffcb;
}

/* 操作按钮 */
.action-buttons {
  display: flex;
  gap: 12px;
}

.action-button {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px 16px;
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 8px;
  background: rgba(124, 255, 203, 0.1);
  color: #7cffcb;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 13px;
  flex: 1;
}

.action-button.primary {
  background: rgba(124, 255, 203, 0.2);
}

.action-button.secondary {
  background: rgba(255, 107, 107, 0.1);
  border-color: rgba(255, 107, 107, 0.3);
  color: #ff6b6b;
}

.action-button:hover:not(:disabled) {
  background: rgba(124, 255, 203, 0.3);
  border-color: rgba(124, 255, 203, 0.5);
  transform: translateY(-1px);
}

.action-button.secondary:hover:not(:disabled) {
  background: rgba(255, 107, 107, 0.2);
  border-color: rgba(255, 107, 107, 0.5);
}

.action-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
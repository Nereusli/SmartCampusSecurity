<template>
  <div id="flood-analysis" class="flood-analysis" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">🌊</i> 洪水模拟分析
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>

    <div class="panel-content">
      <div class="status-message" v-if="statusMessage">
        <div v-html="statusMessage"></div>
      </div>

      <div class="control-section">
        <!-- 绘制控制 -->
        <div class="control-group">
          <button class="draw-btn" @click="startDrawing" :disabled="isDrawing || hasAnalysisResult"
            :class="{ active: isDrawing }">
            <i class="btn-icon">✏️</i> 绘制分析区域
          </button>
          <div class="hint-text" v-if="isDrawing">
            左键点击添加点，右键点击完成绘制
          </div>
        </div>

        <!-- 高度信息显示 -->
        <div class="terrain-info" v-if="terrainInfo.valid">
          <div class="info-item">
            <span class="info-label">区域最低高程:</span>
            <span class="info-value">{{ terrainInfo.minHeight.toFixed(2) }} 米</span>
          </div>
          <div class="info-item">
            <span class="info-label">区域最高高程:</span>
            <span class="info-value">{{ terrainInfo.maxHeight.toFixed(2) }} 米</span>
          </div>
        </div>

        <!-- 高度设置 -->
        <div class="setting-group" v-if="terrainInfo.valid && !hasAnalysisResult">
          <label>预警水位高度 (米):</label>
          <div class="input-with-range">
            <input type="number" v-model.number="warningHeight" :min="terrainInfo.minHeight"
              :max="terrainInfo.maxHeight" step="0.5" @input="validateWarningHeight" />
            <input type="range" v-model.number="warningHeight" :min="terrainInfo.minHeight" :max="terrainInfo.maxHeight"
              step="0.5" />
          </div>
          <div class="range-labels">
            <span>{{ terrainInfo.minHeight.toFixed(0) }}m</span>
            <span>{{ terrainInfo.maxHeight.toFixed(0) }}m</span>
          </div>
        </div>

        <!-- 淹没速度设置 -->
        <div class="setting-group" v-if="terrainInfo.valid && !hasAnalysisResult">
          <label>淹没速度:</label>
          <select v-model="floodSpeed">
            <option value="0.1">极慢 (0.1 米/秒)</option>
            <option value="0.5">慢 (0.5 米/秒)</option>
            <option value="1">中等 (1 米/秒)</option>
            <option value="2">快 (2 米/秒)</option>
            <option value="5">极快 (5 米/秒)</option>
          </select>
        </div>
      </div>

      <!-- 淹没分析控制 -->
      <div class="actions" v-if="terrainInfo.valid">
        <button class="start-btn" @click="startFloodAnalysis" :disabled="isDrawing || hasAnalysisResult">
          <i class="btn-icon">🌊</i> 开始淹没分析
        </button>
        <button class="pause-btn" @click="togglePause" :disabled="!hasAnalysisResult || !isSimulating">
          <i class="btn-icon">⏸️</i> 暂停
        </button>
        <button class="resume-btn" @click="togglePause" :disabled="!hasAnalysisResult || isSimulating">
          <i class="btn-icon">▶️</i> 继续
        </button>
        <button class="clear-btn" @click="clearAnalysis" :disabled="isDrawing && !hasAnalysisResult">
          <i class="btn-icon">🗑️</i> 清除
        </button>
      </div>

      <!-- 淹没进度 -->
      <div class="flood-progress" v-if="hasAnalysisResult">
        <div class="progress-title">
          当前水位高度: <span class="height-value">{{ currentWaterHeight.toFixed(2) }} 米</span>
        </div>
        <div class="progress-bar-container">
          <div class="progress-bar" :style="{ width: waterHeightPercentage + '%' }"
            :class="{ warning: isAboveWarningHeight }">
          </div>
        </div>
        <div class="progress-labels">
          <span>{{ terrainInfo.minHeight.toFixed(0) }}m</span>
          <span class="warning-marker" :style="{ left: warningHeightPercentage + '%' }">
            预警线 ({{ warningHeight.toFixed(0) }}m)
          </span>
          <span>{{ terrainInfo.maxHeight.toFixed(0) }}m</span>
        </div>
      </div>

      <!-- 分析结果 -->
      <div class="analysis-result" v-if="hasAnalysisResult && analysisStats.valid">
        <div class="result-title">淹没分析统计</div>
        <div class="result-item">
          <span class="result-label">淹没面积:</span>
          <span class="result-value">{{ formatArea(analysisStats.floodedArea) }}</span>
        </div>
        <div class="result-item">
          <span class="result-label">淹没比例:</span>
          <span class="result-value">{{ (analysisStats.floodedPercentage * 100).toFixed(1) }}%</span>
        </div>
        <div class="result-item">
          <span class="result-label">淹没体积:</span>
          <span class="result-value">{{ formatVolume(analysisStats.floodedVolume) }}</span>
        </div>
        <div class="result-item" :class="{ 'warning-text': isAboveWarningHeight }">
          <span class="result-label">预警状态:</span>
          <span class="result-value warning-status" v-if="isAboveWarningHeight">
            ⚠️ 已超过预警水位
          </span>
          <span class="result-value" v-else>
            ✅ 安全水位
          </span>
        </div>
      </div>
    </div>
  </div>

  <!-- 全屏加载状态 -->
  <LoadingSpinner v-if="isProcessing" overlay text="洪水淹没分析计算中..." spinnerStyle="rhombus" />
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import * as Cesium from 'cesium';
import * as turf from '@turf/turf';
import LoadingSpinner from '@/views/demo/Cesium/components/common/LoadingSpinner.vue';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// 状态变量
const isDrawing = ref(false);
const hasAnalysisResult = ref(false);
const isSimulating = ref(false);
const statusMessage = ref('');
const isProcessing = ref(false); // 添加处理状态

// 绘制相关变量
const activeShapePoints = ref([]);
const activeShape = ref(null);
const floatingPoint = ref(null);
const drawHandler = ref(null);
const tempEntities = ref([]);

// 高程信息
const terrainInfo = ref({
  valid: false,
  minHeight: 0,
  maxHeight: 0
});

// 淹没分析参数
const warningHeight = ref(0);
const floodSpeed = ref('1');
const currentWaterHeight = ref(0);
const floodEntity = ref(null);
const animationTimer = ref(null);

// 分析统计结果
const analysisStats = ref({
  valid: false,
  floodedArea: 0,
  floodedPercentage: 0,
  floodedVolume: 0,
  totalArea: 0
});

// 计算水位高度百分比
const waterHeightPercentage = computed(() => {
  if (!terrainInfo.value.valid) return 0;

  const min = terrainInfo.value.minHeight;
  const max = terrainInfo.value.maxHeight;
  const height = currentWaterHeight.value;

  return ((height - min) / (max - min)) * 100;
});

// 计算预警高度百分比
const warningHeightPercentage = computed(() => {
  if (!terrainInfo.value.valid) return 0;

  const min = terrainInfo.value.minHeight;
  const max = terrainInfo.value.maxHeight;

  return ((warningHeight.value - min) / (max - min)) * 100;
});

// 判断是否超过预警高度
const isAboveWarningHeight = computed(() => {
  return currentWaterHeight.value >= warningHeight.value;
});

// 开始绘制
const startDrawing = () => {
  clearAnalysis();
  isDrawing.value = true;
  statusMessage.value = '左键点击添加点，右键点击完成绘制';

  // 开启深度检测
  props.viewer.scene.globe.depthTestAgainstTerrain = true;

  // 创建事件处理器
  drawHandler.value = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);

  // 左键点击添加点
  drawHandler.value.setInputAction((event) => {
    const earthPosition = props.viewer.scene.pickPosition(event.position);
    if (!Cesium.defined(earthPosition)) return;

    if (activeShapePoints.value.length === 0) {
      // 第一个点，创建浮动点和动态多边形
      floatingPoint.value = createPoint(earthPosition);
      activeShapePoints.value.push(earthPosition);

      // 动态形状
      const dynamicPositions = new Cesium.CallbackProperty(() => {
        return new Cesium.PolygonHierarchy(activeShapePoints.value);
      }, false);

      activeShape.value = drawShape(dynamicPositions);
    }

    // 添加新点
    activeShapePoints.value.push(earthPosition);
    tempEntities.value.push(createPoint(earthPosition));

  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  // 鼠标移动更新浮动点
  drawHandler.value.setInputAction((event) => {
    if (Cesium.defined(floatingPoint.value)) {
      const newPosition = props.viewer.scene.pickPosition(event.endPosition);
      if (Cesium.defined(newPosition)) {
        floatingPoint.value.position.setValue(newPosition);

        // 更新动态形状的最后一个点
        if (activeShapePoints.value.length > 0) {
          activeShapePoints.value.pop();
          activeShapePoints.value.push(newPosition);
        }
      }
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

  // 右键完成绘制
  drawHandler.value.setInputAction(() => {
    // 至少需要3个点形成多边形
    if (activeShapePoints.value.length < 3) {
      statusMessage.value = '至少需要3个点才能形成有效区域';
      return;
    }

    // 闭合多边形
    activeShapePoints.value.pop();

    // 绘制最终的多边形
    const polygon = drawShape(activeShapePoints.value);
    tempEntities.value.push(polygon);

    // 绘制边界线
    const polyline = drawPolyline([...activeShapePoints.value, activeShapePoints.value[0]]);
    tempEntities.value.push(polyline);

    // 获取区域高程信息
    getAreaTerrainInfo(activeShapePoints.value);

    // 清理临时实体和事件处理器
    props.viewer.entities.remove(floatingPoint.value);
    props.viewer.entities.remove(activeShape.value);
    floatingPoint.value = null;
    activeShape.value = null;

    // 销毁事件处理器
    drawHandler.value.destroy();
    drawHandler.value = null;

    isDrawing.value = false;
    statusMessage.value = '区域绘制完成，正在分析地形...';

  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
};

// 创建点实体
const createPoint = (position) => {
  const point = props.viewer.entities.add({
    position: position,
    point: {
      color: Cesium.Color.SKYBLUE,
      pixelSize: 8,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
    }
  });

  return point;
};

// 绘制多边形
const drawShape = (positionData) => {
  const shape = props.viewer.entities.add({
    polygon: {
      hierarchy: Array.isArray(positionData)
        ? new Cesium.PolygonHierarchy(positionData)
        : positionData,
      material: Cesium.Color.fromBytes(64, 157, 253, 80),
      outline: true,
      outlineColor: Cesium.Color.SKYBLUE,
      outlineWidth: 2,
      height: 0
    }
  });

  return shape;
};

// 绘制线
const drawPolyline = (positions) => {
  return props.viewer.entities.add({
    polyline: {
      positions: positions,
      width: 2.0,
      material: Cesium.Color.SKYBLUE,
      clampToGround: true
    }
  });
};

// 获取区域地形高程信息
const getAreaTerrainInfo = async (positions) => {
  isProcessing.value = true;

  try {
    // 添加短暂延迟，确保加载动画有时间显示
    await new Promise(resolve => setTimeout(resolve, 50));

    // 转换多边形顶点为地理坐标数组
    const geoPositions = [];
    for (let i = 0; i < positions.length; i++) {
      const cartographic = Cesium.Cartographic.fromCartesian(positions[i]);
      const lon = Cesium.Math.toDegrees(cartographic.longitude);
      const lat = Cesium.Math.toDegrees(cartographic.latitude);
      geoPositions.push([lon, lat]);
    }

    // 闭合多边形
    if (geoPositions.length > 0 &&
      (geoPositions[0][0] !== geoPositions[geoPositions.length - 1][0] ||
        geoPositions[0][1] !== geoPositions[geoPositions.length - 1][1])) {
      geoPositions.push(geoPositions[0]);
    }

    // 使用turf创建线
    const line = turf.lineString(geoPositions);

    // 分割线以获取更详细的点采样
    const chunk = turf.lineChunk(line, 10, { units: 'meters' });

    // 提取所有点
    const samplingPoints = [];
    chunk.features.forEach(feature => {
      feature.geometry.coordinates.forEach(coord => {
        samplingPoints.push(Cesium.Cartographic.fromDegrees(coord[0], coord[1]));
      });
    });

    // 计算多边形总面积
    const polygon = turf.polygon([geoPositions]);
    const totalArea = turf.area(polygon);

    // 采样地形高程
    const updatedPositions = await Cesium.sampleTerrainMostDetailed(props.viewer.terrainProvider, samplingPoints);

    // 提取最高和最低高程
    const heights = updatedPositions.map(pos => pos.height);
    const minHeight = Math.min(...heights);
    const maxHeight = Math.max(...heights);

    // 更新高程信息
    terrainInfo.value = {
      valid: true,
      minHeight,
      maxHeight,
      samplingPoints: updatedPositions
    };

    // 设置预警高度为中间值
    warningHeight.value = minHeight + (maxHeight - minHeight) * 0.7;

    // 更新统计信息的总面积
    analysisStats.value.totalArea = totalArea;

    statusMessage.value = '地形分析完成，请设置预警高度和淹没速度';

  } catch (error) {
    console.error('地形分析错误:', error);
    statusMessage.value = '地形分析失败: ' + error.message;
  } finally {
    isProcessing.value = false;
  }
};

// 验证预警高度
const validateWarningHeight = () => {
  if (!terrainInfo.value.valid) return;

  const min = terrainInfo.value.minHeight;
  const max = terrainInfo.value.maxHeight;

  if (warningHeight.value < min) {
    warningHeight.value = min;
  } else if (warningHeight.value > max) {
    warningHeight.value = max;
  }
};

// 修改状态消息显示方法，添加加载动画
const showStatusWithLoading = (message, isLoading = false) => {
  if (isLoading) {
    statusMessage.value = `<div class="status-loading"><LoadingSpinner size="20" :text="null" />${message}</div>`;
  } else {
    statusMessage.value = message;
  }
};

// 开始淹没分析
const startFloodAnalysis = async () => {
  if (!terrainInfo.value.valid || activeShapePoints.value.length < 3) {
    statusMessage.value = '请先绘制有效的分析区域';
    return;
  }

  // 设置正在处理状态
  isProcessing.value = true;

  try {
    // 添加短暂延迟，确保加载动画有时间显示
    await new Promise(resolve => setTimeout(resolve, 50));

    // 将预警高度可视化
    const warningEntity = props.viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy([...activeShapePoints.value, activeShapePoints.value[0]]),
        material: Cesium.Color.fromBytes(255, 165, 0, 100), // 橙色半透明
        outlineColor: Cesium.Color.RED,
        outline: true,
        height: warningHeight.value,
        extrudedHeight: warningHeight.value + 0.2 // 稍微增加厚度以便可见
      }
    });

    tempEntities.value.push(warningEntity);

    // 创建洪水淹没实体
    currentWaterHeight.value = terrainInfo.value.minHeight;

    // 使用回调属性动态更新高度
    floodEntity.value = props.viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy([...activeShapePoints.value, activeShapePoints.value[0]]),
        material: Cesium.Color.fromBytes(64, 157, 253, 150), // 蓝色半透明
        extrudedHeight: new Cesium.CallbackProperty(() => {
          return currentWaterHeight.value;
        }, false)
      }
    });

    tempEntities.value.push(floodEntity.value);

    // 启动动画
    isSimulating.value = true;
    hasAnalysisResult.value = true;

    // 飞到适当位置以查看3D效果
    props.viewer.flyTo(floodEntity.value, {
      offset: new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(45), // 朝向角度
        Cesium.Math.toRadians(-45), // 俯仰角度
        0 // 距离
      ),
      duration: 1.5
    });

    // 启动淹没动画
    startFloodAnimation();

    // 使用加载动画
    showStatusWithLoading('淹没分析开始', true);
  } finally {
    // 分析开始后关闭全屏加载状态
    isProcessing.value = false;
  }
};

// 启动淹没动画
const startFloodAnimation = () => {
  if (animationTimer.value) {
    clearInterval(animationTimer.value);
  }

  animationTimer.value = setInterval(() => {
    // 更新水位高度
    currentWaterHeight.value += parseFloat(floodSpeed.value);

    // 保持精度一致
    const precision = floodSpeed.value.includes('.') ?
      floodSpeed.value.split('.')[1].length : 0;
    currentWaterHeight.value = parseFloat(currentWaterHeight.value.toFixed(precision));

    // 更新分析统计
    updateFloodStats();

    // 检查是否达到最大高度
    if (currentWaterHeight.value >= terrainInfo.value.maxHeight) {
      currentWaterHeight.value = terrainInfo.value.maxHeight;
      clearInterval(animationTimer.value);
      animationTimer.value = null;
      isSimulating.value = false;
      statusMessage.value = '淹没分析完成，已达到最大高度';
    }

    // 请求场景渲染更新
    props.viewer.scene.requestRender();

  }, 1000); // 每秒更新
};

// 更新淹没统计数据
const updateFloodStats = () => {
  if (!terrainInfo.value.valid || !analysisStats.value.totalArea) return;

  // 计算已淹没区域的面积百分比
  // 这是一个简化的计算，假设地形是均匀分布的
  // 在实际应用中可能需要更复杂的地形分析
  const heightRange = terrainInfo.value.maxHeight - terrainInfo.value.minHeight;
  const floodedHeight = currentWaterHeight.value - terrainInfo.value.minHeight;
  const percentage = floodedHeight / heightRange;

  // 估算淹没面积
  const floodedArea = analysisStats.value.totalArea * percentage;

  // 估算淹没体积
  // 使用简化的棱柱体积计算
  const floodedVolume = floodedArea * (floodedHeight / 2);

  // 更新统计数据
  analysisStats.value = {
    valid: true,
    floodedArea,
    floodedPercentage: percentage,
    floodedVolume,
    totalArea: analysisStats.value.totalArea
  };
};

// 暂停/继续淹没分析
const togglePause = () => {
  if (isSimulating.value) {
    // 暂停
    if (animationTimer.value) {
      clearInterval(animationTimer.value);
      animationTimer.value = null;
    }
    isSimulating.value = false;
    statusMessage.value = '淹没分析已暂停';
  } else {
    // 继续
    startFloodAnimation();
    isSimulating.value = true;
    statusMessage.value = '淹没分析继续';
  }
};

// 清除分析
const clearAnalysis = () => {
  // 停止动画
  if (animationTimer.value) {
    clearInterval(animationTimer.value);
    animationTimer.value = null;
  }

  // 清除所有临时实体
  tempEntities.value.forEach(entity => {
    props.viewer.entities.remove(entity);
  });
  tempEntities.value = [];

  // 清除浮动点和动态形状
  if (floatingPoint.value) {
    props.viewer.entities.remove(floatingPoint.value);
    floatingPoint.value = null;
  }

  if (activeShape.value) {
    props.viewer.entities.remove(activeShape.value);
    activeShape.value = null;
  }

  // 清除洪水实体
  if (floodEntity.value) {
    props.viewer.entities.remove(floodEntity.value);
    floodEntity.value = null;
  }

  // 重置状态
  activeShapePoints.value = [];
  terrainInfo.value = { valid: false, minHeight: 0, maxHeight: 0 };
  currentWaterHeight.value = 0;
  warningHeight.value = 0;
  isDrawing.value = false;
  hasAnalysisResult.value = false;
  isSimulating.value = false;
  statusMessage.value = '';

  // 重置分析统计
  analysisStats.value = {
    valid: false,
    floodedArea: 0,
    floodedPercentage: 0,
    floodedVolume: 0,
    totalArea: 0
  };

  // 清除事件处理器
  if (drawHandler.value) {
    drawHandler.value.destroy();
    drawHandler.value = null;
  }
};

// 格式化面积
const formatArea = (squareMeters) => {
  if (squareMeters >= 1000000) {
    return (squareMeters / 1000000).toFixed(2) + ' 平方公里';
  } else {
    return squareMeters.toFixed(0) + ' 平方米';
  }
};

// 格式化体积
const formatVolume = (cubicMeters) => {
  if (cubicMeters >= 1000000) {
    return (cubicMeters / 1000000).toFixed(2) + ' 百万立方米';
  } else {
    return cubicMeters.toFixed(0) + ' 立方米';
  }
};

// 组件挂载时
onMounted(() => {
  // 初始化
});

// 组件卸载前清理资源
onBeforeUnmount(() => {
  clearAnalysis();
});
</script>

<style scoped>
.flood-analysis {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 360px;
  max-width: 95vw;
  max-height: 80vh;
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

.status-message {
  background-color: rgba(0, 0, 0, 0.2);
  padding: 10px;
  border-radius: 6px;
  text-align: center;
  margin-bottom: 15px;
  font-size: 14px;
  font-weight: 500;
  color: #7cffcb;
}

.control-section {
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
}

.control-group {
  margin-bottom: 12px;
}

.draw-btn {
  width: 100%;
  padding: 10px;
  background-color: rgba(0, 123, 255, 0.7);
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

.draw-btn:hover:not(:disabled) {
  background-color: rgba(0, 123, 255, 0.9);
}

.draw-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.draw-btn.active {
  background-color: rgba(40, 167, 69, 0.7);
}

.btn-icon {
  margin-right: 5px;
  font-style: normal;
}

.hint-text {
  margin-top: 8px;
  font-size: 12px;
  color: rgba(255, 255, 193, 0.8);
  text-align: center;
}

.terrain-info {
  background-color: rgba(0, 0, 0, 0.1);
  padding: 10px;
  border-radius: 6px;
  margin-top: 10px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 5px;
  font-size: 13px;
}

.info-label {
  color: rgba(255, 255, 255, 0.7);
}

.info-value {
  color: #7cffcb;
  font-weight: 500;
}

.setting-group {
  margin-top: 12px;
}

.setting-group label {
  display: block;
  margin-bottom: 5px;
  font-size: 13px;
}

.setting-group input[type="number"],
.setting-group select {
  width: 100%;
  padding: 8px;
  margin-bottom: 8px;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  font-size: 14px;
}

.setting-group select {
  cursor: pointer;
}

.setting-group select option {
  background-color: #1e1f30;
  color: white;
}

.input-with-range {
  display: flex;
  flex-direction: column;
}

.input-with-range input[type="range"] {
  margin-top: 8px;
  -webkit-appearance: none;
  height: 5px;
  background: rgba(0, 123, 255, 0.3);
  border-radius: 2px;
}

.input-with-range input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: rgba(0, 123, 255, 0.8);
  cursor: pointer;
}

.range-labels {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 3px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 15px;
}

.start-btn {
  flex: 3;
  padding: 10px;
  background: linear-gradient(135deg, #0d6efd, #0a58ca);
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

.start-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #0b5ed7, #0a4fb8);
}

.pause-btn,
.resume-btn {
  flex: 1;
  padding: 10px;
  background-color: rgba(255, 193, 7, 0.7);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
}

.pause-btn:hover:not(:disabled),
.resume-btn:hover:not(:disabled) {
  background-color: rgba(255, 193, 7, 0.9);
}

.clear-btn {
  flex: 1;
  padding: 10px;
  background-color: rgba(220, 53, 69, 0.7);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
}

.clear-btn:hover:not(:disabled) {
  background-color: rgba(220, 53, 69, 0.9);
}

.start-btn:disabled,
.pause-btn:disabled,
.resume-btn:disabled,
.clear-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.flood-progress {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 15px;
}

.progress-title {
  text-align: center;
  margin-bottom: 10px;
  font-size: 14px;
}

.height-value {
  color: #7cffcb;
  font-weight: 500;
}

.progress-bar-container {
  height: 10px;
  background-color: rgba(255, 255, 255, 0.1);
  border-radius: 5px;
  overflow: hidden;
  margin-bottom: 5px;
}

.progress-bar {
  height: 100%;
  background: linear-gradient(to right, #0d6efd, #0dcaf0);
  border-radius: 5px;
  transition: width 0.3s ease;
}

.progress-bar.warning {
  background: linear-gradient(to right, #ffc107, #dc3545);
}

.progress-labels {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
  position: relative;
}

.warning-marker {
  position: absolute;
  transform: translateX(-50%);
  border-left: 1px dashed #ffc107;
  padding-left: 5px;
  color: #ffc107;
  font-size: 10px;
}

.analysis-result {
  background-color: rgba(124, 255, 203, 0.1);
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 8px;
  padding: 12px;
  margin-top: 15px;
}

.result-title {
  font-size: 14px;
  font-weight: 600;
  color: rgba(124, 255, 203, 0.9);
  margin-bottom: 10px;
  text-align: center;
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

.result-label {
  color: rgba(255, 255, 255, 0.8);
}

.result-value {
  color: rgba(124, 255, 203, 0.9);
  font-weight: 500;
}

.warning-text .result-label,
.warning-status {
  color: #ffc107 !important;
}

.status-loading {
  display: flex;
  align-items: center;
  gap: 10px;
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
  .flood-analysis {
    width: 90vw;
    left: 5vw;
    right: 5vw;
  }
}
</style>

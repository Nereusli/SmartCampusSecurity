<template>
  <div id="line-of-sight-analysis" class="line-of-sight-analysis" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">🔭</i> 通视分析
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>

    <div class="panel-content">
      <div class="status-message" v-if="statusMessage">
        {{ statusMessage }}
      </div>

      <div class="control-section">
        <div class="control-group">
          <label>观察点高度偏移:</label>
          <div class="slider-container">
            <input type="range" min="0" max="50" step="0.5" v-model.number="observerHeightOffset"
              :disabled="analysisActive">
            <span class="slider-value">{{ observerHeightOffset }}米</span>
          </div>
        </div>

        <div class="control-group">
          <label>目标点高度偏移:</label>
          <div class="slider-container">
            <input type="range" min="0" max="50" step="0.5" v-model.number="targetHeightOffset"
              :disabled="analysisActive">
            <span class="slider-value">{{ targetHeightOffset }}米</span>
          </div>
        </div>

        <div class="control-group">
          <label class="checkbox-label">
            <input type="checkbox" v-model="showTerrainProfile" :disabled="analysisActive">
            <span>显示地形剖面</span>
          </label>
        </div>
      </div>

      <div class="visualization-section">
        <div class="control-group">
          <label>可视线段颜色:</label>
          <div class="color-picker">
            <div v-for="color in visibleColors" :key="color.value"
              :class="['color-option', { active: visibleLineColor === color.value }]"
              :style="{ backgroundColor: color.value }" @click="visibleLineColor = color.value">
            </div>
          </div>
        </div>

        <div class="control-group">
          <label>不可视线段颜色:</label>
          <div class="color-picker">
            <div v-for="color in invisibleColors" :key="color.value"
              :class="['color-option', { active: invisibleLineColor === color.value }]"
              :style="{ backgroundColor: color.value }" @click="invisibleLineColor = color.value">
            </div>
          </div>
        </div>

        <div class="control-group">
          <label>线宽:</label>
          <div class="slider-container">
            <input type="range" min="1" max="10" step="1" v-model.number="lineWidth" :disabled="analysisActive">
            <span class="slider-value">{{ lineWidth }}px</span>
          </div>
        </div>
      </div>

      <div class="actions">
        <button class="start-btn" @click="startAnalysis" :disabled="analysisActive || analyzing">
          <i class="btn-icon">{{ analyzing ? '⏳' : '▶️' }}</i>
          {{ analyzing ? '分析中...' : '开始分析' }}
        </button>
        <button class="clear-btn" @click="clearAnalysis" :disabled="!analysisActive && !analyzing">
          <i class="btn-icon">🗑️</i>
          清除
        </button>
      </div>

      <div class="instruction" v-if="!analysisActive && !analyzing">
        点击"开始分析"按钮，然后在地图上选择观察点和目标点
      </div>

      <div v-if="analysisResult" class="analysis-result">
        <div class="result-title">通视分析结果</div>
        <div class="result-item">
          <span class="result-label">通视状态:</span>
          <span class="result-value" :class="getVisibilityClass(analysisResult.isVisible)">
            {{ getVisibilityStatus(analysisResult.isVisible) }}
          </span>
        </div>
        <div class="result-item">
          <span class="result-label">两点距离:</span>
          <span class="result-value">{{ formatDistance(analysisResult.distance) }}</span>
        </div>

        <div v-if="!analysisResult.isVisible" class="obstacle-info">
          <div class="result-subtitle">障碍物信息</div>
          <div class="result-item">
            <span class="result-label">遮挡点距离:</span>
            <span class="result-value">
              {{ formatDistance(analysisResult.obstacleDistance) }}
            </span>
          </div>
          <div class="result-item">
            <span class="result-label">遮挡点高度:</span>
            <span class="result-value">
              {{ formatHeight(analysisResult.obstacleHeight) }}
            </span>
          </div>
        </div>

        <!-- 使用新的地形剖面图组件 -->
        <TerrainProfiler v-if="showTerrainProfile" :viewer="viewer" lineColor="#FFEB3B" profileColor="#7cffcb"
          ref="terrainProfilerRef" />
      </div>

      <!-- 需要时添加加载动画 - 使用方块交换样式 -->
      <LoadingSpinner v-if="analyzing" :overlay="true" text="通视分析计算中..." spinnerStyle="squares" />
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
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

// 控制参数
const observerHeightOffset = ref(1.7); // 观察点高度偏移(人眼高度)
const targetHeightOffset = ref(0); // 目标点高度偏移
const lineWidth = ref(3); // 线宽
const visibleLineColor = ref('#4CAF50'); // 可见线段颜色
const invisibleLineColor = ref('#F44336'); // 不可见线段颜色
const showTerrainProfile = ref(true); // 是否显示地形剖面

// 状态
const analysisActive = ref(false); // 是否处于分析状态
const analyzing = ref(false); // 是否正在分析中
const statusMessage = ref(''); // 状态消息
const analysisResult = ref(null); // 分析结果
const terrainProfile = ref([]); // 地形剖面数据
const profileChartRef = ref(null); // 地形剖面图表引用

// 可见线段颜色选项
const visibleColors = [
  { value: '#4CAF50' }, // 绿色
  { value: '#2196F3' }, // 蓝色
  { value: '#FFEB3B' }, // 黄色
  { value: '#00BCD4' }, // 青色
  { value: '#FFA726' }  // 橙色
];

// 不可见线段颜色选项
const invisibleColors = [
  { value: '#F44336' }, // 红色
  { value: '#9C27B0' }, // 紫色
  { value: '#757575' }, // 灰色
  { value: '#795548' }, // 棕色
  { value: '#212121' }  // 黑色
];

// 分析相关变量
let handler = null;
let observerPoint = null; // 观察点位置
let targetPoint = null; // 目标点位置
let lineOfSightEntity = null; // 通视线实体
let obstacleEntity = null; // 障碍点实体
let pointEntities = []; // 点实体
let pickedPositions = []; // 拾取的点位置
let positionLabel = null; // 位置提示标签
let terrainSamplePositions = []; // 地形采样点位置
let profileChartInstance = null; // 地形剖面图表实例

// 格式化函数
const formatDistance = (meters) => {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} 公里`;
  } else {
    return `${Math.round(meters)} 米`;
  }
};

const formatHeight = (meters) => {
  return `${meters.toFixed(2)} 米`;
};

const getVisibilityStatus = (isVisible) => {
  return isVisible ? '可见' : '不可见';
};

const getVisibilityClass = (isVisible) => {
  return isVisible ? 'visible' : 'invisible';
};

// 剖面图组件引用
const terrainProfilerRef = ref(null);

// 开始分析
const startAnalysis = () => {
  clearAnalysis();
  analysisActive.value = true;
  statusMessage.value = '请在地图上点击选择观察点位置';

  // 创建鼠标事件处理器
  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  setupMouseEventHandlers();
};

// 设置鼠标事件处理器
const setupMouseEventHandlers = () => {
  // 鼠标左键点击事件
  handler.setInputAction((event) => {
    const cartesian = props.viewer.scene.pickPosition(event.position);
    if (!Cesium.defined(cartesian)) return;

    if (!observerPoint) {
      // 第一次点击选择观察点
      observerPoint = cartesian;
      pickedPositions.push(cartesian);
      createPointEntity(cartesian, 'A', Cesium.Color.GREEN, '观察点');
      statusMessage.value = '请选择目标点位置';
    } else if (!targetPoint) {
      // 第二次点击选择目标点
      targetPoint = cartesian;
      pickedPositions.push(cartesian);
      createPointEntity(cartesian, 'B', Cesium.Color.RED, '目标点');
      statusMessage.value = '正在计算通视情况...';
      // 执行通视分析
      performLineOfSightAnalysis();
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  // 鼠标移动事件
  handler.setInputAction((event) => {
    const cartesian = props.viewer.scene.pickPosition(event.endPosition);
    if (!Cesium.defined(cartesian)) return;

    if (!observerPoint) {
      // 显示提示标签
      updateOrCreatePositionLabel(cartesian, '点击选择观察点位置');
    } else if (!targetPoint) {
      // 更新提示标签
      updateOrCreatePositionLabel(cartesian, '点击选择目标点位置');

      // 动态显示预览线
      updatePreviewLine(cartesian);
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
};

// 创建或更新位置标签
const updateOrCreatePositionLabel = (position, text) => {
  if (!positionLabel) {
    positionLabel = props.viewer.entities.add({
      position: position,
      label: {
        text: text,
        font: '14px sans-serif',
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -10),
        showBackground: true,
        backgroundColor: new Cesium.Color(0.165, 0.165, 0.165, 0.8),
        backgroundPadding: new Cesium.Cartesian2(7, 5),
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      }
    });
  } else {
    positionLabel.position = position;
    positionLabel.label.text = text;
  }
};

// 创建点实体
const createPointEntity = (position, text, color, labelText = '') => {
  const pointEntity = props.viewer.entities.add({
    position: position,
    point: {
      pixelSize: 10,
      color: color,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
    },
    label: {
      text: text,
      font: '16px sans-serif',
      fillColor: Cesium.Color.WHITE,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      pixelOffset: new Cesium.Cartesian2(0, -12),
      showBackground: true,
      backgroundColor: color.withAlpha(0.7),
      backgroundPadding: new Cesium.Cartesian2(7, 5),
      disableDepthTestDistance: Number.POSITIVE_INFINITY
    }
  });

  // 如果有额外的标签文本，再添加一个标签
  if (labelText) {
    const labelEntity = props.viewer.entities.add({
      position: position,
      label: {
        text: labelText,
        font: '12px sans-serif',
        fillColor: Cesium.Color.WHITE,
        style: Cesium.LabelStyle.FILL,
        verticalOrigin: Cesium.VerticalOrigin.TOP,
        pixelOffset: new Cesium.Cartesian2(0, 12),
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      }
    });
    pointEntities.push(labelEntity);
  }

  pointEntities.push(pointEntity);
};

// 更新预览线
const updatePreviewLine = (targetPosition) => {
  // 清除之前的预览线
  if (lineOfSightEntity) {
    props.viewer.entities.remove(lineOfSightEntity);
  }

  // 创建新的预览线
  lineOfSightEntity = props.viewer.entities.add({
    polyline: {
      positions: [observerPoint, targetPosition],
      width: lineWidth.value,
      material: new Cesium.PolylineDashMaterialProperty({
        color: Cesium.Color.YELLOW
      }),
      clampToGround: false
    }
  });
};

// 执行通视分析
const performLineOfSightAnalysis = async () => {
  analyzing.value = true;

  try {
    // 应用高度偏移
    const observerCartographic = Cesium.Cartographic.fromCartesian(observerPoint);
    const targetCartographic = Cesium.Cartographic.fromCartesian(targetPoint);

    observerCartographic.height += observerHeightOffset.value;
    targetCartographic.height += targetHeightOffset.value;

    const adjustedObserverPoint = Cesium.Cartesian3.fromRadians(
      observerCartographic.longitude,
      observerCartographic.latitude,
      observerCartographic.height
    );

    const adjustedTargetPoint = Cesium.Cartesian3.fromRadians(
      targetCartographic.longitude,
      targetCartographic.latitude,
      targetCartographic.height
    );

    // 计算直线距离
    const distance = Cesium.Cartesian3.distance(adjustedObserverPoint, adjustedTargetPoint);

    // 计算通视线
    const result = await computeLineOfSight(adjustedObserverPoint, adjustedTargetPoint);

    // 绘制通视线和障碍点
    drawLineOfSight(result);

    // 设置分析结果
    analysisResult.value = {
      isVisible: result.isVisible,
      distance: distance,
      obstacleDistance: result.obstacleDistance,
      obstacleHeight: result.obstacleHeight
    };

    // 如果启用了地形剖面图，自动生成剖面图
    if (showTerrainProfile.value && terrainProfilerRef.value) {
      // 如果之前有剖面图，先清除
      terrainProfilerRef.value.clearProfile();

      // 等待下一个渲染周期，确保组件已经准备好
      await nextTick();

      // 使用分析中选择的两个点自动生成剖面图
      terrainProfilerRef.value.generateProfileFromPoints([observerPoint, targetPoint]);
    }

  } catch (error) {
    console.error('通视分析失败:', error);
    statusMessage.value = '分析出错: ' + error.message;
  } finally {
    analyzing.value = false;

    // 清除临时提示标签
    if (positionLabel) {
      props.viewer.entities.remove(positionLabel);
      positionLabel = null;
    }

    // 清除鼠标事件处理器
    if (handler) {
      handler.destroy();
      handler = null;
    }
  }
};

// 计算通视情况
const computeLineOfSight = async (observerPosition, targetPosition) => {
  // 创建从观察点到目标点的射线
  const direction = Cesium.Cartesian3.normalize(
    Cesium.Cartesian3.subtract(targetPosition, observerPosition, new Cesium.Cartesian3()),
    new Cesium.Cartesian3()
  );

  const ray = new Cesium.Ray(observerPosition, direction);

  // 射线与地形的交点
  const result = props.viewer.scene.pickFromRay(ray, []);

  // 计算障碍物信息
  let isVisible = true;
  let obstacleDistance = 0;
  let obstaclePosition = null;
  let obstacleHeight = 0;

  if (Cesium.defined(result) && result.position) {
    // 计算射线与地形交点到观察点的距离
    const intersectionDistance = Cesium.Cartesian3.distance(observerPosition, result.position);

    // 计算观察点到目标点的距离
    const targetDistance = Cesium.Cartesian3.distance(observerPosition, targetPosition);

    // 如果交点距离小于目标距离，说明视线被地形阻挡
    if (intersectionDistance < targetDistance * 0.99) { // 添加一点容差
      isVisible = false;
      obstacleDistance = intersectionDistance;
      obstaclePosition = result.position;

      // 计算障碍物高度
      const obstacleCartographic = Cesium.Cartographic.fromCartesian(obstaclePosition);
      obstacleHeight = obstacleCartographic.height;
    }
  }

  return {
    isVisible,
    obstacleDistance,
    obstaclePosition,
    obstacleHeight
  };
};

// 绘制通视线
const drawLineOfSight = (result) => {
  // 移除之前的通视线
  if (lineOfSightEntity) {
    props.viewer.entities.remove(lineOfSightEntity);
  }

  // 移除之前的障碍点
  if (obstacleEntity) {
    props.viewer.entities.remove(obstacleEntity);
  }

  // 应用高度偏移
  const observerCartographic = Cesium.Cartographic.fromCartesian(observerPoint);
  const targetCartographic = Cesium.Cartographic.fromCartesian(targetPoint);

  observerCartographic.height += observerHeightOffset.value;
  targetCartographic.height += targetHeightOffset.value;

  const adjustedObserverPoint = Cesium.Cartesian3.fromRadians(
    observerCartographic.longitude,
    observerCartographic.latitude,
    observerCartographic.height
  );

  const adjustedTargetPoint = Cesium.Cartesian3.fromRadians(
    targetCartographic.longitude,
    targetCartographic.latitude,
    targetCartographic.height
  );

  if (result.isVisible) {
    // 如果可见，绘制单一颜色的线
    lineOfSightEntity = props.viewer.entities.add({
      polyline: {
        positions: [adjustedObserverPoint, adjustedTargetPoint],
        width: lineWidth.value,
        material: Cesium.Color.fromCssColorString(visibleLineColor.value),
        clampToGround: false
      }
    });
  } else {
    // 如果不可见，绘制两段不同颜色的线
    // 可见部分: 观察点到障碍点
    const visibleLine = props.viewer.entities.add({
      polyline: {
        positions: [adjustedObserverPoint, result.obstaclePosition],
        width: lineWidth.value,
        material: Cesium.Color.fromCssColorString(visibleLineColor.value),
        clampToGround: false
      }
    });

    // 不可见部分: 障碍点到目标点
    const invisibleLine = props.viewer.entities.add({
      polyline: {
        positions: [result.obstaclePosition, adjustedTargetPoint],
        width: lineWidth.value,
        material: Cesium.Color.fromCssColorString(invisibleLineColor.value),
        clampToGround: false
      }
    });

    // 创建障碍点标记
    obstacleEntity = props.viewer.entities.add({
      position: result.obstaclePosition,
      point: {
        pixelSize: 12,
        color: Cesium.Color.YELLOW,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2
      },
      label: {
        text: '障碍点',
        font: '12px sans-serif',
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -10),
        showBackground: true,
        backgroundColor: new Cesium.Color(0.7, 0.7, 0, 0.7),
        backgroundPadding: new Cesium.Cartesian2(7, 5),
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      }
    });

    // 保存实体引用
    lineOfSightEntity = visibleLine;
    pointEntities.push(invisibleLine);
    pointEntities.push(obstacleEntity);
  }
};

// 清除通视分析
const clearAnalysis = () => {
  // 清除所有实体
  if (lineOfSightEntity) {
    props.viewer.entities.remove(lineOfSightEntity);
    lineOfSightEntity = null;
  }

  if (obstacleEntity) {
    props.viewer.entities.remove(obstacleEntity);
    obstacleEntity = null;
  }

  // 清除点实体
  pointEntities.forEach(entity => {
    props.viewer.entities.remove(entity);
  });
  pointEntities = [];

  // 清除标签
  if (positionLabel) {
    props.viewer.entities.remove(positionLabel);
    positionLabel = null;
  }

  // 清除地形剖面图
  if (profileChartRef.value) {
    profileChartRef.value.innerHTML = '';
  }

  // 如果有剖面图组件引用，调用其清除方法
  if (terrainProfilerRef.value) {
    terrainProfilerRef.value.clearProfile();
  }

  // 重置状态
  observerPoint = null;
  targetPoint = null;
  pickedPositions = [];
  analysisActive.value = false;
  statusMessage.value = '';
  analysisResult.value = null;
  terrainProfile.value = [];
};

// 在组件卸载时清理资源
onBeforeUnmount(() => {
  clearAnalysis();

  if (handler) {
    handler.destroy();
    handler = null;
  }
});
</script>

<style scoped>
.line-of-sight-analysis {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 350px;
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

.control-section,
.visualization-section {
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
}

.control-group {
  margin-bottom: 12px;
}

.control-group:last-child {
  margin-bottom: 0;
}

.control-group label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.9);
}

.slider-container {
  display: flex;
  align-items: center;
}

.slider-container input {
  flex: 1;
  -webkit-appearance: none;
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
  min-width: 40px;
  text-align: right;
}

.checkbox-label {
  display: flex;
  align-items: center;
  cursor: pointer;
}

.checkbox-label input {
  margin-right: 8px;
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

.actions {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.start-btn {
  flex: 3;
  padding: 10px;
  background: linear-gradient(135deg, #4CAF50, #2E7D32);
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
  background: linear-gradient(135deg, #5CBF60, #3E8D42);
  transform: translateY(-1px);
}

.start-btn:disabled {
  background: linear-gradient(135deg, #999, #777);
  cursor: not-allowed;
  opacity: 0.7;
}

.clear-btn {
  flex: 1;
  padding: 10px;
  background-color: rgba(255, 255, 255, 0.1);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
  display: flex;
  justify-content: center;
  align-items: center;
}

.clear-btn:hover:not(:disabled) {
  background-color: rgba(255, 255, 255, 0.2);
}

.clear-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-icon {
  margin-right: 5px;
  font-style: normal;
}

.instruction {
  text-align: center;
  background-color: rgba(0, 0, 0, 0.2);
  padding: 12px;
  border-radius: 6px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.9);
  margin-top: 5px;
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

.result-subtitle {
  font-size: 13px;
  font-weight: 500;
  color: rgba(124, 255, 203, 0.8);
  margin: 12px 0 8px 0;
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

.result-value.visible {
  color: #4CAF50;
}

.result-value.invisible {
  color: #F44336;
}

.obstacle-info {
  border-top: 1px dashed rgba(255, 255, 255, 0.2);
  margin-top: 10px;
  padding-top: 5px;
}

.terrain-profile {
  border-top: 1px dashed rgba(255, 255, 255, 0.2);
  margin-top: 10px;
  padding-top: 5px;
}

.profile-chart {
  width: 100%;
  height: 150px;
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 4px;
  margin-top: 8px;
  overflow: hidden;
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
  .line-of-sight-analysis {
    width: 90vw;
    left: 5vw;
    right: 5vw;
  }
}
</style>

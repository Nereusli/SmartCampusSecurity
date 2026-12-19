<template>
  <div id="viewshed-analysis-plus" class="viewshed-panel" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">👁️‍🗨️</i> 可视域分析 Plus
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>

    <div class="panel-content">
      <div class="status-message" v-if="statusMessage">
        {{ statusMessage }}
      </div>

      <div class="control-section">
        <div class="control-group">
          <label>分析模式:</label>
          <div class="mode-selector">
            <div :class="['mode-option', { active: analysisMode === 'camera' }]" @click="analysisMode = 'camera'">
              <i class="mode-icon">📷</i>
              <span>相机位置</span>
            </div>
            <div :class="['mode-option', { active: analysisMode === 'interactive' }]"
              @click="analysisMode = 'interactive'">
              <i class="mode-icon">👆</i>
              <span>交互选点</span>
            </div>
          </div>
        </div>

        <div class="control-group">
          <label>视角范围:</label>
          <div class="slider-container">
            <input type="range" min="30" max="120" step="5" v-model.number="viewAngle" :disabled="analysisActive">
            <span class="slider-value">{{ viewAngle }}°</span>
          </div>
        </div>

        <div class="control-group">
          <label>可视距离:</label>
          <div class="input-group">
            <input type="number" min="100" max="10000" step="100" v-model.number="viewDistance"
              :disabled="analysisActive">
            <span class="input-unit">米</span>
          </div>
        </div>
      </div>

      <div class="visualization-section">
        <div class="control-group">
          <label>可视区域颜色:</label>
          <div class="color-picker">
            <div v-for="color in visibleColors" :key="color.value"
              :class="['color-option', { active: visibleColor === color.value }]"
              :style="{ backgroundColor: color.value }" @click="visibleColor = color.value">
            </div>
          </div>
        </div>

        <div class="control-group">
          <label>不可视区域颜色:</label>
          <div class="color-picker">
            <div v-for="color in invisibleColors" :key="color.value"
              :class="['color-option', { active: invisibleColor === color.value }]"
              :style="{ backgroundColor: color.value }" @click="invisibleColor = color.value">
            </div>
          </div>
        </div>

        <div class="control-group">
          <label>透明度:</label>
          <div class="slider-container">
            <input type="range" min="0.1" max="0.9" step="0.1" v-model.number="opacity">
            <span class="slider-value">{{ opacity }}</span>
          </div>
        </div>
      </div>

      <div class="actions">
        <button class="start-btn" @click="startAnalysis" :disabled="analysisActive">
          <i class="btn-icon">▶️</i>
          开始分析
        </button>
        <button class="clear-btn" @click="clearViewshed" :disabled="!analysisActive">
          <i class="btn-icon">🗑️</i>
          清除
        </button>
      </div>

      <div class="instruction" v-if="!analysisActive">
        {{ analysisMode === 'camera' ?
          '点击"开始分析"后将使用当前相机位置进行分析' :
          '点击"开始分析"后，请先点击观察点，然后拖动确定视线方向' }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import * as Cesium from 'cesium';
import ViewshedAnalysis from './ViewshedAnalysisPlus'

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// 状态变量
const statusMessage = ref('');
const analysisActive = ref(false);
const analysisMode = ref('camera'); // 'camera' 或 'interactive'
let viewshedInstance = null;
let handler = null;

// 保存原始的交互状态，以便恢复
let originalCesiumMouseSettings = {
  enableRotate: true,
  enableTranslate: true,
  enableZoom: true,
  enableTilt: true,
  enableLook: true
};

// 交互模式的变量
let viewPoint = null; // 观察点位置
let viewDirection = null; // 视线方向点
let viewshedLabel = null; // 临时标签
let previewEntity = null; // 预览实体
let isDragging = false;

// 分析参数
const viewAngle = ref(90);
const viewDistance = ref(2000);
const opacity = ref(0.5);
const visibleColor = ref('#4CAF50'); // 可见区域默认仍为绿色
const invisibleColor = ref('#FFFFFF'); // 不可见区域默认改为白色

// 可见区域颜色选项
const visibleColors = [
  { value: '#4CAF50' }, // 绿色
  { value: '#2196F3' }, // 蓝色
  { value: '#FFEB3B' }, // 黄色
  { value: '#00BCD4' }, // 青色
  { value: '#FFA726' }  // 橙色
];

// 不可见区域颜色选项
const invisibleColors = [
  { value: '#FFFFFF' }, // 白色（新的默认值）
  { value: '#F44336' }, // 红色
  { value: '#9C27B0' }, // 紫色
  { value: '#757575' }, // 灰色
  { value: '#795548' }  // 棕色
];

// 开始分析
const startAnalysis = () => {
  if (!props.viewer) {
    statusMessage.value = "Cesium视图未初始化";
    return;
  }

  // 清除之前的分析结果
  clearViewshed();
  analysisActive.value = true;

  if (analysisMode.value === 'camera') {
    // 使用相机位置的模式
    runCameraBasedViewshed();
  } else {
    // 交互选点的模式
    setupInteractiveViewshed();
  }
};

// 基于相机位置的可视域分析
const runCameraBasedViewshed = () => {
  try {
    statusMessage.value = "正在计算可视域...";

    const camera = props.viewer.scene.camera;
    const start = Cesium.Cartesian3.clone(camera.position);
    const end = Cesium.Cartesian3.add(
      start,
      Cesium.Cartesian3.multiplyByScalar(camera.directionWC, viewDistance.value, new Cesium.Cartesian3()),
      new Cesium.Cartesian3()
    );

    // 创建可视域分析实例
    const visibleAreaColor = Cesium.Color.fromCssColorString(visibleColor.value).withAlpha(opacity.value);
    const invisibleAreaColor = Cesium.Color.fromCssColorString(invisibleColor.value).withAlpha(opacity.value);

    viewshedInstance = new ViewshedAnalysis(props.viewer, {
      viewPosition: start,
      viewPositionEnd: end,
      viewDistance: viewDistance.value,
      horizontalViewAngle: viewAngle.value,
      verticalViewAngle: 60,
      visibleAreaColor: visibleAreaColor,
      invisibleAreaColor: invisibleAreaColor
    });

    viewshedInstance.add();
    statusMessage.value = "可视域分析完成";
  } catch (error) {
    statusMessage.value = `分析出错: ${error.message}`;
    console.error('可视域分析失败:', error);
    analysisActive.value = false;
  }
};

// 设置交互式可视域分析
const setupInteractiveViewshed = () => {
  statusMessage.value = "请点击并拖动鼠标设置观察点和视线方向";

  // 禁用Cesium默认的鼠标控制功能
  disableCesiumMouseControls();

  // 创建鼠标事件处理器
  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);

  // 鼠标左键按下事件
  handler.setInputAction(event => {
    // 使用场景的拾取方法获取坐标
    let position;
    const cartesian = props.viewer.scene.pickPosition(event.position);

    // 检查拾取结果是否有效
    if (Cesium.defined(cartesian)) {
      position = cartesian;
    } else {
      // 备用方法：从深度获取位置
      const ray = props.viewer.camera.getPickRay(event.position);
      if (ray) {
        position = props.viewer.scene.globe.pick(ray, props.viewer.scene);
      }
    }

    // 如果仍然无法获取有效位置，则退出
    if (!Cesium.defined(position)) {
      statusMessage.value = "无法获取点击位置，请重试";
      return;
    }

    // 保存有效的观察点位置
    viewPoint = position;
    console.log("观察点位置:", viewPoint);

    // 添加观察点标记
    addViewPointMarker(position);

    // 开始拖动
    isDragging = true;

    statusMessage.value = "拖动鼠标设置视线方向，松开确认";

  }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

  // 鼠标移动事件
  handler.setInputAction(event => {
    if (!isDragging || !viewPoint) return;

    // 同样使用两种方法尝试获取有效位置
    let position;
    const cartesian = props.viewer.scene.pickPosition(event.endPosition);

    if (Cesium.defined(cartesian)) {
      position = cartesian;
    } else {
      const ray = props.viewer.camera.getPickRay(event.endPosition);
      if (ray) {
        position = props.viewer.scene.globe.pick(ray, props.viewer.scene);
      }
    }

    // 确保获取到有效位置
    if (!Cesium.defined(position)) return;

    // 更新方向
    updateViewDirection(position);

  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

  // 鼠标左键释放事件
  handler.setInputAction(event => {
    if (!isDragging || !viewPoint) return;

    // 同样使用两种方法尝试获取有效位置
    let position;
    const cartesian = props.viewer.scene.pickPosition(event.position);

    if (Cesium.defined(cartesian)) {
      position = cartesian;
    } else {
      const ray = props.viewer.camera.getPickRay(event.position);
      if (ray) {
        position = props.viewer.scene.globe.pick(ray, props.viewer.scene);
      }
    }

    // 确保获取到有效位置
    if (!Cesium.defined(position)) {
      statusMessage.value = "无法获取视线方向，请重试";
      return;
    }

    isDragging = false;
    viewDirection = position;
    console.log("视线方向点:", viewDirection);

    // 执行可视域分析
    performViewshedAnalysis();

    // 清理事件处理器
    if (handler) {
      handler.destroy();
      handler = null;
    }

  }, Cesium.ScreenSpaceEventType.LEFT_UP);
};

// 禁用Cesium默认的鼠标控制功能
const disableCesiumMouseControls = () => {
  const scene = props.viewer.scene;

  // 保存当前设置，以便后续恢复
  originalCesiumMouseSettings = {
    enableRotate: scene.screenSpaceCameraController.enableRotate,
    enableTranslate: scene.screenSpaceCameraController.enableTranslate,
    enableZoom: scene.screenSpaceCameraController.enableZoom,
    enableTilt: scene.screenSpaceCameraController.enableTilt,
    enableLook: scene.screenSpaceCameraController.enableLook
  };

  // 禁用默认的鼠标控制
  scene.screenSpaceCameraController.enableRotate = false;
  scene.screenSpaceCameraController.enableTranslate = false;
  scene.screenSpaceCameraController.enableZoom = true; // 保留缩放功能
  scene.screenSpaceCameraController.enableTilt = false;
  scene.screenSpaceCameraController.enableLook = false;

  // 添加状态提示
  statusMessage.value = "已暂时禁用地图平移和旋转，请点击选择观察点";
};

// 恢复Cesium默认的鼠标控制功能
const restoreCesiumMouseControls = () => {
  const scene = props.viewer.scene;

  // 恢复原始设置
  scene.screenSpaceCameraController.enableRotate = originalCesiumMouseSettings.enableRotate;
  scene.screenSpaceCameraController.enableTranslate = originalCesiumMouseSettings.enableTranslate;
  scene.screenSpaceCameraController.enableZoom = originalCesiumMouseSettings.enableZoom;
  scene.screenSpaceCameraController.enableTilt = originalCesiumMouseSettings.enableTilt;
  scene.screenSpaceCameraController.enableLook = originalCesiumMouseSettings.enableLook;

  statusMessage.value = "已恢复地图控制";
};

// 添加观察点标记
const addViewPointMarker = (position) => {
  props.viewer.entities.add({
    position: position,
    point: {
      pixelSize: 10,
      color: Cesium.Color.YELLOW,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2
    },
    label: {
      text: '观察点',
      font: '14px sans-serif',
      fillColor: Cesium.Color.WHITE,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      pixelOffset: new Cesium.Cartesian2(0, -12),
      disableDepthTestDistance: Number.POSITIVE_INFINITY
    }
  });
};

// 更新视线方向
const updateViewDirection = (position) => {
  // 移除之前的预览实体
  if (previewEntity) {
    props.viewer.entities.remove(previewEntity);
  }

  // 创建新的预览实体 - 视线方向线
  previewEntity = props.viewer.entities.add({
    polyline: {
      positions: [viewPoint, position],
      width: 2,
      material: new Cesium.PolylineDashMaterialProperty({
        color: Cesium.Color.YELLOW
      })
    }
  });
};

// 执行可视域分析
const performViewshedAnalysis = () => {
  if (!viewPoint || !viewDirection) return;

  try {
    statusMessage.value = "正在计算可视域...";

    // 创建可视域分析实例
    const visibleAreaColor = Cesium.Color.fromCssColorString(visibleColor.value).withAlpha(opacity.value);
    const invisibleAreaColor = Cesium.Color.fromCssColorString(invisibleColor.value).withAlpha(opacity.value);

    viewshedInstance = new ViewshedAnalysis(props.viewer, {
      viewPosition: viewPoint,
      viewPositionEnd: viewDirection,
      viewDistance: viewDistance.value,
      horizontalViewAngle: viewAngle.value,
      verticalViewAngle: 60,
      visibleAreaColor: visibleAreaColor,
      invisibleAreaColor: invisibleAreaColor
    });

    viewshedInstance.add();
    statusMessage.value = "可视域分析完成";

    // 分析完成后，恢复Cesium默认的鼠标控制功能
    restoreCesiumMouseControls();
  } catch (error) {
    statusMessage.value = `分析出错: ${error.message}`;
    console.error('可视域分析失败:', error);

    // 即使出错也恢复鼠标控制
    restoreCesiumMouseControls();
  }
};

// 清除可视域分析
const clearViewshed = () => {
  if (viewshedInstance) {
    viewshedInstance.clear();
    viewshedInstance = null;
  }

  // 移除预览实体
  if (previewEntity) {
    props.viewer.entities.remove(previewEntity);
    previewEntity = null;
  }

  // 移除标签
  if (viewshedLabel) {
    props.viewer.entities.remove(viewshedLabel);
    viewshedLabel = null;
  }

  // 清理事件处理器
  if (handler) {
    handler.destroy();
    handler = null;
  }

  // 清除实体
  props.viewer.entities.removeAll();

  // 重置状态
  viewPoint = null;
  viewDirection = null;
  isDragging = false;
  analysisActive.value = false;
  statusMessage.value = "";

  // 确保恢复Cesium默认的鼠标控制
  restoreCesiumMouseControls();
};

// 组件卸载前清理资源
onBeforeUnmount(() => {
  clearViewshed();
});
</script>

<style scoped>
.viewshed-panel {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 360px;
  max-width: 95vw;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  overflow: hidden;
  color: white;
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
  z-index: 1000;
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
  margin-bottom: 5px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.9);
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
  background: rgba(124, 255, 203, 0.3);
  border-radius: 2px;
  outline: none;
}

.slider-container input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: rgba(124, 255, 203, 0.8);
  cursor: pointer;
}

.slider-value {
  margin-left: 10px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.9);
  min-width: 40px;
  text-align: right;
}

.input-group {
  display: flex;
  align-items: center;
}

.input-group input[type="number"] {
  flex: 1;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  padding: 8px 10px;
  font-size: 14px;
}

.input-unit {
  margin-left: 10px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.9);
}

.color-picker {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.color-option {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  border: 2px solid transparent;
}

.color-option:hover {
  transform: scale(1.1);
}

.color-option.active {
  border-color: white;
  box-shadow: 0 0 5px rgba(255, 255, 255, 0.5);
}

.actions {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.start-btn {
  flex: 2;
  padding: 12px;
  background: linear-gradient(135deg, #0d6efd, #0a58ca);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  display: flex;
  justify-content: center;
  align-items: center;
  transition: all 0.3s;
}

.start-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #0b5ed7, #0a4fb8);
  transform: translateY(-1px);
}

.start-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.clear-btn {
  flex: 1;
  padding: 12px;
  background: linear-gradient(135deg, #dc3545, #bb2d3b);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  display: flex;
  justify-content: center;
  align-items: center;
  transition: all 0.3s;
}

.clear-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #bb2d3b, #a52834);
  transform: translateY(-1px);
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
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
  background-color: rgba(0, 0, 0, 0.2);
  padding: 10px;
  border-radius: 6px;
  border-left: 3px solid rgba(124, 255, 203, 0.5);
}

@media (max-width: 500px) {
  .viewshed-panel {
    width: 90vw;
    right: 5vw;
  }
}

.mode-selector {
  display: flex;
  gap: 10px;
}

.mode-option {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px;
  background-color: rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.mode-option:hover {
  background-color: rgba(255, 255, 255, 0.15);
}

.mode-option.active {
  background-color: rgba(124, 255, 203, 0.2);
  border: 1px solid rgba(124, 255, 203, 0.5);
}

.mode-icon {
  font-size: 18px;
  margin-bottom: 4px;
  font-style: normal;
}
</style>

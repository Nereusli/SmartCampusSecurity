<template>
  <div id="weather-effects-plus" class="weather-panel" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">🌦️</i> 天气效果 Plus
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>

    <div class="panel-content">
      <div class="control-section">
        <!-- 雨效果控制 -->
        <div class="effect-group">
          <div class="effect-header">
            <label class="effect-title">雨效果</label>
            <label class="switch">
              <input type="checkbox" v-model="rainModel.enabled" @change="updateRainEffect">
              <span class="slider"></span>
            </label>
          </div>
          <div class="effect-controls" v-if="rainModel.enabled">
            <div class="control-item">
              <label>雨速：{{ rainModel.rainSpeed.toFixed(1) }}</label>
              <div class="slider-container">
                <input type="range" min="0.1" max="2" step="0.1" v-model.number="rainModel.rainSpeed"
                  @input="updateRainEffect">
              </div>
            </div>
            <div class="control-item">
              <label>雨量：{{ rainModel.rainSize.toFixed(1) }}</label>
              <div class="slider-container">
                <input type="range" min="0.1" max="2" step="0.1" v-model.number="rainModel.rainSize"
                  @input="updateRainEffect">
              </div>
            </div>
          </div>
        </div>

        <!-- 雪效果控制 -->
        <div class="effect-group">
          <div class="effect-header">
            <label class="effect-title">雪效果</label>
            <label class="switch">
              <input type="checkbox" v-model="snowModel.enabled" @change="updateSnowEffect">
              <span class="slider"></span>
            </label>
          </div>
        </div>

        <!-- 雾效果控制 -->
        <div class="effect-group">
          <div class="effect-header">
            <label class="effect-title">雾效果</label>
            <label class="switch">
              <input type="checkbox" v-model="fogModel.enabled" @change="updateFogEffect">
              <span class="slider"></span>
            </label>
          </div>
          <div class="effect-controls" v-if="fogModel.enabled">
            <div class="control-item">
              <label>雾颜色：</label>
              <div class="color-picker">
                <input type="color" v-model="fogModel.fogColor" @input="updateFogEffect">
              </div>
            </div>
            <div class="control-item">
              <label>起始距离：{{ fogModel.near.toLocaleString() }}米</label>
              <div class="slider-container">
                <input type="range" min="0" max="100000" step="100" v-model.number="fogModel.near"
                  @input="updateFogEffect">
              </div>
            </div>
            <div class="control-item">
              <label>最大距离：{{ fogModel.far.toLocaleString() }}米</label>
              <div class="slider-container">
                <input type="range" min="100000" max="500000" step="3000" v-model.number="fogModel.far"
                  @input="updateFogEffect">
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="actions">
        <button class="clear-btn" @click="clearAllEffects">
          <i class="btn-icon">🗑️</i>
          清除所有效果
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import * as Cesium from 'cesium';

// 导入天气效果着色器代码
import rain from './rain.js';
import snow from './snow.js';
import fog from './fog.js';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// 天气效果处理器
let rainStage = null;
let snowStage = null;
let fogStage = null;

// 帧计数器变量
let frameCount = 0;
let animationFrameId = null;

// 天气效果控制参数
const rainModel = ref({
  enabled: false,
  rainSpeed: 1.2,
  rainSize: 1.2
});

const snowModel = ref({
  enabled: false
});

const fogModel = ref({
  enabled: false,
  fogColor: '#5b51ec',
  near: 100,
  far: 200000
});

// 创建降雨效果
const createRainStage = () => {
  // 如果已存在但已被销毁，则设为null以便重新创建
  if (rainStage && rainStage.isDestroyed()) {
    rainStage = null;
  }

  if (!rainStage) {
    rainStage = new Cesium.PostProcessStage({
      name: 'rain',
      uniforms: {
        rainSpeed: rainModel.value.rainSpeed,
        rainSize: rainModel.value.rainSize,
        u_frameNumber: () => frameCount
      },
      fragmentShader: rain
    });
  }
  return rainStage;
};

// 创建降雪效果
const createSnowStage = () => {
  // 如果已存在但已被销毁，则设为null以便重新创建
  if (snowStage && snowStage.isDestroyed()) {
    snowStage = null;
  }

  if (!snowStage) {
    snowStage = new Cesium.PostProcessStage({
      name: 'snow',
      uniforms: {
        u_frameNumber: () => frameCount,
        u_resolution: () => {
          // 获取Cesium视图的实际分辨率
          return props.viewer && !props.viewer.isDestroyed() ?
            new Cesium.Cartesian2(
              props.viewer.canvas.width,
              props.viewer.canvas.height
            ) : new Cesium.Cartesian2(1, 1);
        }
      },
      fragmentShader: snow
    });
  }
  return snowStage;
};

// 创建雾效果
const createFogStage = () => {
  // 如果已存在但已被销毁，则设为null以便重新创建
  if (fogStage && fogStage.isDestroyed()) {
    fogStage = null;
  }

  if (!fogStage) {
    fogStage = new Cesium.PostProcessStage({
      name: 'fog',
      uniforms: {
        u_fogColor: Cesium.Color.fromCssColorString(fogModel.value.fogColor),
        u_near: fogModel.value.near,
        u_far: fogModel.value.far
      },
      fragmentShader: fog
    });
  }
  return fogStage;
};

// 更新雨效果
const updateRainEffect = () => {
  if (!props.viewer || props.viewer.isDestroyed()) return;

  // 安全移除之前的stage
  if (rainStage && props.viewer.scene.postProcessStages.contains(rainStage)) {
    props.viewer.scene.postProcessStages.remove(rainStage);

    // 如果已被销毁，设为null以便重新创建
    if (rainStage.isDestroyed()) {
      rainStage = null;
    }
  }

  if (rainModel.value.enabled) {
    const stage = createRainStage();
    stage.uniforms.rainSpeed = rainModel.value.rainSpeed;
    stage.uniforms.rainSize = rainModel.value.rainSize;

    props.viewer.scene.postProcessStages.add(stage);
  }
};

// 更新雪效果
const updateSnowEffect = () => {
  if (!props.viewer || props.viewer.isDestroyed()) return;

  // 安全移除之前的stage
  if (snowStage && props.viewer.scene.postProcessStages.contains(snowStage)) {
    props.viewer.scene.postProcessStages.remove(snowStage);

    // 如果已被销毁，设为null以便重新创建
    if (snowStage.isDestroyed()) {
      snowStage = null;
    }
  }

  if (snowModel.value.enabled) {
    const stage = createSnowStage();
    props.viewer.scene.postProcessStages.add(stage);
  }
};

// 更新雾效果
const updateFogEffect = () => {
  if (!props.viewer || props.viewer.isDestroyed()) return;

  // 安全移除之前的stage
  if (fogStage && props.viewer.scene.postProcessStages.contains(fogStage)) {
    props.viewer.scene.postProcessStages.remove(fogStage);

    // 如果已被销毁，设为null以便重新创建
    if (fogStage.isDestroyed()) {
      fogStage = null;
    }
  }

  if (fogModel.value.enabled) {
    const stage = createFogStage();
    stage.uniforms.u_fogColor = Cesium.Color.fromCssColorString(fogModel.value.fogColor);
    stage.uniforms.u_near = fogModel.value.near;
    stage.uniforms.u_far = fogModel.value.far;

    props.viewer.scene.postProcessStages.add(stage);
  }
};

// 更新帧计数器的动画函数
const updateFrameCount = () => {
  frameCount++;
  animationFrameId = requestAnimationFrame(updateFrameCount);
};

// 清除所有天气效果
const clearAllEffects = () => {
  rainModel.value.enabled = false;
  snowModel.value.enabled = false;
  fogModel.value.enabled = false;

  safelyRemoveStages();
};

// 安全移除所有后处理阶段
const safelyRemoveStages = () => {
  // 确保viewer可用
  if (!props.viewer || props.viewer.isDestroyed()) return;

  // 安全移除雨效果
  if (rainStage) {
    if (props.viewer.scene.postProcessStages.contains(rainStage)) {
      props.viewer.scene.postProcessStages.remove(rainStage);
    }
    rainStage = null;
  }

  // 安全移除雪效果
  if (snowStage) {
    if (props.viewer.scene.postProcessStages.contains(snowStage)) {
      props.viewer.scene.postProcessStages.remove(snowStage);
    }
    snowStage = null;
  }

  // 安全移除雾效果
  if (fogStage) {
    if (props.viewer.scene.postProcessStages.contains(fogStage)) {
      props.viewer.scene.postProcessStages.remove(fogStage);
    }
    fogStage = null;
  }
};

// 组件挂载时创建天气效果处理器
onMounted(() => {
  // 启动帧计数器循环
  updateFrameCount();
});

// 组件卸载前清理资源
onBeforeUnmount(() => {
  // 停止帧计数器循环
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }

  // 清理所有效果
  clearAllEffects();

  // 二次确认所有资源被彻底清理
  safelyRemoveStages();
});

// 监听viewer变化，确保处理器不会使用已销毁的viewer
watch(() => props.viewer, (newViewer, oldViewer) => {
  if (oldViewer && !oldViewer.isDestroyed()) {
    // 从旧viewer中清除效果
    safelyRemoveStages();
  }

  if (newViewer) {
    // 在新viewer上重新应用效果
    if (rainModel.value.enabled) updateRainEffect();
    if (snowModel.value.enabled) updateSnowEffect();
    if (fogModel.value.enabled) updateFogEffect();
  }
}, { immediate: true });
</script>

<style scoped>
.weather-panel {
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

.control-section {
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
}

.effect-group {
  margin-bottom: 15px;
  padding-bottom: 15px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.effect-group:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.effect-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.effect-title {
  font-size: 15px;
  font-weight: 600;
}

.effect-controls {
  padding: 10px;
  background-color: rgba(0, 0, 0, 0.15);
  border-radius: 6px;
}

.control-item {
  margin-bottom: 12px;
}

.control-item:last-child {
  margin-bottom: 0;
}

.control-item label {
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

.color-picker {
  display: flex;
}

.color-picker input[type="color"] {
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 4px;
  background: none;
  cursor: pointer;
  padding: 0;
}

/* 开关样式 */
.switch {
  position: relative;
  display: inline-block;
  width: 50px;
  height: 26px;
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
  transition: .4s;
  border-radius: 34px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 18px;
  width: 18px;
  left: 4px;
  bottom: 4px;
  background-color: white;
  transition: .4s;
  border-radius: 50%;
}

input:checked+.slider {
  background-color: rgba(124, 255, 203, 0.6);
}

input:checked+.slider:before {
  transform: translateX(24px);
}

.actions {
  display: flex;
  gap: 10px;
  margin-top: 15px;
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

.btn-icon {
  margin-right: 5px;
  font-style: normal;
}
</style>
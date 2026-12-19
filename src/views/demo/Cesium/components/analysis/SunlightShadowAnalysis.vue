<template>
  <div id="sunlight-shadow-analysis" class="sunlight-shadow-analysis" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">☀️</i> 光照阴影分析
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>
    
    <div class="panel-content">
      <div class="analysis-options">
        <div class="option-row">
          <button 
            class="action-btn primary" 
            @click="toggleSunlight"
            :class="{ active: isLightingEnabled }"
          >
            <i class="btn-icon">☀️</i> {{ isLightingEnabled ? '关闭光照' : '开启光照' }}
          </button>
        </div>

        <div class="settings-panel" v-if="isLightingEnabled">
          <div class="setting-row">
            <label for="shadow-darkness">阴影透明度:</label>
            <div class="slider-container">
              <input 
                type="range" 
                id="shadow-darkness" 
                v-model="shadowDarkness" 
                min="0.1" 
                max="0.9" 
                step="0.1"
              >
              <span class="value-label">{{ shadowDarkness }}</span>
            </div>
          </div>
          
          <div class="setting-row">
            <label for="date-picker">日期:</label>
            <input 
              type="date" 
              id="date-picker" 
              v-model="dateString"
              class="date-input"
            >
          </div>
          
          <!-- 替换时间输入为时间轴 -->
          <div class="setting-row">
            <label for="time-slider">时间:</label>
            <div class="time-slider-container">
              <input 
                type="range" 
                id="time-slider" 
                v-model.number="hourValue" 
                min="0" 
                max="24" 
                step="0.25"
                @input="updateTimeFromSlider"
              >
              <span class="time-display">{{ formatTimeDisplay(hourValue) }}</span>
            </div>
          </div>

          <div class="setting-row">
            <label for="animation-speed">动画速度:</label>
            <div class="slider-container">
              <input 
                type="range" 
                id="animation-speed" 
                v-model="animationSpeed" 
                min="1" 
                max="500" 
                step="1"
              >
              <span class="value-label">{{ animationSpeed }}x</span>
            </div>
          </div>
        </div>

        <div class="animation-controls" v-if="isLightingEnabled">
          <button 
            class="control-btn"
            :class="{ active: isAnimationPlaying }" 
            @click="toggleAnimation"
          >
            <i class="btn-icon">{{ isAnimationPlaying ? '⏸️' : '▶️' }}</i>
            {{ isAnimationPlaying ? '暂停' : '播放' }}
          </button>
          
          <!-- 替换预设时间按钮为一天中的关键时刻标记 -->
          <div class="time-markers">
            <div class="time-marker-label">
              <span class="marker sunrise" @click="setTime(6)">日出</span>
              <span class="marker noon" @click="setTime(12)">正午</span>
              <span class="marker sunset" @click="setTime(18)">日落</span>
              <span class="marker midnight" @click="setTime(0)">午夜</span>
            </div>
            <div class="time-marker-timeline">
              <div class="timeline-bar"></div>
              <div class="marker-point sunrise" @click="setTime(6)"></div>
              <div class="marker-point noon" @click="setTime(12)"></div>
              <div class="marker-point sunset" @click="setTime(18)"></div>
              <div class="marker-point midnight" @click="setTime(0)"></div>
              <div class="current-time-indicator" :style="{ left: (hourValue / 24 * 100) + '%' }"></div>
            </div>
          </div>
        </div>

        <div class="info-panel" v-if="isLightingEnabled">
          <div class="info-item">
            <span class="info-label">当前时间:</span>
            <span class="info-value">{{ displayDateTime }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">太阳高度角:</span>
            <span class="info-value">{{ sunElevationAngle.toFixed(2) }}°</span>
          </div>
          <div class="info-item">
            <span class="info-label">太阳方位角:</span>
            <span class="info-value">{{ sunAzimuthAngle.toFixed(2) }}°</span>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 全屏加载状态 -->
    <LoadingSpinner 
      v-if="isProcessing" 
      overlay 
      text="光照阴影计算中，请稍候..." 
      spinnerStyle="rhombus"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import * as Cesium from 'cesium';
import LoadingSpinner from '@/views/demo/Cesium/components/common/LoadingSpinner.vue';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// 状态参数
const isLightingEnabled = ref(false);
const shadowDarkness = ref(0.6);
const sunElevationAngle = ref(0);
const sunAzimuthAngle = ref(0);
const isProcessing = ref(false); // 添加处理状态变量

// 时间控制
const currentDate = ref(new Date());
const isAnimationPlaying = ref(false);
const animationSpeed = ref(100);
const animationInterval = ref(null);
const hourValue = ref(12); // 新增：用于时间轴的小时值（默认为中午12点）

// 格式化日期和时间字符串
const dateString = ref(formatDate(currentDate.value));
const timeString = ref(formatTime(currentDate.value));

// 显示的日期时间
const displayDateTime = computed(() => {
  const date = currentDate.value;
  return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
});

// 格式化日期为YYYY-MM-DD
function formatDate(date) {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 格式化时间为HH:MM
function formatTime(date) {
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

// 从时间轴更新时间
const updateTimeFromSlider = () => {
  const newDate = new Date(currentDate.value);
  const hours = Math.floor(hourValue.value);
  const minutes = Math.round((hourValue.value % 1) * 60);
  
  newDate.setHours(hours, minutes, 0);
  currentDate.value = newDate;
  
  // 更新时间字符串
  timeString.value = formatTime(newDate);
  
  // 更新光照
  updateSunlight();
};

// 格式化时间轴显示
const formatTimeDisplay = (hourVal) => {
  const hours = Math.floor(hourVal);
  const minutes = Math.round((hourVal % 1) * 60);
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
};

// 切换日照分析
const toggleSunlight = async () => {
  isProcessing.value = true;
  
  try {
    isLightingEnabled.value = !isLightingEnabled.value;
  
    // 添加短暂延迟，确保加载动画有时间显示
    await new Promise(resolve => setTimeout(resolve, 50));
    
    if (isLightingEnabled.value) {
      enableSunlight();
    } else {
      disableSunlight();
    }
  } finally {
    isProcessing.value = false;
  }
};

// 开启光照
const enableSunlight = () => {
  props.viewer.scene.globe.enableLighting = true;
  props.viewer.shadows = true;
  props.viewer.terrainShadows = Cesium.ShadowMode.RECEIVE_ONLY;
  props.viewer.shadowMap.darkness = shadowDarkness.value;
  
  // 设置渲染器以持续更新
  props.viewer.scene.requestRenderMode = false;
  
  // 添加滚轮监听
  addWheelListener();
  
  // 立即更新光照状态
  updateSunlight();
};

// 关闭光照
const disableSunlight = () => {
  props.viewer.scene.globe.enableLighting = false;
  props.viewer.shadows = false;
  props.viewer.terrainShadows = Cesium.ShadowMode.DISABLED;
  
  // 恢复按需渲染模式以节省性能
  props.viewer.scene.requestRenderMode = true;
  
  // 移除滚轮监听
  removeWheelListener();
  
  // 停止动画
  stopAnimation();
};

// 清理光照相关资源
const cleanupSunlight = () => {
  disableSunlight();
};

// 更新太阳位置和时间
const updateSunlight = () => {
  try {
    // 设置Cesium时钟
    const julianDate = Cesium.JulianDate.fromDate(currentDate.value);
    props.viewer.clockViewModel.currentTime = julianDate;
    
    // 计算太阳高度角和方位角
    // 获取当前相机位置
    const cameraPosition = props.viewer.camera.positionWC;
    const cameraPositionCartographic = Cesium.Cartographic.fromCartesian(cameraPosition);
    const longitude = cameraPositionCartographic.longitude;
    const latitude = cameraPositionCartographic.latitude;
    
    // 计算太阳位置
    const sunPosition = new Cesium.Cartesian3();
    Cesium.Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(julianDate, sunPosition);
    
    // 计算地球旋转矩阵并应用
    const transformMatrix = Cesium.Transforms.computeTemeToPseudoFixedMatrix(julianDate);
    const sunPositionInFixed = new Cesium.Cartesian3();
    Cesium.Matrix3.multiplyByVector(transformMatrix, sunPosition, sunPositionInFixed);
    
    // 计算观察位置的表面法向量 (up向量)
    const observerUp = new Cesium.Cartesian3();
    Cesium.Cartesian3.normalize(cameraPosition, observerUp);
    
    // 计算东北坐标系
    const east = new Cesium.Cartesian3();
    const north = new Cesium.Cartesian3();
    
    Cesium.Cartesian3.fromDegrees(
      Cesium.Math.toDegrees(longitude) + 0.01, 
      Cesium.Math.toDegrees(latitude),
      0,
      Cesium.Ellipsoid.WGS84,
      east
    );
    Cesium.Cartesian3.subtract(
      east, 
      Cesium.Cartesian3.fromDegrees(
        Cesium.Math.toDegrees(longitude), 
        Cesium.Math.toDegrees(latitude), 
        0,
        Cesium.Ellipsoid.WGS84
      ), 
      east
    );
    Cesium.Cartesian3.normalize(east, east);
    
    Cesium.Cartesian3.fromDegrees(
      Cesium.Math.toDegrees(longitude), 
      Cesium.Math.toDegrees(latitude) + 0.01, 
      0,
      Cesium.Ellipsoid.WGS84,
      north
    );
    Cesium.Cartesian3.subtract(
      north, 
      Cesium.Cartesian3.fromDegrees(
        Cesium.Math.toDegrees(longitude), 
        Cesium.Math.toDegrees(latitude), 
        0,
        Cesium.Ellipsoid.WGS84
      ), 
      north
    );
    Cesium.Cartesian3.normalize(north, north);
    
    // 计算太阳方向向量
    const sunDirection = new Cesium.Cartesian3();
    Cesium.Cartesian3.subtract(sunPositionInFixed, cameraPosition, sunDirection);
    Cesium.Cartesian3.normalize(sunDirection, sunDirection);
    
    // 计算太阳高度角
    const upVector = new Cesium.Cartesian3();
    Cesium.Cartesian3.fromDegrees(
      Cesium.Math.toDegrees(longitude),
      Cesium.Math.toDegrees(latitude),
      1,
      Cesium.Ellipsoid.WGS84,
      upVector
    );
    Cesium.Cartesian3.subtract(
      upVector,
      Cesium.Cartesian3.fromDegrees(
        Cesium.Math.toDegrees(longitude),
        Cesium.Math.toDegrees(latitude),
        0,
        Cesium.Ellipsoid.WGS84
      ),
      upVector
    );
    Cesium.Cartesian3.normalize(upVector, upVector);
    
    const sunElevation = Cesium.Math.toDegrees(Math.asin(Cesium.Cartesian3.dot(sunDirection, upVector)));
    sunElevationAngle.value = sunElevation;
    
    // 计算太阳方位角 (北=0, 东=90, 南=180, 西=270)
    const eastComponent = Cesium.Cartesian3.dot(sunDirection, east);
    const northComponent = Cesium.Cartesian3.dot(sunDirection, north);
    
    let sunAzimuth = Cesium.Math.toDegrees(Math.atan2(eastComponent, northComponent));
    if (sunAzimuth < 0) {
      sunAzimuth += 360;
    }
    
    sunAzimuthAngle.value = sunAzimuth;
    
    // 强制场景刷新，确保光照效果即时更新
    props.viewer.scene.requestRender();
  } catch (error) {
    console.error('更新太阳位置出错:', error);
  }
};

// 切换动画状态
const toggleAnimation = () => {
  if (isAnimationPlaying.value) {
    stopAnimation();
  } else {
    startAnimation();
  }
};

// 开始动画
const startAnimation = () => {
  if (animationInterval.value) {
    clearInterval(animationInterval.value);
  }
  
  isAnimationPlaying.value = true;
  
  animationInterval.value = setInterval(() => {
    // 增加时间
    const newDate = new Date(currentDate.value);
    newDate.setMinutes(newDate.getMinutes() + Math.floor(animationSpeed.value / 10));
    currentDate.value = newDate;
    
    // 更新日期和时间字符串
    dateString.value = formatDate(newDate);
    timeString.value = formatTime(newDate);
    
    // 更新时间轴值
    hourValue.value = newDate.getHours() + newDate.getMinutes() / 60;
    
    // 更新光照
    updateSunlight();
  }, 100);
};

// 停止动画
const stopAnimation = () => {
  if (animationInterval.value) {
    clearInterval(animationInterval.value);
    animationInterval.value = null;
  }
  
  isAnimationPlaying.value = false;
};

// 预设时间
const setTime = (hour) => {
  // 更新时间轴值
  hourValue.value = hour;
  
  const newDate = new Date(currentDate.value);
  newDate.setHours(hour);
  newDate.setMinutes(0);
  newDate.setSeconds(0);
  currentDate.value = newDate;
  
  // 更新时间字符串
  timeString.value = formatTime(newDate);
  
  // 更新光照
  updateSunlight();
};

// 监听时间字符串变化，更新时间轴
watch(timeString, (newTimeString) => {
  if (newTimeString) {
    const [hours, minutes] = newTimeString.split(':').map(Number);
    if (!isNaN(hours) && !isNaN(minutes)) {
      hourValue.value = hours + (minutes / 60);
    }
  }
});

// 添加滚轮事件监听器以实时更新光照
const addWheelListener = () => {
  if (!props.viewer) return;
  
  // 获取画布元素
  const canvas = props.viewer.scene.canvas;
  
  // 添加滚轮事件监听
  canvas.addEventListener('wheel', handleWheel, { passive: true });
};

// 滚轮事件处理函数
const handleWheel = () => {
  if (isLightingEnabled.value) {
    // 强制请求渲染以更新光照效果
    props.viewer.scene.requestRender();
  }
};

// 移除滚轮事件监听器
const removeWheelListener = () => {
  if (!props.viewer) return;
  
  const canvas = props.viewer.scene.canvas;
  canvas.removeEventListener('wheel', handleWheel);
};

// 初始化和监听器
onMounted(() => {
  // 添加场景后渲染事件以更新太阳角度
  props.viewer.scene.postRender.addEventListener(updateSunlight);
  
  // 设置渲染模式以提高性能
  props.viewer.scene.requestRenderMode = true;
  props.viewer.scene.maximumRenderTimeChange = 0.0;
});

// 清理资源
onBeforeUnmount(() => {
  cleanupSunlight();
  props.viewer.scene.postRender.removeEventListener(updateSunlight);
  removeWheelListener();
});

// 监听shadowDarkness变化，实时更新阴影
watch(shadowDarkness, (newValue) => {
  if (props.viewer && isLightingEnabled.value) {
    props.viewer.shadowMap.darkness = newValue;
    props.viewer.scene.requestRender();
  }
});
</script>

<style scoped>
.sunlight-shadow-analysis {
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

.analysis-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.option-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.action-btn {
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

.action-btn:hover {
  background-color: rgba(0, 123, 255, 0.9);
}

.action-btn.active {
  background-color: rgba(40, 167, 69, 0.7);
}

.btn-icon {
  margin-right: 5px;
  font-style: normal;
}

.settings-panel {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 4px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.setting-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
}

.slider-container {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 60%;
}

.slider-container input[type="range"] {
  flex: 1;
  height: 6px;
  -webkit-appearance: none;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
}

.slider-container input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #1e90ff;
  cursor: pointer;
}

.value-label {
  min-width: 30px;
  text-align: right;
  color: #1e90ff;
}

.date-input, .time-input {
  background: rgba(60, 60, 70, 0.6);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  padding: 4px 8px;
  width: 60%;
}

.animation-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.control-btn {
  background: rgba(60, 60, 70, 0.6);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  padding: 6px 12px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
}

.control-btn:hover {
  background: rgba(70, 70, 80, 0.7);
}

.control-btn.active {
  background: rgba(40, 167, 69, 0.7);
}

.time-presets {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}

.preset-btn {
  flex: 1;
  background: rgba(60, 60, 70, 0.6);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  padding: 4px 8px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s;
  min-width: 60px;
  text-align: center;
}

.preset-btn:hover {
  background: rgba(30, 144, 255, 0.7);
}

.info-panel {
  background-color: rgba(0, 0, 0, 0.2);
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

.time-slider-container {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.time-slider-container input[type="range"] {
  flex: 1;
  height: 6px;
  -webkit-appearance: none;
  background: linear-gradient(to right, 
    #0c1631, /* 深夜 */
    #6a8cc8, /* 日出 */
    #87ceeb, /* 白天 */
    #f08c32, /* 日落 */
    #0c1631  /* 深夜 */
  );
  border-radius: 3px;
}

.time-slider-container input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffcc00;
  border: 2px solid white;
  box-shadow: 0 0 5px rgba(0, 0, 0, 0.4);
  cursor: pointer;
}

.time-display {
  min-width: 45px;
  text-align: right;
  font-family: monospace;
  font-size: 14px;
  font-weight: bold;
  color: #ffcc00;
}

.time-markers {
  width: 100%;
  margin-top: 10px;
}

.time-marker-label {
  display: flex;
  justify-content: space-between;
  padding: 0 2px;
  margin-bottom: 5px;
}

.marker {
  font-size: 11px;
  cursor: pointer;
  opacity: 0.7;
  transition: all 0.2s;
}

.marker:hover {
  opacity: 1;
  transform: translateY(-2px);
}

.marker.sunrise { color: #87ceeb; }
.marker.noon { color: #ffcc00; }
.marker.sunset { color: #f08c32; }
.marker.midnight { color: #aaaaff; }

.time-marker-timeline {
  position: relative;
  height: 20px;
  width: 100%;
}

.timeline-bar {
  position: absolute;
  top: 8px;
  left: 0;
  right: 0;
  height: 4px;
  background: linear-gradient(to right, 
    #0c1631, /* 深夜 */
    #6a8cc8, /* 日出 */
    #87ceeb, /* 白天 */
    #f08c32, /* 日落 */
    #0c1631  /* 深夜 */
  );
  border-radius: 2px;
}

.marker-point {
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  top: 6px;
  transform: translateX(-4px);
  cursor: pointer;
  z-index: 1;
}

.marker-point.sunrise { left: 25%; background-color: #87ceeb; }
.marker-point.noon { left: 50%; background-color: #ffcc00; }
.marker-point.sunset { left: 75%; background-color: #f08c32; }
.marker-point.midnight { left: 0%; background-color: #aaaaff; }

.current-time-indicator {
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background-color: white;
  border: 2px solid #ffcc00;
  top: 4px;
  transform: translateX(-6px);
  z-index: 2;
  box-shadow: 0 0 8px rgba(255, 204, 0, 0.8);
}

/* 修改预设按钮样式，使其更符合时间轴设计 */
.preset-btn {
  display: none; /* 隐藏旧的预设按钮 */
}
</style>

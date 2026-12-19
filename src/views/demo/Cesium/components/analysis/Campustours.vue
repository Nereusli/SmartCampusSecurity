<template>
  <div class="analysis-panel campus-tours-panel">
    <div class="panel-header">
      <div class="drag-indicator">⋮⋮</div>
      <span class="panel-title">
        <span class="title-icon">🎥</span>
        校园游览控制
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
          启动校园虚拟游览功能，系统将按预设路线自动漫游校园，您可以控制播放、暂停和进度。
        </div>
      </div>

      <!-- 游览状态显示 -->
      <div class="status-section">
        <div class="section-header">
          <span class="section-icon">📊</span>
          游览状态
        </div>
        <div class="status-grid">
          <div class="status-item">
            <div class="status-label">路径状态</div>
            <div class="status-value" :class="{ active: tourLoaded, inactive: !tourLoaded }">
              {{ tourLoaded ? '已加载' : '未加载' }}
            </div>
          </div>
          <div class="status-item">
            <div class="status-label">播放状态</div>
            <div class="status-value" :class="{ playing: isPlaying, stopped: !isPlaying }">
              {{ isPlaying ? '播放中' : '已停止' }}
            </div>
          </div>
        </div>
        
        <div v-if="tourLoaded" class="tour-info">
          <div class="info-item">
            <span class="info-label">总距离:</span>
            <span class="info-value">{{ (totalDistance).toFixed(0) }}米</span>
          </div>
          <div class="info-item">
            <span class="info-label">路径点:</span>
            <span class="info-value">{{ tourPositions.length }}个</span>
          </div>
          <div class="info-item">
            <span class="info-label">预计时长:</span>
            <span class="info-value">{{ Math.ceil(totalDistance / speed / 60) }}分钟</span>
          </div>
        </div>
      </div>

      <!-- 游览控制区域 -->
      <div class="control-section">
        <div class="section-header">
          <span class="section-icon">🎮</span>
          游览控制
        </div>
        
        <!-- 主要控制按钮 -->
        <div class="main-controls">
          <button 
            class="control-button primary" 
            @click="initializeTour"
            :disabled="isLoading || tourLoaded"
          >
            <span class="button-icon">🚀</span>
            {{ isLoading ? '加载中...' : (tourLoaded ? '已初始化' : '初始化游览') }}
          </button>
        </div>

        <!-- 播放控制 -->
        <div v-if="tourLoaded" class="playback-controls">
          <div class="control-buttons">
            <button 
              class="control-button play-pause" 
              :class="{ playing: isPlaying }"
              @click="playPauseTour"
            >
              <span class="button-icon">{{ isPlaying ? '⏸️' : '▶️' }}</span>
              {{ isPlaying ? '暂停' : '播放' }}
            </button>
            
            <button 
              class="control-button stop" 
              @click="stopTour"
              :disabled="!isPlaying && currentPositionIndex === 0"
            >
              <span class="button-icon">⏹️</span>
              停止
            </button>
            
            <button 
              class="control-button reset" 
              @click="resetTour"
            >
              <span class="button-icon">🔄</span>
              重置
            </button>
          </div>

          <!-- 进度控制 -->
          <div class="progress-section">
            <div class="progress-header">
              <span class="progress-label">游览进度</span>
              <span class="progress-value">
                {{ currentPositionIndex + 1 }} / {{ tourPositions.length }}
                ({{ Math.round((currentPositionIndex / Math.max(tourPositions.length - 1, 1)) * 100) }}%)
              </span>
            </div>
            
            <div class="progress-container">
              <input 
                type="range" 
                class="progress-slider"
                min="0" 
                :max="Math.max(tourPositions.length - 1, 0)" 
                v-model="currentPositionIndex"
                @input="seekTour"
                :disabled="!tourLoaded"
              />
              <div class="progress-track">
                <div 
                  class="progress-fill"
                  :style="{ width: `${(currentPositionIndex / Math.max(tourPositions.length - 1, 1)) * 100}%` }"
                ></div>
              </div>
            </div>
            
            <!-- 时间信息 -->
            <div class="time-info">
              <span class="time-current">{{ formatTime(currentTime) }}</span>
              <span class="time-total">{{ formatTime(totalDistance / speed) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 视角控制 -->
      <div v-if="tourLoaded" class="camera-section">
        <div class="section-header">
          <span class="section-icon">📹</span>
          视角控制
        </div>
        
        <div class="camera-controls">
          <button 
            class="control-button secondary" 
            @click="resetCameraView"
          >
            <span class="button-icon">🎯</span>
            重置视角
          </button>
          
          <button 
            class="control-button secondary" 
            @click="toggleFollowMode"
          >
            <span class="button-icon">👁️</span>
            {{ followMode ? '退出跟随' : '跟随模式' }}
          </button>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="action-buttons">
        <button 
          class="action-button primary" 
          @click="refreshTour"
          :disabled="isLoading"
        >
          <span class="button-icon">🔄</span>
          {{ isLoading ? '处理中...' : '刷新路径' }}
        </button>
        
        <button 
          class="action-button secondary" 
          @click="clearTour"
          :disabled="!tourLoaded"
        >
          <span class="button-icon">🗑️</span>
          清除游览
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import * as Cesium from 'cesium';
import { ref, onBeforeUnmount, defineProps, watch, computed } from 'vue';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

// 添加emit定义
const emit = defineEmits(['close'])

// 状态变量 - 保持原有变量名
const tourLoaded = ref(false);
const isLoading = ref(false);
const isPlaying = ref(false);
const tourPositions = ref([]); // 插值后的密集路径点
const currentPositionIndex = ref(0);
const tourPathEntity = ref(null);
const movingPointEntity = ref(null);
const tourInterval = ref(null);
const lastValidHeading = ref(0); // 上一个有效朝向
const currentTime = ref(0); // 当前动画时间（秒）
const totalDistance = ref(0); // 路径总距离（米）
const followMode = ref(true); // 跟随模式
const errorMessage = ref(''); // 错误消息
// 🎯 修改速度：从 1.4 m/s 提升到 5.0 m/s（约18km/h，相当于快速行走/慢跑）
const speed = 5.0; // 移动速度（m/s，原来是1.4m/s ≈ 5km/h，现在是5.0m/s ≈ 18km/h）

// 格式化时间显示
const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

// 显示错误消息
const showError = (message) => {
  errorMessage.value = message;
  console.error(message);
  setTimeout(() => {
    errorMessage.value = '';
  }, 5000);
};

// 显示警告消息
const showWarning = (message) => {
  errorMessage.value = message;
  console.warn(message);
  setTimeout(() => {
    errorMessage.value = '';
  }, 3000);
};

// 计算两点之间的球面距离（米）
const calculateDistance = (fromPos, toPos) => {
  if (!fromPos || !toPos) return 0;
  
  const from = Cesium.Cartesian3.fromDegrees(fromPos.longitude, fromPos.latitude, fromPos.height);
  const to = Cesium.Cartesian3.fromDegrees(toPos.longitude, toPos.latitude, toPos.height);
  return Cesium.Cartesian3.distance(from, to);
};

// 加载漫游路径并插值
const loadTourPath = async () => {
  try {
    const response = await fetch('/route/tour.json');
    if (!response.ok) {
      throw new Error(`无法加载游览路径，状态码: ${response.status}`);
    }

    const geoJson = await response.json();
    console.log('Loaded tour path data:', geoJson);

    if (!geoJson || !geoJson.features || geoJson.features.length === 0) {
      throw new Error('游览路径数据为空');
    }

    // 选择第二个路径（更长的路径，30个点）
    const route = geoJson.features.find(f => 
      f.type === "Feature" && 
      f.geometry.type === "LineString" &&
      f.geometry.coordinates.length > 10
    );
    
    if (!route) {
      throw new Error('找不到有效的路径数据');
    }
    
    const coordinates = route.geometry.coordinates;
    const fixedHeight = 30; // 统一高度
    
    // 过滤重复或过近点（经纬度差异小于1e-5）
    const rawPositions = [];
    for (let i = 0; i < coordinates.length; i++) {
      const coord = coordinates[i];
      if (
        i === 0 ||
        Math.abs(coord[0] - coordinates[i - 1][0]) > 1e-5 ||
        Math.abs(coord[1] - coordinates[i - 1][1]) > 1e-5
      ) {
        rawPositions.push({
          longitude: coord[0],
          latitude: coord[1],
          height: fixedHeight,
          heading: 0
        });
      } else {
        console.warn(`跳过接近坐标点: [${coord[0]}, ${coord[1]}]`);
      }
    }
    
    if (rawPositions.length < 2) {
      throw new Error('路径点数量不足');
    }

    // 插值生成密集路径点，每1米一个点
    const interpolatedPositions = [];
    let totalDist = 0;

    for (let i = 0; i < rawPositions.length - 1; i++) {
      const startPos = rawPositions[i];
      const endPos = rawPositions[i + 1];
      const segmentDistance = calculateDistance(startPos, endPos);
      totalDist += segmentDistance;

      const numInterpolations = Math.max(1, Math.floor(segmentDistance / 1.0)); // 每1米一个点
      
      for (let j = 0; j < numInterpolations; j++) {
        const factor = j / numInterpolations;
        const interpolatedPos = {
          longitude: startPos.longitude + (endPos.longitude - startPos.longitude) * factor,
          latitude: startPos.latitude + (endPos.latitude - startPos.latitude) * factor,
          height: fixedHeight,
          heading: 0
        };
        interpolatedPositions.push(interpolatedPos);
      }
    }
    
    // 添加最后一个点
    interpolatedPositions.push(rawPositions[rawPositions.length - 1]);

    tourPositions.value = interpolatedPositions;
    totalDistance.value = totalDist;
    
    console.log(`Tour path loaded: ${interpolatedPositions.length} positions, ${totalDist.toFixed(2)}m total distance`);

    // 计算路径上的heading
    calculatePathHeadings();
    
    return true;
  } catch (error) {
    console.error('Failed to load tour path:', error);
    showError(`加载游览路径失败: ${error.message}`);
    return false;
  }
};

// 计算两点之间的方向角
const calculateHeading = (fromPos, toPos) => {
  if (!fromPos || !toPos || 
      fromPos.longitude === undefined || fromPos.latitude === undefined || 
      toPos.longitude === undefined || toPos.latitude === undefined) {
    console.warn('无效的坐标点，使用上一个有效朝向:', lastValidHeading.value);
    return lastValidHeading.value;
  }

  if (
    Math.abs(fromPos.longitude - toPos.longitude) < 1e-5 &&
    Math.abs(fromPos.latitude - toPos.latitude) < 1e-5
  ) {
    console.warn('两点过近，使用上一个有效朝向:', lastValidHeading.value);
    return lastValidHeading.value;
  }

  const from = Cesium.Cartesian3.fromDegrees(fromPos.longitude, fromPos.latitude, fromPos.height);
  const to = Cesium.Cartesian3.fromDegrees(toPos.longitude, toPos.latitude, toPos.height);
  
  const geodesic = new Cesium.EllipsoidGeodesic();
  geodesic.setEndPoints(
    Cesium.Cartographic.fromCartesian(from),
    Cesium.Cartographic.fromCartesian(to)
  );
  
  const heading = geodesic.startHeading;
  
  if (!isNaN(heading)) {
    lastValidHeading.value = Cesium.Math.toDegrees(heading);
  }
  
  return lastValidHeading.value;
};

// 自动计算路径上的heading
const calculatePathHeadings = () => {
  if (tourPositions.value.length < 2) return;

  tourPositions.value.forEach((position, index) => {
    if (index < tourPositions.value.length - 1) {
      const nextPosition = tourPositions.value[index + 1];
      const heading = calculateHeading(position, nextPosition);
      position.heading = heading;
    } else {
      position.heading = lastValidHeading.value;
    }
  });
};

// 创建路径实体
const createPathEntity = () => {
  if (!props.viewer || tourPositions.value.length < 2) return;

  // 移除现有路径
  if (tourPathEntity.value) {
    props.viewer.entities.remove(tourPathEntity.value);
  }

  const positions = tourPositions.value.map(pos => 
    Cesium.Cartesian3.fromDegrees(pos.longitude, pos.latitude, pos.height)
  );

  tourPathEntity.value = props.viewer.entities.add({
    name: 'Campus Tour Path',
    polyline: {
      positions: positions,
      width: 3,
      material: Cesium.Color.CYAN.withAlpha(0.8),
      clampToGround: true,
      zIndex: 1
    }
  });
};

// 创建移动点实体
const createMovingPointEntity = () => {
  if (!props.viewer || tourPositions.value.length === 0) return;

  // 移除现有移动点
  if (movingPointEntity.value) {
    props.viewer.entities.remove(movingPointEntity.value);
  }

  const startPos = tourPositions.value[0];

  movingPointEntity.value = props.viewer.entities.add({
    name: 'Tour Position',
    position: Cesium.Cartesian3.fromDegrees(
      startPos.longitude,
      startPos.latitude,
      startPos.height
    ),
    point: {
      pixelSize: 12,
      color: Cesium.Color.YELLOW,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
    },
    label: {
      text: '游览位置',
      font: '12px sans-serif',
      fillColor: Cesium.Color.WHITE,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      pixelOffset: new Cesium.Cartesian2(0, -20)
    }
  });
};

// 初始化相机视角
const moveToInitialView = () => {
  if (!props.viewer || tourPositions.value.length === 0) return;

  const initialPosition = tourPositions.value[0];
  const nextPosition = tourPositions.value[1] || initialPosition;
  
  const heading = calculateHeading(initialPosition, nextPosition);
  
  props.viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      initialPosition.longitude, 
      initialPosition.latitude, 
      initialPosition.height + 50
    ),
    orientation: {
      heading: Cesium.Math.toRadians(heading),
      pitch: Cesium.Math.toRadians(-15),
      roll: 0
    },
    duration: 2.0
  });
};

// 初始化游览
const initializeTour = async () => {
  if (!props.viewer) {
    showError('Cesium viewer 未初始化');
    return;
  }

  isLoading.value = true;
  try {
    const success = await loadTourPath();
    if (success) {
      createPathEntity();
      createMovingPointEntity();
      moveToInitialView();
      tourLoaded.value = true;
      currentPositionIndex.value = 0;
      currentTime.value = 0;
    }
  } finally {
    isLoading.value = false;
  }
};

// 开始漫游
const startTour = () => {
  if (!tourLoaded.value || isPlaying.value) return;

  isPlaying.value = true;
  tourInterval.value = setInterval(() => {
    if (currentPositionIndex.value >= tourPositions.value.length - 1) {
      stopTour();
      return;
    }

    currentPositionIndex.value++;
    currentTime.value = (currentPositionIndex.value / tourPositions.value.length) * (totalDistance.value / speed);
    
    const currentPos = tourPositions.value[currentPositionIndex.value];
    const nextPos = tourPositions.value[Math.min(currentPositionIndex.value + 1, tourPositions.value.length - 1)];
    
    updatePointAndCamera(currentPos, nextPos);
  }, 1000 / speed); // 根据速度调整间隔
};

// 暂停漫游
const pauseTour = () => {
  if (tourInterval.value) {
    clearInterval(tourInterval.value);
    tourInterval.value = null;
  }
  isPlaying.value = false;
};

// 播放/暂停切换
const playPauseTour = () => {
  if (isPlaying.value) {
    pauseTour();
  } else {
    startTour();
  }
};

// 停止漫游
const stopTour = () => {
  pauseTour();
  currentPositionIndex.value = 0;
  currentTime.value = 0;
  
  if (tourPositions.value.length > 0) {
    const initialPos = tourPositions.value[0];
    updatePointAndCamera(initialPos, tourPositions.value[1] || initialPos);
  }
};

// 重置游览
const resetTour = () => {
  stopTour();
  moveToInitialView();
};

// 更新移动点和相机位置
const updatePointAndCamera = (currentPos, nextPos) => {
  if (!props.viewer || !movingPointEntity.value) return;

  // 更新移动点位置
  movingPointEntity.value.position = Cesium.Cartesian3.fromDegrees(
    currentPos.longitude,
    currentPos.latitude,
    currentPos.height
  );

  // 如果启用跟随模式，更新相机位置
  if (followMode.value) {
    const heading = calculateHeading(currentPos, nextPos);
    
    props.viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(
        currentPos.longitude,
        currentPos.latitude,
        currentPos.height + 50
      ),
      orientation: {
        heading: Cesium.Math.toRadians(heading),
        pitch: Cesium.Math.toRadians(-15),
        roll: 0
      }
    });
  }
};

// 拖动进度条手动定位
const seekTour = () => {
  if (!tourLoaded.value || tourPositions.value.length === 0) return;

  const index = Math.max(0, Math.min(currentPositionIndex.value, tourPositions.value.length - 1));
  currentTime.value = (index / tourPositions.value.length) * (totalDistance.value / speed);
  
  const currentPos = tourPositions.value[index];
  const nextPos = tourPositions.value[Math.min(index + 1, tourPositions.value.length - 1)];
  
  updatePointAndCamera(currentPos, nextPos);
};

// 重置相机视角
const resetCameraView = () => {
  moveToInitialView();
};

// 切换跟随模式
const toggleFollowMode = () => {
  followMode.value = !followMode.value;
  if (!followMode.value) {
    moveToInitialView();
  }
};

// 刷新游览
const refreshTour = async () => {
  clearTour();
  await initializeTour();
};

// 清除游览
const clearTour = () => {
  pauseTour();
  
  if (props.viewer) {
    if (tourPathEntity.value) {
      props.viewer.entities.remove(tourPathEntity.value);
      tourPathEntity.value = null;
    }
    if (movingPointEntity.value) {
      props.viewer.entities.remove(movingPointEntity.value);
      movingPointEntity.value = null;
    }
  }
  
  tourLoaded.value = false;
  tourPositions.value = [];
  currentPositionIndex.value = 0;
  currentTime.value = 0;
  totalDistance.value = 0;
};

// 组件卸载前清理
onBeforeUnmount(() => {
  clearTour();
});

// 监听viewer变化
watch(() => props.viewer, (newViewer) => {
  if (newViewer && tourLoaded.value) {
    console.log('Viewer changed, re-creating tour entities');
    createPathEntity();
    createMovingPointEntity();
  }
});
</script>

<style scoped>
/* 基础面板样式 - 参考 BufferAnalysis.vue */
.analysis-panel {
  position: fixed;
  top: 20px;
  right: 20px;
  width: 400px;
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

/* 状态区域 */
.status-section {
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

.status-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 16px;
}

.status-item {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
  padding: 12px;
  text-align: center;
}

.status-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-bottom: 4px;
}

.status-value {
  font-size: 14px;
  font-weight: 600;
}

.status-value.active {
  color: #7cffcb;
}

.status-value.inactive {
  color: #ff6b6b;
}

.status-value.playing {
  color: #7cffcb;
}

.status-value.stopped {
  color: rgba(255, 255, 255, 0.7);
}

.tour-info {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
  padding: 12px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
}

.info-item:last-child {
  margin-bottom: 0;
}

.info-label {
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
}

.info-value {
  color: white;
  font-weight: 600;
  font-size: 12px;
}

/* 控制区域 */
.control-section {
  margin-bottom: 20px;
}

.main-controls {
  margin-bottom: 16px;
}

.control-button {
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
  width: 100%;
}

.control-button.primary {
  background: rgba(124, 255, 203, 0.2);
}

.control-button:hover:not(:disabled) {
  background: rgba(124, 255, 203, 0.3);
  border-color: rgba(124, 255, 203, 0.5);
  transform: translateY(-1px);
}

.control-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.button-icon {
  margin-right: 6px;
  font-size: 14px;
}

/* 播放控制 */
.playback-controls {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  padding: 16px;
}

.control-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 8px;
  margin-bottom: 16px;
}

.control-button.play-pause.playing {
  background: rgba(255, 165, 0, 0.2);
  border-color: rgba(255, 165, 0, 0.3);
  color: #ffa500;
}

.control-button.stop {
  background: rgba(255, 107, 107, 0.1);
  border-color: rgba(255, 107, 107, 0.3);
  color: #ff6b6b;
}

.control-button.reset {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.3);
  color: rgba(255, 255, 255, 0.9);
}

/* 进度控制 */
.progress-section {
  margin-top: 16px;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.progress-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.progress-value {
  font-size: 12px;
  color: #7cffcb;
  font-weight: 600;
}

.progress-container {
  position: relative;
  margin-bottom: 8px;
}

.progress-slider {
  width: 100%;
  height: 6px;
  background: transparent;
  outline: none;
  position: relative;
  z-index: 2;
}

.progress-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #7cffcb;
  cursor: pointer;
  border: 2px solid white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}

.progress-slider::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #7cffcb;
  cursor: pointer;
  border: 2px solid white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}

.progress-track {
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: 6px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
  transform: translateY(-50%);
  z-index: 1;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #7cffcb, #00bcd4);
  border-radius: 3px;
  transition: width 0.3s ease;
}

.time-info {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
}

/* 相机控制 */
.camera-section {
  margin-bottom: 20px;
}

.camera-controls {
  display: flex;
  gap: 12px;
}

.control-button.secondary {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.3);
  color: rgba(255, 255, 255, 0.9);
  flex: 1;
}

.control-button.secondary:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.5);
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
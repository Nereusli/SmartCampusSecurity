<template>
  <div class="contingency" ref="panelRef">
    <div class="panel-header" @mousedown="startDrag">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">🚨</i> 突发事件巡检
        <button class="collapse-btn" @click.stop="toggleCollapse">
          {{ isCollapsed ? '⬇️' : '⬆️' }}
        </button>
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>

    <div class="panel-content" :class="{ 'collapsed': isCollapsed }">
      <div class="analysis-options">
        <!-- 事件点添加区域 -->
        <div class="section-panel">
          <div class="section-title">
            <i class="section-icon">📍</i>
            事件点管理
          </div>
          <div class="control-buttons">
            <button
              class="control-btn"
              @click="startPointPicking"
              :disabled="isPickingPoint"
            >
              <i class="btn-icon">➕</i>
              {{ isPickingPoint ? "点击地图添加..." : "添加事件点" }}
            </button>
            <button class="control-btn" @click="handleFileInput">
              <i class="btn-icon">📁</i>
              导入GeoJSON
            </button>
            <input
              type="file"
              ref="fileInput"
              style="display: none"
              accept=".geojson"
              @change="handleGeoJsonUpload"
            />
          </div>
        </div>

        <!-- 无人机设置区域 -->
        <div class="section-panel" v-if="eventPoints.length > 0">
          <div class="section-title">
            <i class="section-icon">🛸</i>
            无人机设置
          </div>
          <div class="setting-group">
            <div class="setting-item">
              <label>飞行高度(米):</label>
              <div class="slider-container">
                <input
                  type="range"
                  v-model.number="flightHeight"
                  min="10"
                  max="100"
                  step="5"
                />
                <span class="value-label">{{ flightHeight }}米</span>
              </div>
            </div>
            <div class="setting-item">
              <label>遗传算法参数:</label>
              <div class="ga-params">
                <div class="param-row">
                  <span>种群大小:</span>
                  <input 
                    type="number" 
                    v-model.number="populationSize" 
                    min="20" 
                    max="200"
                  >
                </div>
                <div class="param-row">
                  <span>迭代次数:</span>
                  <input 
                    type="number" 
                    v-model.number="maxGenerations" 
                    min="50" 
                    max="500"
                  >
                </div>
                <div class="param-row">
                  <span>变异率:</span>
                  <input 
                    type="number" 
                    v-model.number="mutationRate" 
                    min="0.01" 
                    max="0.5" 
                    step="0.01"
                  >
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 操作控制区域 -->
        <div class="section-panel" v-if="eventPoints.length > 0">
          <div class="section-title">
            <i class="section-icon">🎮</i>
            操作控制
          </div>
          <div class="control-buttons">
            <button
              class="control-btn"
              :class="{ active: hasPlannedRoute }"
              @click="planRoute"
              :disabled="isProcessing || !hasStation"
            >
              <i class="btn-icon">🗺️</i>
              {{ isProcessing ? "规划中..." : "规划路径" }}
            </button>
            <button
              class="control-btn"
              :class="{ active: animationRunning }"
              @click="toggleAnimation"
              :disabled="!hasPlannedRoute"
            >
              <i class="btn-icon">{{ animationRunning ? '⏸️' : '▶️' }}</i>
              {{ animationRunning ? '停止巡检' : '开始巡检' }}
            </button>
            <button
              class="control-btn"
              @click="clearAll"
              :disabled="eventPoints.length === 0"
            >
              <i class="btn-icon">🗑️</i>
              清除全部
            </button>
          </div>
        </div>

        <!-- 状态信息区域 -->
        <div class="section-panel info-panel">
          <div class="section-title">
            <i class="section-icon">📊</i>
            状态信息
          </div>
          <div class="info-content">
            <div class="info-row">
              <span class="info-label">当前状态:</span>
              <span class="info-value">{{ currentStatus }}</span>
            </div>
            <div class="info-row" v-if="eventPoints.length > 0">
              <span class="info-label">事件点数:</span>
              <span class="info-value">{{ eventPoints.length }}</span>
            </div>
            <div class="info-row" v-if="hasPlannedRoute">
              <span class="info-label">路径长度:</span>
              <span class="info-value">{{ formatDistance(routeLength) }}</span>
            </div>
            <div class="info-row" v-if="isProcessing">
              <span class="info-label">优化进度:</span>
              <div class="progress-container">
                <div class="progress-bar">
                  <div
                    class="progress-fill"
                    :style="{ width: `${optimizationProgress}%` }"
                  ></div>
                </div>
                <span class="progress-value">{{ Math.round(optimizationProgress) }}%</span>
              </div>
            </div>
            <div class="info-row" v-if="animationRunning">
              <span class="info-label">巡检进度:</span>
              <div class="progress-container">
                <div class="progress-bar">
                  <div
                    class="progress-fill"
                    :style="{ width: `${animationProgress}%` }"
                  ></div>
                </div>
                <span class="progress-value">{{ Math.round(animationProgress) }}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import * as Cesium from 'cesium';

// Props and emits
const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// Component state
const isCollapsed = ref(false);
const isProcessing = ref(false);
const isPickingPoint = ref(false);
const panelRef = ref(null);
const fileInput = ref(null);
const animationRunning = ref(false);
const animationProgress = ref(0);
const optimizationProgress = ref(0);
const routeLength = ref(0);
const flightHeight = ref(30);

//闪动
const glowScale = ref(1.0);
let glowAnimationInterval;

// GA parameters
const populationSize = ref(50);
const maxGenerations = ref(100);
const mutationRate = ref(0.1);
const eliteSize = ref(5);

// Entities state
const eventPoints = ref([]);
const routePositions = ref([]);
const routeEntities = ref([]);
const droneEntity = ref(null);
const droneStation = ref(null);

// Dragging state
const isDragging = ref(false);
const dragOffset = ref({ x: 0, y: 0 });

// Computed properties
const hasStation = computed(() => droneStation.value !== null);
const hasPlannedRoute = computed(() => routePositions.value.length > 0);
const currentStatus = computed(() => {
  if (isProcessing.value) return "路径优化中...";
  if (animationRunning.value) return "巡检中...";
  if (hasPlannedRoute.value) return "路径已规划";
  if (eventPoints.value.length > 0) return "已添加事件点";
  return "等待添加事件点";
});

// Drag handling methods
const startDrag = (e) => {
  if (e.target.classList.contains('collapse-btn')) return;
  isDragging.value = true;
  const rect = panelRef.value.getBoundingClientRect();
  dragOffset.value = {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
  document.addEventListener('mousemove', handleDrag);
  document.addEventListener('mouseup', stopDrag);
};

const handleDrag = (e) => {
  if (!isDragging.value) return;
  const x = e.clientX - dragOffset.value.x;
  const y = e.clientY - dragOffset.value.y;
  panelRef.value.style.left = `${x}px`;
  panelRef.value.style.top = `${y}px`;
};

const stopDrag = () => {
  isDragging.value = false;
  document.removeEventListener('mousemove', handleDrag);
  document.removeEventListener('mouseup', stopDrag);
};

const toggleCollapse = (e) => {
  e.stopPropagation();
  isCollapsed.value = !isCollapsed.value;
};

// Event point methods
const startPointPicking = () => {
  if (!props.viewer) return;
  isPickingPoint.value = true;
  
  const handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  handler.setInputAction((click) => {
    const cartesian = props.viewer.scene.pickPosition(click.position);
    if (cartesian) {
      addEventPoint(cartesian);
      handler.destroy();
      isPickingPoint.value = false;
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};

// 新增函数 - 创建光晕效果
const createGlowCanvas = (scale = 1) => {
  const canvas = document.createElement('canvas');
  canvas.width = 128; // 增加画布大小
  canvas.height = 128;
  const context = canvas.getContext('2d');

  // 调整渐变范围
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const radius = centerX * scale;
  
  const gradient = context.createRadialGradient(
    centerX, centerY, 0,
    centerX, centerY, radius
  );

  // 增强颜色亮度和对比度
  if (isBaseStation) {
    gradient.addColorStop(0, `rgba(0, 180, 255, ${Math.min(1, scale * 1.5)})`);
    gradient.addColorStop(0.2, `rgba(0, 150, 255, ${0.7 * scale})`);
    gradient.addColorStop(0.4, `rgba(0, 120, 255, ${0.4 * scale})`);
    gradient.addColorStop(1, 'rgba(0, 100, 255, 0)');
  } else {
    gradient.addColorStop(0, `rgba(255, 255, 0, ${Math.min(1, scale * 1.5)})`);
    gradient.addColorStop(0.2, `rgba(255, 230, 0, ${0.7 * scale})`);
    gradient.addColorStop(0.4, `rgba(255, 200, 0, ${0.4 * scale})`);
    gradient.addColorStop(1, 'rgba(255, 150, 0, 0)');
  }

  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  return canvas;
};

const addEventPoint = (position) => {
  const cartographic = Cesium.Cartographic.fromCartesian(position);
  const adjustedPosition = Cesium.Cartesian3.fromRadians(
    cartographic.longitude,
    cartographic.latitude,
    flightHeight.value
  );

  const isBaseStation = eventPoints.value.length === 0;
  const baseWidth = isBaseStation ? 120 : 80;
  const baseHeight = isBaseStation ? 120 : 80;
  // const glowColor = isBaseStation 
  //   ? {r: 0, g: 150, b: 255}  // 基站蓝色
  //   : {r: 255, g: 255, b: 0}; // 事件点黄色

  const pointEntity = props.viewer.entities.add({
    position: adjustedPosition,
    model: {
      uri: "../../../../../../public/model/台灯.glb",
      minimumPixelSize: 100,
      maximumScale: 20,
      scale: isBaseStation ? 1.5 : 1.0,
      heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
      color: new Cesium.CallbackProperty(() => {
        const pulse = (Math.sin(Date.now() / 300) + 1) / 2; // 加快模型颜色变化
        const baseColor = isBaseStation ? Cesium.Color.BLUE : Cesium.Color.YELLOW;
        return baseColor.withAlpha(0.6 + 0.4 * pulse); // 增加透明度变化范围
      }, false)
    },
      billboard: {
        image: new Cesium.CallbackProperty(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const context = canvas.getContext('2d');

      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      if (isBaseStation) {
        gradient.addColorStop(0, 'rgba(0, 150, 255, 1)');
        gradient.addColorStop(0.3, 'rgba(0, 150, 255, 0.3)');
        gradient.addColorStop(1, 'rgba(0, 150, 255, 0)');
      } else {
        gradient.addColorStop(0, 'rgba(255, 255, 0, 1)');
        gradient.addColorStop(0.3, 'rgba(255, 255, 0, 0.3)');
        gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');
      }

      context.fillStyle = gradient;
      context.fillRect(0, 0, 64, 64);

      return canvas;
    }, false),
      width: new Cesium.CallbackProperty(() => {
        return baseWidth * glowScale.value;
      }, false),
      height: new Cesium.CallbackProperty(() => {
        return baseHeight * glowScale.value;
      }, false),
      scaleByDistance: new Cesium.NearFarScalar(1000, 1.2, 5000, 0.8), // 调整远近比例
      translucencyByDistance: new Cesium.NearFarScalar(1000, 1.0, 5000, 0.5), // 调整透明度
      verticalOrigin: Cesium.VerticalOrigin.CENTER,
      heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
       // 添加发光效果
       pixelOffsetScaleByDistance: new Cesium.NearFarScalar(1000, 1.5, 5000, 1.0)
    },
    label: {
      text: isBaseStation ? '无人机基站' : `事件点 ${eventPoints.value.length + 1}`,
      font: '16px sans-serif',
      fillColor: Cesium.Color.WHITE,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      pixelOffset: new Cesium.Cartesian2(0, isBaseStation ? -60 : -50),
      heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
      backgroundColor: isBaseStation 
        ? Cesium.Color.BLUE.withAlpha(0.3)
        : Cesium.Color.BLACK.withAlpha(0.5),
      showBackground: true,
      backgroundPadding: new Cesium.Cartesian2(10, 5)
    }
  });

  // 创建光晕效果
  const glowEntity = props.viewer.entities.add({
    position: adjustedPosition,
    billboard: {
      image: new Cesium.CallbackProperty(() => {
        const canvas = document.createElement('canvas');
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');

        // 使用当前的 glowScale 值来调整光晕大小和透明度
        const currentScale = glowScale.value;
        const gradient = context.createRadialGradient(
          size/2, size/2, 0,
          size/2, size/2, size/2 * currentScale
        );

        if (isBaseStation) {
          // 基站蓝色光晕
          gradient.addColorStop(0, `rgba(0, 150, 255, ${0.6 * currentScale})`);
          gradient.addColorStop(0.3, `rgba(0, 100, 255, ${0.3 * currentScale})`);
          gradient.addColorStop(0.7, `rgba(0, 50, 255, ${0.1 * currentScale})`);
          gradient.addColorStop(1, 'rgba(0, 0, 255, 0)');
        } else {
          // 事件点黄色光晕
          gradient.addColorStop(0, `rgba(255, 255, 0, ${0.6 * currentScale})`);
          gradient.addColorStop(0.3, `rgba(255, 200, 0, ${0.3 * currentScale})`);
          gradient.addColorStop(0.7, `rgba(255, 150, 0, ${0.1 * currentScale})`);
          gradient.addColorStop(1, 'rgba(255, 100, 0, 0)');
        }

        context.fillStyle = gradient;
        context.fillRect(0, 0, size, size);
        return canvas;
      }, false),
      width: new Cesium.CallbackProperty(() => {
        return (isBaseStation ? 150 : 100) * glowScale.value;
      }, false),
      height: new Cesium.CallbackProperty(() => {
        return (isBaseStation ? 150 : 100) * glowScale.value;
      }, false),
      scaleByDistance: new Cesium.NearFarScalar(1000, 1.0, 5000, 0.5),
      translucencyByDistance: new Cesium.NearFarScalar(1000, 1.0, 5000, 0.3),
      verticalOrigin: Cesium.VerticalOrigin.CENTER,
      heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
      pixelOffset: new Cesium.Cartesian2(0, 0)
    }
  });

  if (!hasStation.value) {
    droneStation.value = {
      position: adjustedPosition,
      entity: pointEntity
    };
  }

  eventPoints.value.push(pointEntity);

  // 启动光晕动画（如果还没启动）
  if (!glowAnimationInterval) {
  startGlowAnimation();
  }

  // 自动聚焦到新添加的点
  props.viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromRadians(
      cartographic.longitude,
      cartographic.latitude,
      cartographic.height + 500
    ),
    duration: 1.5
  });

  return pointEntity, glowEntity;
};

// File handling methods
const handleFileInput = () => {
  fileInput.value.click();
};

const handleGeoJsonUpload = async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    const geojson = JSON.parse(text);
    
    if (geojson.type !== 'FeatureCollection') {
      throw new Error('无效的GeoJSON文件格式');
    }

    const points = geojson.features.filter(f => f.geometry.type === 'Point');
    points.forEach(point => {
      const [lon, lat] = point.geometry.coordinates;
      const position = Cesium.Cartesian3.fromDegrees(lon, lat, flightHeight.value);
      addEventPoint(position);
    });

    console.log(`已添加 ${points.length} 个事件点`);
  } catch (error) {
    console.error(`文件处理失败: ${error.message}`);
  }
};

// Genetic Algorithm methods
const initializePopulation = (waypoints) => {
  const population = [];
  const routeLength = waypoints.length;

  for (let i = 0; i < populationSize.value; i++) {
    const route = Array.from({ length: routeLength }, (_, i) => i);
    for (let j = routeLength - 1; j > 0; j--) {
      const k = Math.floor(Math.random() * (j + 1));
      [route[j], route[k]] = [route[k], route[j]];
    }
    population.push(route);
  }

  return population;
};

const calculateFitness = (route, startPoint, waypoints) => {
  let totalDistance = 0;
  let currentPoint = startPoint;

  if (route.length > 0) {
    totalDistance += Cesium.Cartesian3.distance(currentPoint, waypoints[route[0]]);
  }

  for (let i = 0; i < route.length - 1; i++) {
    const point1 = waypoints[route[i]];
    const point2 = waypoints[route[i + 1]];
    totalDistance += Cesium.Cartesian3.distance(point1, point2);
  }

  if (route.length > 0) {
    totalDistance += Cesium.Cartesian3.distance(
      waypoints[route[route.length - 1]], 
      startPoint
    );
  }

  return totalDistance;
};

const selectElites = (population, fitnessScores) => {
  const indexed = fitnessScores.map((score, index) => ({ score, index }));
  indexed.sort((a, b) => a.score - b.score);
  
  return indexed
    .slice(0, eliteSize.value)
    .map(item => [...population[item.index]]);
};

const selectParent = (population, fitnessScores) => {
  const tournamentSize = 5;
  let bestIndex = Math.floor(Math.random() * population.length);
  let bestFitness = fitnessScores[bestIndex];

  for (let i = 1; i < tournamentSize; i++) {
    const index = Math.floor(Math.random() * population.length);
    if (fitnessScores[index] < bestFitness) {
      bestIndex = index;
      bestFitness = fitnessScores[index];
    }
  }

  return [...population[bestIndex]];
};

const crossover = (parent1, parent2) => {
  const routeLength = parent1.length;
  const start = Math.floor(Math.random() * routeLength);
  const end = Math.floor(Math.random() * (routeLength - start)) + start;

  const child = new Array(routeLength).fill(-1);
  for (let i = start; i <= end; i++) {
    child[i] = parent1[i];
  }

  let currentIndex = 0;
  for (let i = 0; i < routeLength; i++) {
    const gene = parent2[i];
    if (!child.includes(gene)) {
      while (currentIndex < routeLength && child[currentIndex] !== -1) {
        currentIndex++;
      }
      if (currentIndex < routeLength) {
        child[currentIndex] = gene;
      }
    }
  }

  return child;
};

const mutate = (route) => {
  if (Math.random() < mutationRate.value) {
    const pos1 = Math.floor(Math.random() * route.length);
    const pos2 = Math.floor(Math.random() * route.length);
    [route[pos1], route[pos2]] = [route[pos2], route[pos1]];
  }
  return route;
};

const calculateShortestRoute = async (points) => {
  const startPoint = points[0];
  const waypoints = points.slice(1);
  
  let population = initializePopulation(waypoints);
  let bestDistance = Infinity;
  let bestRoute = null;

  for (let generation = 0; generation < maxGenerations.value; generation++) {
    // Update progress
    optimizationProgress.value = (generation / maxGenerations.value) * 100;

    const fitnessScores = population.map(route => 
      calculateFitness(route, startPoint, waypoints)
    );

    const bestIndex = fitnessScores.indexOf(Math.min(...fitnessScores));
    const currentBest = population[bestIndex];
    const currentBestDistance = fitnessScores[bestIndex];

    if (currentBestDistance < bestDistance) {
      bestDistance = currentBestDistance;
      bestRoute = currentBest;
    }

    const elites = selectElites(population, fitnessScores);
    const newPopulation = [...elites];

    while (newPopulation.length < populationSize.value) {
      const parent1 = selectParent(population, fitnessScores);
      const parent2 = selectParent(population, fitnessScores);
      let child = crossover(parent1, parent2);
      child = mutate(child);
      newPopulation.push(child);
    }

    population = newPopulation;

    // Add small delay to prevent UI blocking
    if (generation % 10 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  const finalRoute = [startPoint];
  bestRoute.forEach(index => finalRoute.push(waypoints[index]));
  finalRoute.push(startPoint);

  return finalRoute;
};

// Route planning and animation methods
const planRoute = async () => {
  if (eventPoints.value.length < 2) {
    console.log("至少需要2个事件点");
    return;
  }

  isProcessing.value = true;
  optimizationProgress.value = 0;
  
  try {
    clearRouteEntities();

    const points = eventPoints.value.map(point => point.position.getValue());
    const route = await calculateShortestRoute(points);
    
    if (route && route.length > 1) {
      routePositions.value = route;
      routeLength.value = calculateRouteLength(route);

      const pathEntity = props.viewer.entities.add({
      polyline: {
        positions: route,
        width: 5.5, // 加粗线条
        material: new Cesium.PolylineGlowMaterialProperty({
          color: Cesium.Color.RED.withAlpha(0.8), // 改为红色
          glowPower: 0.7,  // 增强发光效果
          taperPower: 0.3  // 调整锥形效果
        }),
        clampToGround: false
      }
    });

    // 添加闪烁动画路径
    const pathAnimationGlow = props.viewer.entities.add({
      polyline: {
        positions: route,
        width: 10, // 加宽动画效果
        material: new Cesium.PolylineDashMaterialProperty({
          color: Cesium.Color.fromCssColorString('#ff3333'), // 鲜艳的红色
          gapColor: Cesium.Color.fromCssColorString('#ff9999'), // 浅红色
          dashLength: 20.0, // 增加虚线长度
          dashPattern: 255  // 虚线样式
        })
      }
    });

    // 添加流动效果
    const pathAnimationFlow = props.viewer.entities.add({
      polyline: {
        positions: route,
        width: 8,
        material: new Cesium.PolylineTrailMaterialProperty({
          color: Cesium.Color.fromCssColorString('#ff4444'), // 警示红色
          duration: 1000, // 加快动画速度
        })
      }
    });

    // 添加额外的脉冲效果
    const pathPulse = props.viewer.entities.add({
      polyline: {
        positions: route,
        width: new Cesium.CallbackProperty(() => {
          return 4 + Math.sin(Date.now() / 100) * 2; // 创建呼吸效果
        }, false),
        material: new Cesium.ColorMaterialProperty(
          new Cesium.CallbackProperty(() => {
            return Cesium.Color.RED.withAlpha(0.3 + Math.sin(Date.now() / 200) * 0.2);
          }, false)
        )
      }
    });

    // 将所有效果添加到实体数组
    routeEntities.value.push(pathEntity, pathAnimationGlow, pathAnimationFlow, pathPulse);


      createDroneEntity();
      props.viewer.zoomTo(routeEntities.value);
    }
  } catch (error) {
    console.error(`路径规划失败: ${error.message}`);
  } finally {
    isProcessing.value = false;
    optimizationProgress.value = 100;
  }
};

const calculateRouteLength = (positions) => {
  let length = 0;
  for (let i = 0; i < positions.length - 1; i++) {
    length += Cesium.Cartesian3.distance(positions[i], positions[i + 1]);
  }
  return length;
};

const formatDistance = (meters) => {
  return meters < 1000
    ? `${Math.round(meters)} 米`
    : `${(meters / 1000).toFixed(2)} 公里`;
};

const createDroneEntity = () => {
  if (droneEntity.value) {
    props.viewer.entities.remove(droneEntity.value);
  }

  droneEntity.value = props.viewer.entities.add({
    position: routePositions.value[0],
    model: {
      uri: '/models/bell.glb',
      minimumPixelSize: 32,
      maximumScale: 20,
      heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
    },
    path: {
      resolution: 1,
      material: new Cesium.PolylineGlowMaterialProperty({
        glowPower: 0.1,
        color: Cesium.Color.YELLOW,
      }),
      width: 2,
      show: true
    }
  });
};

const toggleAnimation = () => {
  if (animationRunning.value) {
    stopAnimation();
  } else {
    startAnimation();
  }
};

const startAnimation = () => {
  if (!droneEntity.value || !routePositions.value.length) return;

  const positionProperty = new Cesium.SampledPositionProperty();
  const startTime = Cesium.JulianDate.now();
  const animationSpeed = 50;

  routePositions.value.forEach((pos, index) => {
    const time = Cesium.JulianDate.addSeconds(
      startTime,
      index * (1 / animationSpeed),
      new Cesium.JulianDate()
    );
    positionProperty.addSample(time, pos);
  });

  droneEntity.value.position = positionProperty;

  props.viewer.clock.startTime = startTime;
  props.viewer.clock.currentTime = startTime;
  props.viewer.clock.stopTime = Cesium.JulianDate.addSeconds(
    startTime,
    routePositions.value.length * (1 / animationSpeed),
    new Cesium.JulianDate()
  );
  props.viewer.clock.multiplier = animationSpeed;
  props.viewer.clock.shouldAnimate = true;
  props.viewer.clock.onTick.addEventListener(updateProgress);

  props.viewer.trackedEntity = droneEntity.value;
  animationRunning.value = true;
};

const stopAnimation = () => {
  if (!animationRunning.value) return;

  if (props.viewer.clock) {
    props.viewer.clock.shouldAnimate = false;
    props.viewer.clock.onTick.removeEventListener(updateProgress);
  }

  if (props.viewer.trackedEntity === droneEntity.value) {
    props.viewer.trackedEntity = undefined;
  }

  animationRunning.value = false;
  animationProgress.value = 0;
};

const updateProgress = () => {
  if (!animationRunning.value || !droneEntity.value?.position) return;

  const current = props.viewer.clock.currentTime;
  const start = props.viewer.clock.startTime;
  const stop = props.viewer.clock.stopTime;
  const totalSeconds = Cesium.JulianDate.secondsDifference(stop, start);
  const currentSeconds = Cesium.JulianDate.secondsDifference(current, start);
  
  animationProgress.value = (currentSeconds / totalSeconds) * 100;

  if (currentSeconds >= totalSeconds) {
    stopAnimation();
  }
};

// Cleanup methods
const clearRouteEntities = () => {
  routeEntities.value.forEach(entity => {
    if (props.viewer.entities.contains(entity)) {
      props.viewer.entities.remove(entity);
    }
  });
  
  if (droneEntity.value && props.viewer.entities.contains(droneEntity.value)) {
    props.viewer.entities.remove(droneEntity.value);
  }

  routePositions.value = [];
  routeEntities.value = [];
  droneEntity.value = null;
  routeLength.value = 0;
  animationProgress.value = 0;
};

// 添加在其他方法之后
const startGlowAnimation = () => {
  console.log('开始光晕动画'); // 添加这行日志
  if (glowAnimationInterval) {
    clearInterval(glowAnimationInterval);
  }
  
  glowAnimationInterval = setInterval(() => {
    const time = Date.now() / 500; // 控制闪烁速度
    glowScale.value = 2.8 + Math.sin(time) * 0.4; // 在0.4-1.2之间变化
  }, 100);
};

// 修改现有的 clearAll 函数，添加动画清理
const clearAll = () => {
  stopAnimation();
  clearRouteEntities();
  
  if (glowAnimationInterval) {
    clearInterval(glowAnimationInterval);
    glowAnimationInterval = null;
  }

  eventPoints.value.forEach(point => {
    if (props.viewer.entities.contains(point)) {
      props.viewer.entities.remove(point);
    }
  });
  
  if (droneStation.value?.entity) {
    props.viewer.entities.remove(droneStation.value.entity);
  }

    props.viewer.entities.removeAll(); // 清除所有实体
  
  eventPoints.value = [];
  droneStation.value = null;
  optimizationProgress.value = 0;
};

// 修改 onBeforeUnmount 钩子，添加动画清理
onBeforeUnmount(() => {
  document.removeEventListener('mousemove', handleDrag);
  document.removeEventListener('mouseup', stopDrag);
  stopAnimation();
  if (glowAnimationInterval) {
    clearInterval(glowAnimationInterval);
  }
  clearAll();
});

</script>

<style scoped>
.contingency {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 320px;
  background: rgba(27, 27, 27, 0.9);
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 8px;
  color: white;
  font-size: 14px;
  z-index: 1000;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(10px);
}

.panel-header {
  display: flex;
  align-items: center;
  padding: 12px;
  background: rgba(124, 255, 203, 0.1);
  border-bottom: 1px solid rgba(124, 255, 203, 0.2);
  border-radius: 8px 8px 0 0;
  cursor: move;
}

.drag-indicator {
  margin-right: 8px;
  color: rgba(124, 255, 203, 0.5);
  user-select: none;
}

.panel-title {
  flex: 1;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 8px;
}

.title-icon {
  font-size: 16px;
}

.panel-close {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  font-size: 18px;
  padding: 4px 8px;
}

.panel-close:hover {
  color: white;
}

.panel-content {
  padding: 16px;
  max-height: 600px;
  overflow-y: auto;
}

.panel-content.collapsed {
  display: none;
}

.section-panel {
  background: rgba(124, 255, 203, 0.05);
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 16px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 500;
  margin-bottom: 12px;
  color: rgba(124, 255, 203, 0.9);
}

.control-buttons {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.control-btn {
  flex: 1;
  min-width: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 16px;
  background: rgba(124, 255, 203, 0.1);
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 6px;
  color: white;
  cursor: pointer;
  transition: all 0.3s;
}

.control-btn:hover:not(:disabled) {
  background: rgba(124, 255, 203, 0.2);
  transform: translateY(-1px);
}

.control-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.control-btn.active {
  background: rgba(124, 255, 203, 0.3);
  border-color: rgba(124, 255, 203, 0.5);
}

.setting-group {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.setting-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.slider-container {
  display: flex;
  align-items: center;
  gap: 12px;
}

.slider-container input[type="range"] {
  flex: 1;
  height: 4px;
  background: rgba(124, 255, 203, 0.2);
  border-radius: 2px;
  outline: none;
}

.value-label {
  min-width: 60px;
  text-align: right;
  color: rgba(124, 255, 203, 0.9);
}

.ga-params {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  background: rgba(124, 255, 203, 0.05);
  border-radius: 4px;
}

.param-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.param-row input {
  width: 80px;
  padding: 4px 8px;
  background: rgba(124, 255, 203, 0.1);
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 4px;
  color: white;
  text-align: right;
}

.info-panel {
  margin-top: 16px;
}

/* 接上文的 style 部分 */
.info-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.info-label {
  color: rgba(255, 255, 255, 0.7);
}

.info-value {
  color: rgba(124, 255, 203, 0.9);
}

.progress-container {
  flex: 1;
  margin-left: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-bar {
  flex: 1;
  height: 4px;
  background: rgba(124, 255, 203, 0.1);
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: rgba(124, 255, 203, 0.8);
  transition: width 0.3s;
}

.progress-value {
  min-width: 40px;
  text-align: right;
  color: rgba(124, 255, 203, 0.9);
}

.collapse-btn {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  padding: 4px;
  margin-left: auto;
}

.collapse-btn:hover {
  color: white;
}

::-webkit-scrollbar {
  width: 6px;
}

::-webkit-scrollbar-track {
  background: rgba(124, 255, 203, 0.1);
  border-radius: 3px;
}

::-webkit-scrollbar-thumb {
  background: rgba(124, 255, 203, 0.3);
  border-radius: 3px;
}

::-webkit-scrollbar-thumb:hover {
  background: rgba(124, 255, 203, 0.5);
}

@keyframes pulse {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.05);
  }
  100% {
    transform: scale(1);
  }
}

.control-btn.active:not(:disabled) {
  animation: pulse 2s infinite;
}
</style>
<template>
  <div id="slope-analysis" class="component-panel" :style="panelStyle">
    <div class="panel-header" @mousedown="startDrag">
      <h3>坡度坡向分析</h3>
      <div class="panel-controls">
        <button class="minimize-btn" @click="toggleMinimize">
          {{ isMinimized ? '+' : '-' }}
        </button>
        <button class="close-btn" @click="closePanel">×</button>
      </div>
    </div>

    <div v-if="!isMinimized" class="panel-body">
      <div class="analysis-options">
        <div class="option-row">
          <button 
            class="draw-btn"
            @click="startDrawing"
            :disabled="isDrawing || hasResults"
            :class="{ active: isDrawing }"
          >
            <i class="btn-icon">✏️</i> 绘制分析区域
          </button>
          <div class="hint-text" v-if="isDrawing">
            左键点击添加点，右键点击完成绘制
          </div>
        </div>

        <!-- 地形信息显示 -->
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

        <div class="settings-panel" v-if="terrainInfo.valid && !hasResults">
          <div class="setting-row">
            <label for="grid-size">网格密度:</label>
            <select id="grid-size" v-model="gridSize">
              <option value="10">低 (10x10)</option>
              <option value="50">中 (50x50)</option>
              <option value="100">高 (100x100)</option>
            </select>
          </div>
          
          <div class="setting-row">
            <label for="color-scheme">颜色方案:</label>
            <select id="color-scheme" v-model="colorScheme">
              <option value="blueToRed">蓝到红(坡度)</option>
              <option value="rainbow">彩虹色(坡度)</option>
              <option value="terrain">地形色系(坡度)</option>
              <option value="fire">火系(坡度)</option>
              <option value="bluePurple">蓝紫色系(坡度)</option>
              <option value="greenBrown">绿棕色系(坡度)</option>
              <option value="arrows">箭头(坡向)</option>
              <option value="combined">组合显示</option>
            </select>
          </div>
        </div>

        <div class="action-row">
          <button 
            class="action-btn primary" 
            @click="runAnalysis"
            :disabled="!terrainInfo.valid || isAnalyzing"
          >
            {{ isAnalyzing ? '分析中...' : '运行分析' }}
          </button>
          <button 
            class="action-btn danger" 
            @click="clearResults"
            :disabled="!hasResults"
          >
            清除结果
          </button>
        </div>
      </div>

      <div v-if="hasResults" class="result-panel">
        <h4>分析结果</h4>
        <div class="slope-legend">
          <div v-for="(item, index) in slopeClasses" :key="index" class="legend-item">
            <div class="color-box" :style="{ backgroundColor: item.color }"></div>
            <span class="legend-label">{{ item.label }}: {{ item.percentage.toFixed(2) }}%</span>
          </div>
        </div>
        <div v-if="averageSlope" class="summary-stats">
          <p>平均坡度: {{ averageSlope.toFixed(2) }}°</p>
          <p>最大坡度: {{ maxSlope.toFixed(2) }}°</p>
          <p>主要坡向: {{ dominantAspect }}</p>
        </div>
      </div>
    </div>

    <!-- 全屏加载状态 -->
    <LoadingSpinner 
      v-if="isProcessing" 
      overlay 
      text="坡度分析计算中，请稍候..." 
      spinnerStyle="rhombus"
    />
  </div>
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

// 面板控制
const isMinimized = ref(false);
const position = ref({ x: 0, y: 0 });
const isDragging = ref(false);
const dragOffset = ref({ x: 0, y: 0 });

// 分析控制
const isDrawing = ref(false);
const hasResults = ref(false);
const isAnalyzing = ref(false);
const gridSize = ref(50);
const colorScheme = ref('blueToRed'); // 默认改为蓝到红
const isProcessing = ref(false); // 添加处理状态变量

// 地形信息
const terrainInfo = ref({
  valid: false,
  minHeight: 0,
  maxHeight: 0
});

// 绘制工具
const drawHandler = ref(null);
const activeShapePoints = ref([]);
const activeShape = ref(null);
const floatingPoint = ref(null);
const tempEntities = ref([]);

// 分析结果
const slopeClasses = ref([
  { color: '#0d47a1', label: '平缓 (<5°)', percentage: 0, range: [0, 5] },
  { color: '#1976d2', label: '缓坡 (5-15°)', percentage: 0, range: [5, 15] },
  { color: '#42a5f5', label: '中坡 (15-25°)', percentage: 0, range: [15, 25] },
  { color: '#ffee58', label: '陡坡 (25-35°)', percentage: 0, range: [25, 35] },
  { color: '#ff9800', label: '急坡 (35-45°)', percentage: 0, range: [35, 45] },
  { color: '#f44336', label: '险坡 (45-55°)', percentage: 0, range: [45, 55] },
  { color: '#b71c1c', label: '峭壁 (>55°)', percentage: 0, range: [55, 90] }
]);
const averageSlope = ref(null);
const maxSlope = ref(null);
const dominantAspect = ref('');

// 分析实体集合
const analysisEntities = ref([]);

// 计算面板样式
const panelStyle = computed(() => {
  return {
    top: `${position.value.y}px`,
    left: `${position.value.x}px`,
    right: 'auto',
    bottom: 'auto'
  };
});

// 拖拽功能
const startDrag = (event) => {
  if (event.target.closest('.panel-controls')) return;
  
  isDragging.value = true;
  dragOffset.value = {
    x: event.clientX - position.value.x,
    y: event.clientY - position.value.y
  };

  // 添加全局事件监听
  document.addEventListener('mousemove', handleDrag);
  document.addEventListener('mouseup', stopDrag);
};

const handleDrag = (event) => {
  if (isDragging.value) {
    position.value = {
      x: event.clientX - dragOffset.value.x,
      y: event.clientY - dragOffset.value.y
    };
  }
};

const stopDrag = () => {
  isDragging.value = false;
  document.removeEventListener('mousemove', handleDrag);
  document.removeEventListener('mouseup', stopDrag);
};

const toggleMinimize = () => {
  isMinimized.value = !isMinimized.value;
};

const closePanel = () => {
  clearResults();
  emit('close');
};

// 开始绘制
const startDrawing = () => {
  clearResults();
  isDrawing.value = true;
  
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
      alert('至少需要3个点才能形成有效区域');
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
  try {
    isProcessing.value = true;
    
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
    
    // 使用turf创建线和多边形
    const line = turf.lineString(geoPositions);
    const polygon = turf.polygon([geoPositions]);
    
    // 分割线以获取更详细的点采样
    const chunk = turf.lineChunk(line, 10, { units: 'meters' });
    
    // 提取所有点
    const samplingPoints = [];
    chunk.features.forEach(feature => {
      feature.geometry.coordinates.forEach(coord => {
        samplingPoints.push(Cesium.Cartographic.fromDegrees(coord[0], coord[1]));
      });
    });
    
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
      samplingPoints: updatedPositions,
      polygon: polygon
    };
    
  } catch (error) {
    console.error('地形分析错误:', error);
    alert('地形分析失败: ' + error.message);
  } finally {
    isProcessing.value = false;
  }
};

// 分析功能
const runAnalysis = async () => {
  if (!terrainInfo.value.valid || isAnalyzing.value) return;
  
  isAnalyzing.value = true;
  isProcessing.value = true; // 显示全屏加载
  
  try {
    // 添加短暂延迟，确保加载动画有时间显示
    await new Promise(resolve => setTimeout(resolve, 50));
    
    // 创建网格
    const grid = createGrid(terrainInfo.value.polygon, parseInt(gridSize.value));
    
    // 采样高程
    const elevationData = await sampleTerrainForGrid(grid);
    
    // 计算坡度和坡向
    const slopeData = calculateSlopeAndAspect(elevationData);
    
    // 可视化结果
    visualizeResults(slopeData);
    
    // 计算统计数据
    calculateStatistics(slopeData);
    
    hasResults.value = true;
  } catch (error) {
    console.error('坡度分析失败:', error);
    alert('分析过程中发生错误，请重试');
  } finally {
    isAnalyzing.value = false;
    isProcessing.value = false; // 隐藏全屏加载
  }
};

const createGrid = (polygon, gridSize) => {
  // 使用turf创建网格
  const bbox = turf.bbox(polygon);
  const cellWidth = (bbox[2] - bbox[0]) / gridSize;
  const cellHeight = (bbox[3] - bbox[1]) / gridSize;
  
  const grid = [];
  
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const west = bbox[0] + (x * cellWidth);
      const south = bbox[1] + (y * cellHeight);
      const east = west + cellWidth;
      const north = south + cellHeight;
      
      const cell = turf.bboxPolygon([west, south, east, north]);
      
      // 检查网格单元是否与选择的多边形相交
      if (turf.booleanIntersects(cell, polygon)) {
        grid.push(cell);
      }
    }
  }
  
  return grid;
};

const sampleTerrainForGrid = async (grid) => {
  // 为每个网格单元创建采样点
  const samplePoints = [];
  
  for (const cell of grid) {
    const coords = cell.geometry.coordinates[0];
    
    // 每个单元格采样9个点 (4个角点和5个中间点)
    const centerPoint = turf.center(cell);
    
    samplePoints.push({
      cell,
      points: [
        { pos: coords[0], type: 'corner' }, // 左下
        { pos: coords[1], type: 'corner' }, // 左上
        { pos: coords[2], type: 'corner' }, // 右上
        { pos: coords[3], type: 'corner' }, // 右下
        { pos: [coords[0][0], (coords[0][1] + coords[1][1]) / 2], type: 'edge' }, // 左中
        { pos: [(coords[1][0] + coords[2][0]) / 2, coords[1][1]], type: 'edge' }, // 上中
        { pos: [coords[2][0], (coords[2][1] + coords[3][1]) / 2], type: 'edge' }, // 右中
        { pos: [(coords[0][0] + coords[3][0]) / 2, coords[0][1]], type: 'edge' }, // 下中
        { pos: centerPoint.geometry.coordinates, type: 'center' } // 中心
      ]
    });
  }
  
  // 创建所有采样点的数组
  const allSamplingPoints = [];
  for (const cellData of samplePoints) {
    for (const point of cellData.points) {
      allSamplingPoints.push(Cesium.Cartographic.fromDegrees(point.pos[0], point.pos[1]));
    }
  }
  
  // 使用Cesium的地形采样
  const terrainProvider = props.viewer.terrainProvider;
  const updatedPositions = await Cesium.sampleTerrainMostDetailed(terrainProvider, allSamplingPoints);
  
  // 将采样结果重新关联到网格单元
  let positionIndex = 0;
  for (const cellData of samplePoints) {
    for (let i = 0; i < cellData.points.length; i++) {
      const sampledPosition = updatedPositions[positionIndex++];
      cellData.points[i].height = sampledPosition.height;
      cellData.points[i].cartographic = sampledPosition;
    }
  }
  
  return samplePoints;
};

const calculateSlopeAndAspect = (gridData) => {
  const results = [];
  
  for (const cellData of gridData) {
    const { cell, points } = cellData;
    
    // 获取中心点
    const centerPoint = points.find(p => p.type === 'center');
    
    // 计算从中心点到边缘点的坡度和坡向
    const slopeValues = [];
    const aspectValues = [];
    
    for (let i = 0; i < 8; i++) {
      const edgePoint = points[i];
      
      // 计算三维空间中的向量
      const centerCart = Cesium.Cartesian3.fromDegrees(
        centerPoint.pos[0], 
        centerPoint.pos[1], 
        centerPoint.height
      );
      
      const edgeCart = Cesium.Cartesian3.fromDegrees(
        edgePoint.pos[0], 
        edgePoint.pos[1], 
        edgePoint.height
      );
      
      // 水平距离
      const flatCenterCart = Cesium.Cartesian3.fromDegrees(
        centerPoint.pos[0], 
        centerPoint.pos[1], 
        0
      );
      
      const flatEdgeCart = Cesium.Cartesian3.fromDegrees(
        edgePoint.pos[0], 
        edgePoint.pos[1], 
        0
      );
      
      const horizontalDistance = Cesium.Cartesian3.distance(flatCenterCart, flatEdgeCart);
      
      // 高程差
      const heightDifference = edgePoint.height - centerPoint.height;
      
      // 计算坡度 (弧度)
      const slope = Math.atan(Math.abs(heightDifference) / horizontalDistance);
      
      // 计算坡向 (弧度)
      const dx = edgePoint.pos[0] - centerPoint.pos[0];
      const dy = edgePoint.pos[1] - centerPoint.pos[1];
      let aspect = Math.atan2(dy, dx);
      
      // 将坡向转换为地理方向 (北=0°，顺时针)
      aspect = (Math.PI * 1.5 - aspect) % (Math.PI * 2);
      
      slopeValues.push(slope);
      aspectValues.push(aspect);
    }
    
    // 计算平均坡度和坡向
    const avgSlope = slopeValues.reduce((sum, val) => sum + val, 0) / slopeValues.length;
    
    // 对于坡向，我们不能简单取平均值，而是使用向量平均
    const cosSum = aspectValues.reduce((sum, val) => sum + Math.cos(val), 0);
    const sinSum = aspectValues.reduce((sum, val) => sum + Math.sin(val), 0);
    const avgAspect = Math.atan2(sinSum, cosSum);
    
    // 找出最大坡度及其方向
    const maxSlopeIndex = slopeValues.indexOf(Math.max(...slopeValues));
    const maxSlope = slopeValues[maxSlopeIndex];
    const maxSlopeAspect = aspectValues[maxSlopeIndex];
    
    results.push({
      cell,
      center: centerPoint,
      avgSlope,
      avgAspect: (avgAspect + Math.PI * 2) % (Math.PI * 2), // 确保结果在0-2π之间
      maxSlope,
      maxSlopeAspect: (maxSlopeAspect + Math.PI * 2) % (Math.PI * 2),
      slopeValues,
      aspectValues
    });
  }
  
  return results;
};

const visualizeResults = (slopeData) => {
  for (const cell of slopeData) {
    // 获取网格的坐标
    const coords = cell.cell.geometry.coordinates[0];
    
    // 根据坡度获取颜色
    const slopeDegrees = Cesium.Math.toDegrees(cell.maxSlope);
    const color = getSlopeColor(slopeDegrees);
    
    // 添加填充的多边形
    const positions = coords.map(coord => 
      Cesium.Cartesian3.fromDegrees(coord[0], coord[1])
    );
    
    // 闭合多边形
    positions.push(positions[0]);
    
    const entity = props.viewer.entities.add({
      polygon: {
        hierarchy: {
          positions
        },
        material: color,
        classificationType: Cesium.ClassificationType.TERRAIN
      }
    });
    
    analysisEntities.value.push(entity);
    
    // 如果选择了箭头显示模式或组合显示模式，添加坡向箭头
    if (colorScheme.value === 'arrows' || colorScheme.value === 'combined') {
      // 创建表示坡向的箭头
      const centerPos = cell.center.pos;
      const aspect = cell.maxSlopeAspect;
      
      // 根据坡向角度计算箭头终点
      const arrowLength = 0.0005; // 控制箭头长度
      const endLon = centerPos[0] + Math.cos(aspect) * arrowLength;
      const endLat = centerPos[1] + Math.sin(aspect) * arrowLength;
      
      const arrowEntity = props.viewer.entities.add({
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArrayHeights([
            centerPos[0], centerPos[1], cell.center.height + 5,
            endLon, endLat, cell.center.height + 5
          ]),
          width: 2,
          material: new Cesium.PolylineArrowMaterialProperty(
            Cesium.Color.WHITE
          ),
          clampToGround: true
        }
      });
      
      analysisEntities.value.push(arrowEntity);
    }
  }
};

const getSlopeColor = (slopeDegrees) => {
  // 根据坡度分类返回相应的颜色
  let colorString;
  
  // 蓝到红配色（默认）
  if (colorScheme.value === 'blueToRed' || colorScheme.value === 'combined') {
    if (slopeDegrees < 5) {
      colorString = '#0d47a1'; // 深蓝
    } else if (slopeDegrees < 15) {
      colorString = '#1976d2'; // 蓝
    } else if (slopeDegrees < 25) {
      colorString = '#42a5f5'; // 浅蓝
    } else if (slopeDegrees < 35) {
      colorString = '#ffee58'; // 黄
    } else if (slopeDegrees < 45) {
      colorString = '#ff9800'; // 橙
    } else if (slopeDegrees < 55) {
      colorString = '#f44336'; // 红
    } else {
      colorString = '#b71c1c'; // 深红
    }
  } 
  // 彩虹色方案
  else if (colorScheme.value === 'rainbow') {
    if (slopeDegrees < 5) {
      colorString = '#1a237e'; // 深靛蓝
    } else if (slopeDegrees < 15) {
      colorString = '#0d47a1'; // 蓝
    } else if (slopeDegrees < 25) {
      colorString = '#00897b'; // 青绿
    } else if (slopeDegrees < 35) {
      colorString = '#fdd835'; // 黄
    } else if (slopeDegrees < 45) {
      colorString = '#fb8c00'; // 橙
    } else if (slopeDegrees < 55) {
      colorString = '#e53935'; // 红
    } else {
      colorString = '#880e4f'; // 紫红
    }
  }
  // 地形色系
  else if (colorScheme.value === 'terrain') {
    if (slopeDegrees < 5) {
      colorString = '#1b5e20'; // 深绿 - 平原
    } else if (slopeDegrees < 15) {
      colorString = '#43a047'; // 绿 - 丘陵
    } else if (slopeDegrees < 25) {
      colorString = '#827717'; // 棕绿 - 小山
    } else if (slopeDegrees < 35) {
      colorString = '#a1887f'; // 灰棕 - 山地
    } else if (slopeDegrees < 45) {
      colorString = '#795548'; // 棕色 - 陡峭山地
    } else if (slopeDegrees < 55) {
      colorString = '#757575'; // 灰色 - 悬崖
    } else {
      colorString = '#263238'; // 深灰 - 峭壁
    }
  }
  // 火系配色
  else if (colorScheme.value === 'fire') {
    if (slopeDegrees < 5) {
      colorString = '#ffecb3'; // 淡黄
    } else if (slopeDegrees < 15) {
      colorString = '#ffe082'; // 浅黄
    } else if (slopeDegrees < 25) {
      colorString = '#ffd54f'; // 黄
    } else if (slopeDegrees < 35) {
      colorString = '#ffb300'; // 琥珀
    } else if (slopeDegrees < 45) {
      colorString = '#ff8f00'; // 深琥珀
    } else if (slopeDegrees < 55) {
      colorString = '#e65100'; // 深橙
    } else {
      colorString = '#bf360c'; // 红褐色
    }
  }
  // 蓝紫色系
  else if (colorScheme.value === 'bluePurple') {
    if (slopeDegrees < 5) {
      colorString = '#e3f2fd'; // 极淡蓝
    } else if (slopeDegrees < 15) {
      colorString = '#90caf9'; // 淡蓝
    } else if (slopeDegrees < 25) {
      colorString = '#42a5f5'; // 蓝
    } else if (slopeDegrees < 35) {
      colorString = '#1976d2'; // 深蓝
    } else if (slopeDegrees < 45) {
      colorString = '#303f9f'; // 靛蓝
    } else if (slopeDegrees < 55) {
      colorString = '#512da8'; // 深紫
    } else {
      colorString = '#4a148c'; // 紫
    }
  }
  // 绿棕色系
  else if (colorScheme.value === 'greenBrown') {
    if (slopeDegrees < 5) {
      colorString = '#c8e6c9'; // 淡绿
    } else if (slopeDegrees < 15) {
      colorString = '#81c784'; // 浅绿
    } else if (slopeDegrees < 25) {
      colorString = '#4caf50'; // 绿
    } else if (slopeDegrees < 35) {
      colorString = '#2e7d32'; // 深绿
    } else if (slopeDegrees < 45) {
      colorString = '#8d6e63'; // 浅棕
    } else if (slopeDegrees < 55) {
      colorString = '#6d4c41'; // 棕
    } else {
      colorString = '#3e2723'; // 深棕
    }
  }
  // 箭头模式下使用半透明色
  else {
    colorString = '#ffffff33';
  }
  
  return Cesium.Color.fromCssColorString(colorString);
};

const calculateStatistics = (slopeData) => {
  // 计算各坡度等级的比例
  const slopeCountByClass = [0, 0, 0, 0, 0, 0, 0];
  let totalCount = slopeData.length;
  
  // 计算总体统计
  let sumSlope = 0;
  let maxSlopeValue = 0;
  const aspectCounts = {
    '北': 0, '东北': 0, '东': 0, '东南': 0,
    '南': 0, '西南': 0, '西': 0, '西北': 0
  };
  
  for (const cell of slopeData) {
    const slopeDegrees = Cesium.Math.toDegrees(cell.maxSlope);
    sumSlope += slopeDegrees;
    
    if (slopeDegrees > maxSlopeValue) {
      maxSlopeValue = slopeDegrees;
    }
    
    // 统计坡度分类
    if (slopeDegrees < 5) {
      slopeCountByClass[0]++;
    } else if (slopeDegrees < 15) {
      slopeCountByClass[1]++;
    } else if (slopeDegrees < 25) {
      slopeCountByClass[2]++;
    } else if (slopeDegrees < 35) {
      slopeCountByClass[3]++;
    } else if (slopeDegrees < 45) {
      slopeCountByClass[4]++;
    } else if (slopeDegrees < 55) {
      slopeCountByClass[5]++;
    } else {
      slopeCountByClass[6]++;
    }
    
    // 统计坡向
    const aspectDegrees = Cesium.Math.toDegrees(cell.maxSlopeAspect);
    if (aspectDegrees >= 337.5 || aspectDegrees < 22.5) {
      aspectCounts['北']++;
    } else if (aspectDegrees >= 22.5 && aspectDegrees < 67.5) {
      aspectCounts['东北']++;
    } else if (aspectDegrees >= 67.5 && aspectDegrees < 112.5) {
      aspectCounts['东']++;
    } else if (aspectDegrees >= 112.5 && aspectDegrees < 157.5) {
      aspectCounts['东南']++;
    } else if (aspectDegrees >= 157.5 && aspectDegrees < 202.5) {
      aspectCounts['南']++;
    } else if (aspectDegrees >= 202.5 && aspectDegrees < 247.5) {
      aspectCounts['西南']++;
    } else if (aspectDegrees >= 247.5 && aspectDegrees < 292.5) {
      aspectCounts['西']++;
    } else {
      aspectCounts['西北']++;
    }
  }
  
  // 更新坡度分类百分比
  for (let i = 0; i < 7; i++) {
    slopeClasses.value[i].percentage = (slopeCountByClass[i] / totalCount) * 100;
  }
  
  // 更新总体统计
  averageSlope.value = sumSlope / totalCount;
  maxSlope.value = maxSlopeValue;
  
  // 找出最主要的坡向
  let maxAspectCount = 0;
  let maxAspect = '';
  for (const [aspect, count] of Object.entries(aspectCounts)) {
    if (count > maxAspectCount) {
      maxAspectCount = count;
      maxAspect = aspect;
    }
  }
  dominantAspect.value = maxAspect;
  
  // 更新坡度分类颜色
  const colorMap = {
    'blueToRed': ['#0d47a1', '#1976d2', '#42a5f5', '#ffee58', '#ff9800', '#f44336', '#b71c1c'],
    'rainbow': ['#1a237e', '#0d47a1', '#00897b', '#fdd835', '#fb8c00', '#e53935', '#880e4f'],
    'terrain': ['#1b5e20', '#43a047', '#827717', '#a1887f', '#795548', '#757575', '#263238'],
    'fire': ['#ffecb3', '#ffe082', '#ffd54f', '#ffb300', '#ff8f00', '#e65100', '#bf360c'],
    'bluePurple': ['#e3f2fd', '#90caf9', '#42a5f5', '#1976d2', '#303f9f', '#512da8', '#4a148c'],
    'greenBrown': ['#c8e6c9', '#81c784', '#4caf50', '#2e7d32', '#8d6e63', '#6d4c41', '#3e2723'],
    'arrows': ['#ffffff33', '#ffffff33', '#ffffff33', '#ffffff33', '#ffffff33', '#ffffff33', '#ffffff33']
  };
  
  // 更新图例颜色
  const selectedColors = colorMap[colorScheme.value] || colorMap['blueToRed'];
  for (let i = 0; i < 7; i++) {
    slopeClasses.value[i].color = selectedColors[i];
    slopeClasses.value[i].percentage = (slopeCountByClass[i] / totalCount) * 100;
  }
};

const clearResults = () => {
  // 移除所有分析实体
  for (const entity of analysisEntities.value) {
    props.viewer.entities.remove(entity);
  }
  analysisEntities.value = [];
  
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
  
  // 重置结果统计
  for (let i = 0; i < slopeClasses.value.length; i++) {
    slopeClasses.value[i].percentage = 0;
  }
  averageSlope.value = null;
  maxSlope.value = null;
  dominantAspect.value = '';
  
  // 重置状态
  activeShapePoints.value = [];
  terrainInfo.value = { valid: false, minHeight: 0, maxHeight: 0 };
  isDrawing.value = false;
  hasResults.value = false;
  
  // 清除事件处理器
  if (drawHandler.value) {
    drawHandler.value.destroy();
    drawHandler.value = null;
  }
};

// 初始化位置
onMounted(() => {
  position.value = { x: 70, y: 70 };
});

// 清理资源
onBeforeUnmount(() => {
  clearResults();
});
</script>

<style scoped>
.component-panel {
  position: fixed;
  z-index: 1000;
  background: rgba(30, 30, 40, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 6px;
  color: white;
  width: 320px;
  min-height: 40px;
  max-height: 80vh;
  overflow-y: auto;
  backdrop-filter: blur(4px);
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: rgba(40, 40, 50, 0.6);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  cursor: move;
  user-select: none;
}

.panel-header h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
}

.panel-controls {
  display: flex;
  gap: 8px;
}

.panel-controls button {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  font-size: 16px;
  padding: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color 0.2s;
}

.panel-controls button:hover {
  color: white;
}

.panel-body {
  padding: 12px;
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
  margin-top: 2px;
  font-size: 12px;
  color: rgba(255, 255, 193, 0.8);
  text-align: center;
}

.terrain-info {
  background-color: rgba(0, 0, 0, 0.1);
  padding: 10px;
  border-radius: 6px;
  margin-bottom: 5px;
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

.setting-row select {
  background: rgba(60, 60, 70, 0.6);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  padding: 4px 8px;
  width: 150px;
}

.action-row {
  display: flex;
  gap: 8px;
}

.action-btn {
  background: rgba(60, 60, 70, 0.6);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  padding: 6px 12px;
  cursor: pointer;
  flex: 1;
  font-size: 12px;
  transition: all 0.2s;
}

.action-btn:hover {
  background: rgba(70, 70, 80, 0.7);
  border-color: rgba(255, 255, 255, 0.3);
}

.action-btn.primary {
  background: rgba(30, 144, 255, 0.6);
  border-color: rgba(30, 144, 255, 0.4);
}

.action-btn.primary:hover {
  background: rgba(30, 144, 255, 0.7);
}

.action-btn.danger {
  background: rgba(220, 53, 69, 0.6);
  border-color: rgba(220, 53, 69, 0.4);
}

.action-btn.danger:hover {
  background: rgba(220, 53, 69, 0.7);
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.result-panel {
  margin-top: 16px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 4px;
  padding: 12px;
}

.result-panel h4 {
  margin: 0 0 10px 0;
  font-size: 14px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.9);
}

.slope-legend {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 10px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.color-box {
  width: 16px;
  height: 16px;
  border-radius: 3px;
}

.legend-label {
  flex: 1;
}

.summary-stats {
  margin-top: 10px;
  font-size: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding-top: 10px;
}

.summary-stats p {
  margin: 4px 0;
}
</style>

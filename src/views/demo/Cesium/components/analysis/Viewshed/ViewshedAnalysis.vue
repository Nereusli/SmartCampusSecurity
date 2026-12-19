<template>
  <div id="viewshed-analysis" class="viewshed-analysis" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">👁️</i> 可视域分析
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
            <div 
              :class="['mode-option', { active: analysisMode === 'click' }]"
              @click="analysisMode = 'click'">
              <i class="mode-icon">👆</i>
              <span>点击选点</span>
            </div>
            <div 
              :class="['mode-option', { active: analysisMode === 'drag' }]"
              @click="analysisMode = 'drag'">
              <i class="mode-icon">✋</i>
              <span>拖拽选点</span>
            </div>
          </div>
        </div>
        
        <div class="control-group">
          <label>视角范围:</label>
          <div class="slider-container">
            <input 
              type="range" 
              min="10" 
              max="120" 
              step="5" 
              v-model.number="viewAngle" 
              :disabled="analysisActive">
            <span class="slider-value">{{ viewAngle }}°</span>
          </div>
        </div>
        
        <div class="control-group">
          <label>可视距离:</label>
          <div class="input-group">
            <input 
              type="number" 
              min="100" 
              max="10000" 
              step="100" 
              v-model.number="viewDistance" 
              :disabled="analysisActive">
            <span class="input-unit">米</span>
          </div>
        </div>
        
        <div class="control-group">
          <label>分析精度:</label>
          <div class="slider-container">
            <input 
              type="range" 
              min="1" 
              max="10" 
              step="1" 
              v-model.number="resolution" 
              :disabled="analysisActive">
            <span class="slider-value">{{ resolution }}°</span>
          </div>
          <div class="hint-text">较小的值精度更高但计算更慢</div>
        </div>
      </div>
      
      <div class="visualization-section">
        <div class="control-group">
          <label>可视区域颜色:</label>
          <div class="color-picker">
            <div 
              v-for="color in visibleColors" 
              :key="color.value"
              :class="['color-option', { active: visibleAreaColor === color.value }]"
              :style="{ backgroundColor: color.value }"
              @click="visibleAreaColor = color.value">
            </div>
          </div>
        </div>
        
        <div class="control-group">
          <label>不可视区域颜色:</label>
          <div class="color-picker">
            <div 
              v-for="color in invisibleColors" 
              :key="color.value"
              :class="['color-option', { active: invisibleAreaColor === color.value }]"
              :style="{ backgroundColor: color.value }"
              @click="invisibleAreaColor = color.value">
            </div>
          </div>
        </div>
        
        <div class="control-group">
          <label class="checkbox-label">
            <input type="checkbox" v-model="showBoundaries" :disabled="analysisActive">
            <span>显示视域边界</span>
          </label>
        </div>
        
        <div class="control-group">
          <label class="checkbox-label">
            <input type="checkbox" v-model="enableTerrainClipping" :disabled="analysisActive">
            <span>开启地形裁剪</span>
          </label>
        </div>
      </div>
      
      <div class="actions">
        <button 
          class="start-btn" 
          @click="startAnalysis" 
          :disabled="analysisActive || analyzing">
          <i class="btn-icon">{{ analyzing ? '⏳' : '▶️' }}</i>
          {{ analyzing ? '分析中...' : '开始分析' }}
        </button>
        <button 
          class="clear-btn" 
          @click="clearAnalysis" 
          :disabled="!analysisActive && !analyzing">
          <i class="btn-icon">🗑️</i>
          清除
        </button>
      </div>
      
      <div class="instruction" v-if="!analysisActive && !analyzing">
        点击"开始分析"按钮，然后在地图上选择视点和视线方向
      </div>
      
      <div class="results" v-if="analysisResults">
        <div class="result-title">分析结果</div>
        <div class="result-item">
          <span class="result-label">可视区域:</span>
          <span class="result-value">{{ formatArea(analysisResults.visibleArea) }}</span>
        </div>
        <div class="result-item">
          <span class="result-label">可视比例:</span>
          <span class="result-value">{{ formatPercent(analysisResults.visibleRatio) }}</span>
        </div>
        <div class="result-item">
          <span class="result-label">最远可视点:</span>
          <span class="result-value">{{ formatDistance(analysisResults.maxVisibleDistance) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import * as Cesium from 'cesium';
import * as turf from '@turf/turf';
import ViewshedAreaCalculationShader from './ViewshedAreaCalculationShader.js';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// 控制参数
const viewAngle = ref(90); // 视角范围(度)
const viewDistance = ref(2000); // 可视距离(米)
const resolution = ref(2); // 分析精度(度)，每隔几度计算一次
const visibleAreaColor = ref('rgba(0, 255, 0, 0.4)'); // 可见区域颜色
const invisibleAreaColor = ref('rgba(255, 0, 0, 0.4)'); // 不可见区域颜色
const showBoundaries = ref(true); // 是否显示视域边界
const enableTerrainClipping = ref(true); // 是否启用地形裁剪
const analysisMode = ref('click'); // 分析模式

// 状态
const analysisActive = ref(false); // 是否处于分析状态
const analyzing = ref(false); // 是否正在分析中
const statusMessage = ref(''); // 状态消息
const analysisResults = ref(null); // 分析结果

// 3D面积计算着色器实例
let areaCalculationShader = null;

// 可视区域颜色选项
const visibleColors = [
  { value: 'rgba(0, 255, 0, 0.4)' }, // 绿色
  { value: 'rgba(0, 128, 255, 0.4)' }, // 蓝色
  { value: 'rgba(255, 255, 0, 0.4)' }, // 黄色
  { value: 'rgba(0, 255, 255, 0.4)' }, // 青色
  { value: 'rgba(255, 165, 0, 0.4)' }  // 橙色
];

// 不可视区域颜色选项
const invisibleColors = [
  { value: 'rgba(255, 0, 0, 0.4)' }, // 红色
  { value: 'rgba(128, 0, 128, 0.4)' }, // 紫色
  { value: 'rgba(128, 128, 128, 0.4)' }, // 灰色
  { value: 'rgba(165, 42, 42, 0.4)' }, // 棕色
  { value: 'rgba(0, 0, 0, 0.4)' }  // 黑色
];

// 分析相关变量
let handler = null;
let viewPoint = null; // 视点位置
let viewDirection = null; // 视线方向点
let visibleEntity = null; // 可视区域实体
let invisibleEntity = null; // 不可视区域实体
let boundaryEntities = []; // 视域边界线实体
let pointEntities = []; // 点实体
let pickedPositions = []; // 拾取的点位置
let viewshedLabel = null; // 视域分析提示标签

// 格式化函数
const formatArea = (area) => {
  if (area > 1000000) {
    return `${(area / 1000000).toFixed(2)} 平方公里`;
  } else {
    return `${Math.round(area)} 平方米`;
  }
};

const formatPercent = (ratio) => {
  return `${(ratio * 100).toFixed(1)}%`;
};

const formatDistance = (distance) => {
  if (distance > 1000) {
    return `${(distance / 1000).toFixed(2)} 公里`;
  } else {
    return `${Math.round(distance)} 米`;
  }
};

// 开始分析
const startAnalysis = () => {
  clearAnalysis();
  analysisActive.value = true;
  statusMessage.value = '请在地图上点击选择视点位置';
  
  // 创建鼠标事件处理器
  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  setupMouseEventHandlers();
};

// 设置鼠标事件处理器
const setupMouseEventHandlers = () => {
  // 根据当前选择的分析模式设置不同的交互方式
  if (analysisMode.value === 'click') {
    setupClickModeHandlers();
  } else if (analysisMode.value === 'drag') {
    setupDragModeHandlers();
  }
};

// 设置点击模式的鼠标事件处理器
const setupClickModeHandlers = () => {
  // 鼠标左键点击事件
  handler.setInputAction((event) => {
    const cartesian = props.viewer.scene.pickPosition(event.position);
    if (!Cesium.defined(cartesian)) return;
    
    if (!viewPoint) {
      // 第一次点击选择视点
      viewPoint = cartesian;
      pickedPositions.push(cartesian);
      createViewPoint(cartesian);
      statusMessage.value = '请选择视线方向';
    } else if (!viewDirection) {
      // 第二次点击选择视线方向
      viewDirection = cartesian;
      pickedPositions.push(cartesian);
      statusMessage.value = '开始计算可视域...';
      // 执行可视域分析
      performViewshedAnalysis();
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  
  // 鼠标移动事件
  handler.setInputAction((event) => {
    const cartesian = props.viewer.scene.pickPosition(event.endPosition);
    if (!Cesium.defined(cartesian)) return;
    
    if (!viewPoint) {
      // 显示提示标签
      updateOrCreateViewshedLabel(cartesian, '点击选择视点位置');
    } else if (!viewDirection) {
      // 更新提示标签
      updateOrCreateViewshedLabel(cartesian, '点击选择视线方向');
      
      // 动态显示视域扇形
      updateDynamicViewshedSector(cartesian);
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
};

// 设置拖拽模式的鼠标事件处理器
const setupDragModeHandlers = () => {
  let isDragging = false;
  
  // 鼠标左键点击事件（按下）
  handler.setInputAction((event) => {
    const cartesian = props.viewer.scene.pickPosition(event.position);
    if (!Cesium.defined(cartesian)) return;
    
    // 设置观察点位置
    viewPoint = cartesian;
    pickedPositions.push(cartesian);
    createViewPoint(cartesian);
    
    // 标记开始拖拽
    isDragging = true;
    statusMessage.value = '拖动鼠标设置视线方向，松开鼠标确认';
  }, Cesium.ScreenSpaceEventType.LEFT_DOWN);
  
  // 鼠标移动事件
  handler.setInputAction((event) => {
    const cartesian = props.viewer.scene.pickPosition(event.endPosition);
    if (!Cesium.defined(cartesian)) return;
    
    if (!viewPoint && !isDragging) {
      // 尚未开始拖拽，显示提示标签
      updateOrCreateViewshedLabel(cartesian, '点击并拖动设置观察点和视线方向');
    } else if (viewPoint && isDragging) {
      // 拖拽过程中，动态更新视线方向
      updateOrCreateViewshedLabel(cartesian, '松开鼠标确认视线方向');
      updateDynamicViewshedSector(cartesian);
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
  
  // 鼠标左键释放事件
  handler.setInputAction((event) => {
    if (!isDragging) return;
    
    const cartesian = props.viewer.scene.pickPosition(event.position);
    if (!Cesium.defined(cartesian)) return;
    
    // 设置视线方向
    viewDirection = cartesian;
    pickedPositions.push(cartesian);
    isDragging = false;
    
    statusMessage.value = '开始计算可视域...';
    // 执行可视域分析
    performViewshedAnalysis();
  }, Cesium.ScreenSpaceEventType.LEFT_UP);
};

// 创建或更新视域分析标签
const updateOrCreateViewshedLabel = (position, text) => {
  if (!viewshedLabel) {
    viewshedLabel = props.viewer.entities.add({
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
    viewshedLabel.position = position;
    viewshedLabel.label.text = text;
  }
};

// 创建视点标记
const createViewPoint = (position) => {
  const viewPointEntity = props.viewer.entities.add({
    position: position,
    point: {
      pixelSize: 10,
      color: Cesium.Color.YELLOW,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
    }
  });
  pointEntities.push(viewPointEntity);
};

// 动态更新视域扇形
const updateDynamicViewshedSector = (position) => {
  // 清除之前的边界线
  clearBoundaryEntities();
  
  // 左边界线
  const leftBoundary = createBoundaryLine(
    viewPoint,
    rotatePoint(Cesium.Math.toRadians(-viewAngle.value / 2), viewPoint, position)
  );
  boundaryEntities.push(leftBoundary);
  
  // 右边界线
  const rightBoundary = createBoundaryLine(
    viewPoint,
    rotatePoint(Cesium.Math.toRadians(viewAngle.value / 2), viewPoint, position)
  );
  boundaryEntities.push(rightBoundary);
  
  // 视线方向线
  const directionLine = props.viewer.entities.add({
    polyline: {
      positions: [viewPoint, position],
      width: 2,
      material: new Cesium.PolylineDashMaterialProperty({
        color: Cesium.Color.YELLOW
      })
    }
  });
  boundaryEntities.push(directionLine);
};

// 创建边界线
const createBoundaryLine = (start, end) => {
  return props.viewer.entities.add({
    polyline: {
      positions: [start, end],
      width: 2,
      material: new Cesium.PolylineDashMaterialProperty({
        color: Cesium.Color.YELLOW
      })
    }
  });
};

// 执行可视域分析
const performViewshedAnalysis = async () => {
  analyzing.value = true;
  let advancedResult = null;
  try {
    // 优先尝试高级3D面积计算
    if (!areaCalculationShader) {
      areaCalculationShader = new ViewshedAreaCalculationShader(props.viewer);
    }
    statusMessage.value = '正在使用高级3D着色器计算可视域面积...';
    // 5步流程：初始化、设置参数、编译、执行、获取结果
    await areaCalculationShader.initialize({
      viewPoint,
      viewDirection,
      viewAngle: viewAngle.value,
      viewDistance: viewDistance.value,
      visibleAreaColor: visibleAreaColor.value,
      invisibleAreaColor: invisibleAreaColor.value,
      resolution: resolution.value
    });
    await areaCalculationShader.compile();
    advancedResult = await areaCalculationShader.calculate();
    if (advancedResult && advancedResult.success) {
      // 可视化高级结果
      visualizeAdvancedResult(advancedResult);
      statusMessage.value = '高级3D可视域面积计算完成';
      analysisResults.value = {
        visibleArea: advancedResult.visibleArea,
        visibleRatio: advancedResult.visibleRatio,
        maxVisibleDistance: advancedResult.maxVisibleDistance
      };
      return;
    } else {
      throw new Error('高级3D面积计算失败，自动回退到传统算法');
    }
  } catch (err) {
    console.warn('高级3D面积计算失败，回退到传统算法:', err);
    // 回退到原有射线法
    try {
      statusMessage.value = '正在回退到传统射线法计算...';
      // 计算视点高度
      const viewPointCartographic = Cesium.Cartographic.fromCartesian(viewPoint);
      const viewHeight = viewPointCartographic.height;
      
      // 计算视线方向
      const direction = Cesium.Cartesian3.normalize(
        Cesium.Cartesian3.subtract(viewDirection, viewPoint, new Cesium.Cartesian3()),
        new Cesium.Cartesian3()
      );
      
      // 计算视域点集
      const viewshedPoints = [];
      const visiblePoints = [];
      const invisiblePoints = []; // 存储不可见点
    
      // 计算可视边界点
      for (let angle = -viewAngle.value / 2; angle <= viewAngle.value / 2; angle += resolution.value) {
        const radian = Cesium.Math.toRadians(angle);
        const rotatedPoint = rotatePoint(radian, viewPoint, viewDirection);
        
        // 计算方向向量
        const rayDirection = Cesium.Cartesian3.normalize(
          Cesium.Cartesian3.subtract(rotatedPoint, viewPoint, new Cesium.Cartesian3()),
          new Cesium.Cartesian3()
        );
        
        // 创建射线
        const ray = new Cesium.Ray(viewPoint, rayDirection);
        
        // 计算射线与地形的交点
        const result = props.viewer.scene.pickFromRay(ray, []);
        
        if (Cesium.defined(result)) {
          // 计算距离
          const distance = Cesium.Cartesian3.distance(viewPoint, result.position);
          
          // 判断是否在可视距离内
          if (distance <= viewDistance.value) {
            viewshedPoints.push({
              position: result.position,
              visible: true,
              distance: distance
            });
            visiblePoints.push(result.position);
            
            // 添加射线与地形的交点到最大可视距离的点作为不可见区域
            const scaledDirection = Cesium.Cartesian3.multiplyByScalar(
              rayDirection,
              viewDistance.value,
              new Cesium.Cartesian3()
            );
            const maxDistancePoint = Cesium.Cartesian3.add(
              viewPoint,
              scaledDirection,
              new Cesium.Cartesian3()
            );
            
            // 如果地形交点距离小于最大可视距离，则交点和最大距离点之间的区域是不可见的
            if (distance < viewDistance.value) {
              invisiblePoints.push(result.position);
              invisiblePoints.push(maxDistancePoint);
            }
          } else {
            // 如果距离超过最大可视距离，将最大可视距离点添加到可见点
            const scaledDirection = Cesium.Cartesian3.multiplyByScalar(
              rayDirection,
              viewDistance.value,
              new Cesium.Cartesian3()
            );
            const maxVisiblePoint = Cesium.Cartesian3.add(
              viewPoint,
              scaledDirection,
              new Cesium.Cartesian3()
            );
            
            viewshedPoints.push({
              position: maxVisiblePoint,
              visible: true,
              distance: viewDistance.value
            });
            visiblePoints.push(maxVisiblePoint);
          }
        } else {
          // 如果没有交点，使用最大可视距离
          const scaledDirection = Cesium.Cartesian3.multiplyByScalar(
            rayDirection,
            viewDistance.value,
            new Cesium.Cartesian3()
          );
          const maxVisiblePoint = Cesium.Cartesian3.add(
            viewPoint,
            scaledDirection,
            new Cesium.Cartesian3()
          );
          
          viewshedPoints.push({
            position: maxVisiblePoint,
            visible: true,
            distance: viewDistance.value
          });
          visiblePoints.push(maxVisiblePoint);
        }
      }
      
      // 创建不可视区域的点集
      // 创建一个完整的扇形作为背景区域
      const fullSectorPoints = [];
      for (let angle = -viewAngle.value / 2; angle <= viewAngle.value / 2; angle += resolution.value) {
        const radian = Cesium.Math.toRadians(angle);
        const rayDirection = Cesium.Cartesian3.normalize(
          Cesium.Cartesian3.subtract(
            rotatePoint(radian, viewPoint, viewDirection),
            viewPoint,
            new Cesium.Cartesian3()
          ),
          new Cesium.Cartesian3()
        );
        
        const scaledDirection = Cesium.Cartesian3.multiplyByScalar(
          rayDirection,
          viewDistance.value,
          new Cesium.Cartesian3()
        );
        
        const maxDistancePoint = Cesium.Cartesian3.add(
          viewPoint,
          scaledDirection,
          new Cesium.Cartesian3()
        );
        
        fullSectorPoints.push(maxDistancePoint);
      }
      
      // 添加视点以完成多边形
      fullSectorPoints.push(viewPoint);
      
      // 创建不可视区域实体 - 首先使用整个扇形作为背景
      invisibleEntity = props.viewer.entities.add({
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(fullSectorPoints),
          material: Cesium.Color.fromCssColorString(invisibleAreaColor.value),
          perPositionHeight: true
        }
      });
      
      // 使用turf.js创建可视区域多边形
      if (visiblePoints.length > 2) {
        // 将点添加到多边形数组
        const polygonPositions = [...visiblePoints];
        // 闭合多边形
        polygonPositions.push(viewPoint);
        polygonPositions.push(visiblePoints[0]);
        
        // 创建可视区域实体 - 这会覆盖不可见区域的部分
        visibleEntity = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(polygonPositions),
            material: Cesium.Color.fromCssColorString(visibleAreaColor.value),
            perPositionHeight: true
          }
        });
        
        // 创建边界线实体
        if (showBoundaries.value) {
          const boundaryLine = props.viewer.entities.add({
            polyline: {
              positions: polygonPositions,
              width: 2,
              material: Cesium.Color.YELLOW,
              clampToGround: !enableTerrainClipping.value
            }
          });
          boundaryEntities.push(boundaryLine);
        }
        
        // 使用turf.js计算可视区域面积
        try {
          const turfPoints = visiblePoints.map(position => {
            const cartographic = Cesium.Cartographic.fromCartesian(position);
            return [
              Cesium.Math.toDegrees(cartographic.longitude),
              Cesium.Math.toDegrees(cartographic.latitude)
            ];
          });
          
          // 确保多边形闭合
          turfPoints.push(turfPoints[0]);
          
          const polygon = turf.polygon([turfPoints]);
          const area = turf.area(polygon);
          
          // 计算最大可视区域面积
          const maxArea = Math.PI * Math.pow(viewDistance.value, 2) * (viewAngle.value / 360);
          
          // 设置分析结果
          analysisResults.value = {
            visibleArea: area,
            visibleRatio: area / maxArea,
            maxVisibleDistance: viewDistance.value
          };
        } catch (error) {
          console.error('计算面积失败:', error);
        }
      }
      
      // 清除临时标签
      props.viewer.entities.remove(viewshedLabel);
      viewshedLabel = null;
      
      // 更新状态
      statusMessage.value = '可视域分析完成';
    } catch (fallbackError) {
      statusMessage.value = '分析出错: ' + fallbackError.message;
      console.error('可视域分析失败:', fallbackError);
    }
  } finally {
    analyzing.value = false;
    
    // 清除鼠标事件处理器
    if (handler) {
      handler.destroy();
      handler = null;
    }
  }
};

// 可视化高级结果
function visualizeAdvancedResult(result) {
  // 这里可根据result.steps等详细信息进行分步可视化
  // 例如：显示每一步的状态、渲染中间帧缓冲、着色器调试等
  // 这里只做简单占位
  // ...可扩展详细可视化...
}

// 清除可视域分析
const clearAnalysis = () => {
  // 清除所有实体
  if (visibleEntity) {
    props.viewer.entities.remove(visibleEntity);
    visibleEntity = null;
  }
  
  if (invisibleEntity) {
    props.viewer.entities.remove(invisibleEntity);
    invisibleEntity = null;
  }
  
  // 清除边界线
  clearBoundaryEntities();
  
  // 清除点实体
  pointEntities.forEach(entity => {
    props.viewer.entities.remove(entity);
  });
  pointEntities = [];
  
  // 清除标签
  if (viewshedLabel) {
    props.viewer.entities.remove(viewshedLabel);
    viewshedLabel = null;
  }
  
  // 重置状态
  viewPoint = null;
  viewDirection = null;
  pickedPositions = [];
  analysisActive.value = false;
  statusMessage.value = '';
  analysisResults.value = null;
};

// 清除边界线实体
const clearBoundaryEntities = () => {
  boundaryEntities.forEach(entity => {
    props.viewer.entities.remove(entity);
  });
  boundaryEntities = [];
};

// 点旋转计算
const rotatePoint = (radian, startPoint, endPoint) => {
  // 首先将起点和终点转换为地理坐标
  const startCartographic = Cesium.Cartographic.fromCartesian(startPoint);
  const endCartographic = Cesium.Cartographic.fromCartesian(endPoint);
  
  // 使用墨卡托投影
  const projection = new Cesium.WebMercatorProjection();
  const startMercator = projection.project(startCartographic);
  const endMercator = projection.project(endCartographic);
  
  // 计算旋转后的点的墨卡托坐标
  const rotatedMercator = new Cesium.Cartesian3(
    (endMercator.x - startMercator.x) * Math.cos(radian) - 
    (endMercator.y - startMercator.y) * Math.sin(radian) + 
    startMercator.x,
    
    (endMercator.x - startMercator.x) * Math.sin(radian) + 
    (endMercator.y - startMercator.y) * Math.cos(radian) + 
    startMercator.y,
    
    startMercator.z
  );
  
  // 将墨卡托坐标转回地理坐标
  const rotatedCartographic = projection.unproject(rotatedMercator);
  
  // 将地理坐标转回笛卡尔坐标
  return Cesium.Cartesian3.fromRadians(
    rotatedCartographic.longitude,
    rotatedCartographic.latitude,
    rotatedCartographic.height
  );
};

// 在组件卸载时清理资源
onBeforeUnmount(() => {
  clearAnalysis();
  
  if (handler) {
    handler.destroy();
    handler = null;
  }
  if (areaCalculationShader) {
    areaCalculationShader.destroy && areaCalculationShader.destroy();
    areaCalculationShader = null;
  }
});
</script>

<style scoped>
.viewshed-analysis {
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

.control-section, .visualization-section {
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

.input-group {
  display: flex;
  align-items: center;
}

.input-group input {
  flex: 1;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  padding: 6px 8px;
  color: white;
  font-size: 13px;
  outline: none;
}

.input-group input:focus {
  border-color: rgba(124, 255, 203, 0.5);
}

.input-unit {
  margin-left: 8px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  min-width: 30px;
  text-align: left;
}

.checkbox-label {
  display: flex;
  align-items: center;
  cursor: pointer;
}

.checkbox-label input {
  margin-right: 8px;
}

.hint-text {
  font-size: 11px;
  color: rgba(255, 193, 7, 0.8);
  margin-top: 4px;
  font-style: italic;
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

.results {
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

@media (max-width: 500px) {
  .viewshed-analysis {
    width: 90vw;
    left: 5vw;
    right: 5vw;
  }
}

.mode-selector {
  display: flex;
  gap: 10px;
  margin-top: 5px;
  margin-bottom: 5px;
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
  border: 1px solid transparent;
}

.mode-option:hover {
  background-color: rgba(255, 255, 255, 0.15);
}

.mode-option.active {
  background-color: rgba(124, 255, 203, 0.2);
  border-color: rgba(124, 255, 203, 0.5);
}

.mode-icon {
  font-size: 18px;
  margin-bottom: 5px;
  font-style: normal;
}
</style>

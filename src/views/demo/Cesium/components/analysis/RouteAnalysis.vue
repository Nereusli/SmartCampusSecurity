<template>
  <div id="route-analysis" class="route-analysis" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">🛣️</i> 路径规划分析
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>
    
    <div class="panel-content">
      <!-- 地址输入 -->
      <div class="input-section">
        <div class="input-group origin">
          <div class="input-icon">A</div>
          <div class="input-wrapper">
            <input 
              v-model="origin" 
              placeholder="输入起点或点击地图选取" 
              @focus="activeInput = 'origin'"
              @input="searchSuggestions('origin')" />
              
            <!-- 起点搜索建议 -->
            <div v-if="showOriginSuggestions && originSuggestions.length > 0" class="suggestions">
              <div 
                v-for="(item, index) in originSuggestions" 
                :key="index"
                class="suggestion-item"
                @click="selectSuggestion(item, 'origin')">
                <div class="suggestion-name">{{ item.name }}</div>
                <div class="suggestion-address">{{ item.address }}</div>
              </div>
            </div>
          </div>
        </div>
        
        <div class="input-group destination">
          <div class="input-icon">B</div>
          <div class="input-wrapper">
            <input 
              v-model="destination" 
              placeholder="输入终点或点击地图选取" 
              @focus="activeInput = 'destination'"
              @input="searchSuggestions('destination')" />
              
            <!-- 终点搜索建议 -->
            <div v-if="showDestinationSuggestions && destinationSuggestions.length > 0" class="suggestions">
              <div 
                v-for="(item, index) in destinationSuggestions" 
                :key="index"
                class="suggestion-item"
                @click="selectSuggestion(item, 'destination')">
                <div class="suggestion-name">{{ item.name }}</div>
                <div class="suggestion-address">{{ item.address }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- 交通方式选择 -->
      <div class="transport-modes">
        <div 
          v-for="mode in transportModes" 
          :key="mode.value"
          :class="['mode-item', { active: selectedMode === mode.value, disabled: mode.disabled }]"
          @click="!mode.disabled && selectTransportMode(mode.value)">
          <i class="mode-icon">{{ mode.icon }}</i>
          <span class="mode-name">{{ mode.name }}</span>
          <span v-if="mode.disabled" class="mode-disabled-badge">暂不可用</span>
        </div>
      </div>
      
      <!-- 控制按钮 -->
      <div class="actions">
        <button class="search-btn" @click="searchRoute" :disabled="!canSearch">
          <div v-if="isLoading" class="loading-btn-content">
            <LoadingSpinner size="20" color="#ffffff" :text="null" />
            <span>查询中...</span>
          </div>
          <span v-else>查询路线</span>
        </button>
        <button class="clear-btn" @click="clearRoute" :disabled="!routeResult">清除</button>
      </div>
      
      <!-- 路径结果显示 -->
      <div v-if="routeResult" class="route-result">
        <div class="result-summary">
          <div class="summary-item">
            <div class="summary-label">总距离</div>
            <div class="summary-value">{{ formatDistance(routeResult.distance) }}</div>
          </div>
          <div class="summary-item">
            <div class="summary-label">估计用时</div>
            <div class="summary-value">{{ formatDuration(routeResult.duration) }}</div>
          </div>
          
          <!-- 添加交通状况信息 -->
          <div class="summary-item" v-if="routeResult.trafficInfo && routeResult.trafficInfo.status !== 'unknown'">
            <div class="summary-label">交通状况</div>
            <div 
              class="summary-value traffic-status" 
              :class="getTrafficStatusClass(routeResult.trafficInfo.status)">
              {{ routeResult.trafficInfo.status }}
            </div>
          </div>
        </div>
        
        <!-- 拥堵比例条 -->
        <div 
          class="traffic-bar" 
          v-if="routeResult.trafficInfo && routeResult.trafficInfo.congestionRatio > 0">
          <div class="traffic-bar-label">拥堵路段比例: {{ (routeResult.trafficInfo.congestionRatio * 100).toFixed(1) }}%</div>
          <div class="traffic-bar-container">
            <div 
              class="traffic-bar-fill"
              :style="{ width: (routeResult.trafficInfo.congestionRatio * 100) + '%' }"
              :class="getTrafficBarClass(routeResult.trafficInfo.congestionRatio)">
            </div>
          </div>
        </div>
        
        <!-- 增加路线样式选择 -->
        <div class="route-style-selector">
          <div class="style-selector-header">
            <span>路线样式:</span>
          </div>
          <div class="style-options">
            <div 
              v-for="(style, index) in routeStyles" 
              :key="index"
              :class="['style-option', { active: selectedStyleIndex === index }]"
              @click="changeRouteStyle(index)">
              {{ style.name }}
            </div>
          </div>
        </div>
        
        <!-- 路段详情 -->
        <div class="route-details">
          <div class="route-details-header">
            <span>路线详情</span>
            <button class="toggle-btn" @click="showDetails = !showDetails">
              {{ showDetails ? '收起' : '展开' }}
            </button>
          </div>
          
          <div v-if="showDetails" class="route-steps">
            <template v-if="selectedMode === 'transit' && routeResult.segments">
              <!-- 公交换乘详情 -->
              <div v-for="(segment, index) in routeResult.segments" :key="index" class="route-segment">
                <div :class="['segment-icon', segment.type]">
                  {{ segment.type === 'walking' ? '🚶' : '🚌' }}
                </div>
                <div class="segment-content">
                  <div class="segment-title">
                    {{ segment.type === 'walking' ? '步行' : segment.name }}
                  </div>
                  <div class="segment-detail" v-if="segment.type === 'bus'">
                    {{ segment.departure }} → {{ segment.arrival }}
                  </div>
                  <div class="segment-info">
                    {{ formatDistance(segment.distance) }} · {{ formatDuration(segment.duration) }}
                  </div>
                </div>
              </div>
            </template>
            
            <template v-else-if="routeResult.steps">
              <!-- 驾车/步行/骑行详情 -->
              <div v-for="(step, index) in routeResult.steps" :key="index" class="route-step">
                <div class="step-index">{{ index + 1 }}</div>
                <div class="step-content">
                  <div class="step-instruction">
                    <span v-html="step.instruction"></span>
                    <span 
                      v-if="step.roadName && step.roadName !== '未命名道路'" 
                      class="road-name">
                      ({{ step.roadName }})
                    </span>
                  </div>
                  <div class="step-info">
                    <span>{{ formatDistance(step.distance) }} · {{ formatDuration(step.duration) }}</span>
                    <span 
                      v-if="step.trafficStatus && step.trafficStatus !== '未知'"
                      :class="['traffic-badge', getTrafficStatusClass(step.trafficStatus)]">
                      {{ step.trafficStatus }}
                    </span>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
      
      <!-- 错误消息 -->
      <div v-if="errorMessage" class="error-message">
        {{ errorMessage }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import * as Cesium from 'cesium';
import amapService from '../../utils/amap-service';
import LoadingSpinner from '@/views/demo/Cesium/components/common/LoadingSpinner.vue';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// 地址输入
const origin = ref('');
const destination = ref('');
const activeInput = ref(null);

// 搜索建议
const originSuggestions = ref([]);
const destinationSuggestions = ref([]);
const showOriginSuggestions = ref(false);
const showDestinationSuggestions = ref(false);

// 交通方式
const selectedMode = ref('driving');
const transportModes = [
  { name: '驾车', value: 'driving', icon: '🚗', disabled: false },
  { name: '步行', value: 'walking', icon: '🚶', disabled: false },
  { name: '骑行', value: 'bicycling', icon: '🚲', disabled: true },
  { name: '公交', value: 'transit', icon: '🚌', disabled: true }
];

// 选择交通方式
const selectTransportMode = (mode) => {
  // 检查模式是否可用
  const modeObj = transportModes.find(m => m.value === mode);
  if (modeObj && modeObj.disabled) {
    errorMessage.value = `${modeObj.name}规划服务暂不可用，请尝试其他出行方式`;
    return;
  }
  
  selectedMode.value = mode;
  
  // 清除之前的路线
  if (routeResult.value) {
    clearRoute();
  }
};

// 路径查询
const isLoading = ref(false);
const routeResult = ref(null);
const errorMessage = ref('');
const showDetails = ref(false);

// 路线样式相关
const selectedStyleIndex = ref(0);
const routeStyles = [
  { name: '流动箭头', type: 'flowingArrow' },
  { name: '霓虹发光', type: 'neonGlow' },
  { name: '脉冲路径', type: 'pulseLine' },
  { name: '虚线轨迹', type: 'dashTrail' },
  { name: '经典样式', type: 'classic' }
];

// 坐标
const originCoords = ref(null);
const destinationCoords = ref(null);

// Cesium相关
const routeEntity = ref(null);
const markerEntities = ref([]);
const clickHandler = ref(null);

// 计算属性：是否可以搜索
const canSearch = computed(() => {
  return (origin.value && destination.value) || 
         (originCoords.value && destinationCoords.value);
});

// 设置地图点击选点事件
const setupMapClickHandler = () => {
  if (!props.viewer) return;
  
  // 清理之前的处理器
  if (clickHandler.value) {
    clickHandler.value.destroy();
  }
  
  // 创建新的点击事件处理器
  clickHandler.value = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  
  // 监听点击事件
  clickHandler.value.setInputAction((event) => {
    // 获取点击位置的经纬度
    const cartesian = props.viewer.scene.pickPosition(event.position);
    if (!cartesian) return;
    
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
    const longitude = Cesium.Math.toDegrees(cartographic.longitude);
    const latitude = Cesium.Math.toDegrees(cartographic.latitude);
    
    // 根据当前激活的输入框设置起点或终点
    if (activeInput.value === 'origin') {
      originCoords.value = { longitude, latitude };
      origin.value = `${longitude.toFixed(6)}, ${latitude.toFixed(6)}`;
      showOriginSuggestions.value = false;
      
      // 添加标记
      addMarker(cartesian, 'A', Cesium.Color.GREEN);
    } else if (activeInput.value === 'destination') {
      destinationCoords.value = { longitude, latitude };
      destination.value = `${longitude.toFixed(6)}, ${latitude.toFixed(6)}`;
      showDestinationSuggestions.value = false;
      
      // 添加标记
      addMarker(cartesian, 'B', Cesium.Color.RED);
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};

// 添加标记点
const addMarker = (position, label, color) => {
  // 先清除对应的标记点
  if (label === 'A') {
    removeMarkers('A');
  } else if (label === 'B') {
    removeMarkers('B');
  }
  
  // 创建新的标记点实体
  const entity = props.viewer.entities.add({
    position: position,
    billboard: {
      image: createMarkerImage(label, color),
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      scale: 0.8
    },
    label: {
      text: label === 'A' ? '起点' : '终点',
      font: '14px sans-serif',
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      outlineWidth: 2,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
      pixelOffset: new Cesium.Cartesian2(0, -40),
      showBackground: true,
      backgroundColor: new Cesium.Color(0.165, 0.165, 0.165, 0.7),
      backgroundPadding: new Cesium.Cartesian2(7, 5),
      disableDepthTestDistance: Number.POSITIVE_INFINITY
    },
    tag: label // 用于标识是起点还是终点
  });
  
  // 添加到标记点集合
  markerEntities.value.push(entity);
};

// 创建标记点图标
const createMarkerImage = (label, color) => {
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 40;
  
  const context = canvas.getContext('2d');
  
  // 绘制圆形背景
  context.beginPath();
  context.arc(20, 20, 15, 0, 2 * Math.PI);
  context.fillStyle = color.toCssColorString();
  context.fill();
  
  // 绘制白色边框
  context.lineWidth = 2;
  context.strokeStyle = 'white';
  context.stroke();
  
  // 绘制文字
  context.font = 'bold 16px Arial';
  context.fillStyle = 'white';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, 20, 20);
  
  return canvas;
};

// 移除标记点
const removeMarkers = (tag = null) => {
  for (let i = markerEntities.value.length - 1; i >= 0; i--) {
    const entity = markerEntities.value[i];
    if (!tag || entity.tag === tag) {
      props.viewer.entities.remove(entity);
      markerEntities.value.splice(i, 1);
    }
  }
};

// 清除所有标记和路线
const clearAll = () => {
  // 清除标记点
  removeMarkers();
  
  // 清理交通资源和路线
  cleanupTrafficResources();
  
  // 额外清理可能的遗留实体
  const entities = props.viewer.entities.values;
  for (let i = entities.length - 1; i >= 0; i--) {
    const entity = entities[i];
    // 如果实体不属于起终点标记，且有线段或标签属性，则移除
    if (entity && 
        (!entity.tag || (entity.tag !== 'A' && entity.tag !== 'B')) && 
        (entity.polyline || entity.label)) {
      props.viewer.entities.remove(entity);
    }
  }
  
  // 强制刷新渲染
  props.viewer.scene.requestRender();
};

// 搜索地址建议
const searchSuggestions = async (type) => {
  const searchText = type === 'origin' ? origin.value : destination.value;
  if (!searchText || searchText.length < 2) {
    if (type === 'origin') {
      originSuggestions.value = [];
      showOriginSuggestions.value = false;
    } else {
      destinationSuggestions.value = [];
      showDestinationSuggestions.value = false;
    }
    return;
  }
  
  try {
    const result = await amapService.searchPOI(searchText);
    if (result.success) {
      if (type === 'origin') {
        originSuggestions.value = result.pois;
        showOriginSuggestions.value = true;
      } else {
        destinationSuggestions.value = result.pois;
        showDestinationSuggestions.value = true;
      }
    }
  } catch (error) {
    console.error('搜索建议失败:', error);
  }
};

// 选择建议地址
const selectSuggestion = async (suggestion, type) => {
  try {
    // 获取坐标
    const locationStr = suggestion.location;
    const [lng, lat] = locationStr.split(',').map(parseFloat);
    
    if (isNaN(lng) || isNaN(lat)) {
      throw new Error('坐标格式有误');
    }
    
    // 设置值
    if (type === 'origin') {
      origin.value = suggestion.name;
      originCoords.value = { longitude: lng, latitude: lat };
      showOriginSuggestions.value = false;
      
      // 添加标记并移动视图
      const position = Cesium.Cartesian3.fromDegrees(lng, lat);
      addMarker(position, 'A', Cesium.Color.GREEN);
      props.viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(lng, lat, 2000),
        duration: 1.5
      });
      
    } else {
      destination.value = suggestion.name;
      destinationCoords.value = { longitude: lng, latitude: lat };
      showDestinationSuggestions.value = false;
      
      // 添加标记并移动视图
      const position = Cesium.Cartesian3.fromDegrees(lng, lat);
      addMarker(position, 'B', Cesium.Color.RED);
      props.viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(lng, lat, 2000),
        duration: 1.5
      });
    }
  } catch (error) {
    console.error('选择建议地址时出错:', error);
    errorMessage.value = '选择地址失败: ' + error.message;
  }
};

// 搜索路径
const searchRoute = async () => {
  try {
    errorMessage.value = '';
    
    // 先清理之前的路径和样式
    cleanupTrafficResources();
    
    // 检查当前选择的交通方式是否可用
    const currentMode = transportModes.find(m => m.value === selectedMode.value);
    if (currentMode && currentMode.disabled) {
      throw new Error(`${currentMode.name}规划服务暂不可用，请尝试其他出行方式`);
    }
    
    if (!originCoords.value || !destinationCoords.value) {
      // 如果没有坐标，尝试地理编码
      if (!originCoords.value && origin.value) {
        const result = await amapService.geocode(origin.value);
        if (result.success) {
          originCoords.value = {
            longitude: result.longitude,
            latitude: result.latitude
          };
          
          // 添加标记
          const position = Cesium.Cartesian3.fromDegrees(result.longitude, result.latitude);
          addMarker(position, 'A', Cesium.Color.GREEN);
        } else {
          throw new Error('起点地址解析失败: ' + result.message);
        }
      }
      
      if (!destinationCoords.value && destination.value) {
        const result = await amapService.geocode(destination.value);
        if (result.success) {
          destinationCoords.value = {
            longitude: result.longitude,
            latitude: result.latitude
          };
          
          // 添加标记
          const position = Cesium.Cartesian3.fromDegrees(result.longitude, result.latitude);
          addMarker(position, 'B', Cesium.Color.RED);
        } else {
          throw new Error('终点地址解析失败: ' + result.message);
        }
      }
    }
    
    if (!originCoords.value || !destinationCoords.value) {
      throw new Error('起点或终点坐标无效');
    }
    
    // 开始查询路径
    isLoading.value = true;
    
    // 构建坐标字符串
    const originStr = `${originCoords.value.longitude},${originCoords.value.latitude}`;
    const destinationStr = `${destinationCoords.value.longitude},${destinationCoords.value.latitude}`;
    
    // 调用高德API查询路径
    const result = await amapService.route(originStr, destinationStr, selectedMode.value);
    
    if (result.success) {
      // 保存结果
      routeResult.value = result.data;
      
      // 绘制新路径
      drawRoutePath(result.data.paths);
      
      // 自动调整相机视角以显示整个路线
      flyToRouteBounds(result.data.paths);
      
    } else {
      let errorMsg = '路径规划失败';
      
      // 更详细的错误信息处理
      if (result.message === 'SERVICE_NOT_AVAILABLE') {
        errorMsg = `${selectedMode.value === 'driving' ? '驾车' : 
                     selectedMode.value === 'walking' ? '步行' : 
                     selectedMode.value === 'bicycling' ? '骑行' : '公交'}规划服务暂不可用，请尝试其他出行方式`;
      } else {
        errorMsg = `路径规划失败: ${result.message}`;
      }
      
      throw new Error(errorMsg);
    }
  } catch (error) {
    console.error('路径查询失败:', error);
    errorMessage.value = error.message || '路径查询失败';
  } finally {
    isLoading.value = false;
  }
};

// 绘制路径
const drawRoutePath = (paths) => {
  if (!paths || paths.length === 0) return;
  
  // 清理之前的资源，确保没有旧路径和样式
  cleanupTrafficResources();
  
  // 用于存储所有新创建的实体
  const newEntities = [];
  
  // 清除之前的路段实体
  const segmentEntities = [];
  
  // 获取路段信息（如果有）
  const segments = routeResult.value.segments || [];
  const useTrafficVisualization = segments.length > 0 && 
                                 selectedMode.value === 'driving' && 
                                 selectedStyleIndex.value === 0; // 仅在使用流动箭头样式时显示交通状况
  
  if (useTrafficVisualization && segments.length > 0) {
    // 按交通状况分段绘制路线
    segments.forEach((segment, index) => {
      if (!segment.points || segment.points.length < 2) return;
      
      // 获取路段坐标
      const positions = segment.points.map(point => {
        return Cesium.Cartesian3.fromDegrees(
          point.longitude,
          point.latitude
        );
      });
      
      // 选择颜色基于交通状况
      let segmentColor;
      switch(segment.trafficStatus) {
        case '畅通':
          segmentColor = Cesium.Color.fromCssColorString('#4CAF50'); // 绿色
          break;
        case '缓行':
          segmentColor = Cesium.Color.fromCssColorString('#FFC107'); // 黄色
          break;
        case '拥堵':
          segmentColor = Cesium.Color.fromCssColorString('#FF9800'); // 橙色
          break;
        case '严重拥堵':
          segmentColor = Cesium.Color.fromCssColorString('#F44336'); // 红色
          break;
        default:
          segmentColor = Cesium.Color.fromCssColorString('#2196F3'); // 蓝色 (未知状态)
      }
      
      // 创建路段实体
      const segmentEntity = props.viewer.entities.add({
        polyline: {
          positions: positions,
          width: 8,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.25,
            color: segmentColor
          }),
          clampToGround: true
        },
        tag: 'route-segment' // 添加标记以便后续清理
      });
      
      // 记录路段实体
      newEntities.push(segmentEntity);
      
      // 添加路段标签
      if (segment.distance > 500) { // 只为较长路段添加标签
        const midPoint = positions[Math.floor(positions.length / 2)];
        const labelEntity = props.viewer.entities.add({
          position: midPoint,
          label: {
            text: segment.trafficStatus !== '未知' ? segment.trafficStatus : segment.roadName,
            font: '12px sans-serif',
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            outlineWidth: 2,
            showBackground: true,
            backgroundColor: segmentColor.withAlpha(0.7),
            horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -8),
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          },
          tag: 'route-label' // 添加标记以便后续清理
        });
        
        newEntities.push(labelEntity);
      }
    });
    
    // 添加到跟踪数组
    markerEntities.value.push(...newEntities);
    
  } else {
    // 使用选择的样式绘制整条路线
    // 准备路径点
    const positions = paths.map(point => {
      return Cesium.Cartesian3.fromDegrees(
        point.longitude,
        point.latitude
      );
    });
    
    // 选择基础颜色
    let baseColor;
    switch (selectedMode.value) {
      case 'driving':
        baseColor = Cesium.Color.fromCssColorString('#1E88E5');
        break;
      case 'walking':
        baseColor = Cesium.Color.fromCssColorString('#43A047');
        break;
      case 'bicycling':
        baseColor = Cesium.Color.fromCssColorString('#FB8C00');
        break;
      case 'transit':
        baseColor = Cesium.Color.fromCssColorString('#8E24AA');
        break;
      default:
        baseColor = Cesium.Color.fromCssColorString('#1E88E5');
    }
    
    // 应用选择的样式
    const style = routeStyles[selectedStyleIndex.value];
    let material;
    
    switch (style.type) {
      case 'flowingArrow':
        material = new Cesium.PolylineArrowMaterialProperty(baseColor);
        break;
        
      case 'neonGlow':
        // 霓虹发光效果 - 使用更强的发光
        material = new Cesium.PolylineGlowMaterialProperty({
          glowPower: 0.5,
          taperPower: 0.5,
          color: baseColor.withAlpha(0.8)
        });
        break;
        
      case 'pulseLine':
        // 脉冲线 - 使用交替白光动画
        material = new Cesium.ColorMaterialProperty(
          new Cesium.CallbackProperty(() => {
            // 使用正弦波产生跳动效果
            const pulse = Math.abs(Math.sin(Date.now() / 600));
            return baseColor.brighten(pulse * 0.6, new Cesium.Color());
          }, false)
        );
        break;
        
      case 'dashTrail':
        // 虚线轨迹 - 动态虚线
        material = new Cesium.PolylineDashMaterialProperty({
          color: baseColor,
          gapColor: Cesium.Color.TRANSPARENT,
          dashLength: 16.0,
          dashPattern: 255 // 虚线模式
        });
        break;
        
      case 'classic':
      default:
        // 经典样式 - 简单纯色线条
        material = baseColor;
    }
    
    // 创建路径实体
    routeEntity.value = props.viewer.entities.add({
      polyline: {
        positions: positions,
        width: 8,
        material: material,
        clampToGround: true
      },
      tag: 'route-path' // 添加标记
    });
    
    // ...existing code...
    
    if (positions.length > 20 && style.type !== 'classic') {
      // ...existing code...
      
      // 添加阴影线
      const shadowLine = props.viewer.entities.add({
        polyline: {
          // ...polyline definition...
        },
        tag: 'route-shadow' // 添加标记
      });
      
      newEntities.push(shadowLine);
    }
    
    // 确保所有新实体都被添加到跟踪数组
    markerEntities.value.push(...newEntities);
  }
  
  // 请求渲染更新
  props.viewer.scene.requestRender();
};

// 获取交通状况样式类
const getTrafficStatusClass = (status) => {
  switch(status) {
    case '畅通': return 'status-smooth';
    case '缓行': return 'status-slow';
    case '拥堵': return 'status-congested';
    case '严重拥堵': return 'status-very-congested';
    default: return '';
  }
};

// 获取交通拥堵比例条样式类
const getTrafficBarClass = (ratio) => {
  if (ratio > 0.5) return 'bar-very-congested';
  if (ratio > 0.3) return 'bar-congested';
  if (ratio > 0.1) return 'bar-slow';
  return 'bar-smooth';
};

// 切换路线样式
const changeRouteStyle = (index) => {
  // 只有在样式真正改变时才执行操作
  if (selectedStyleIndex.value !== index) {
    selectedStyleIndex.value = index;
    
    // 如果路线已存在，则重新绘制
    if (routeResult.value && routeResult.value.paths) {
      // 清除之前可能加载的交通图层资源，避免404错误
      cleanupTrafficResources();
      
      // 使用延迟来确保之前的资源加载请求被取消
      setTimeout(() => {
        drawRoutePath(routeResult.value.paths);
      }, 100); // 增加延迟以确保清理完成
    }
  }
};

// 清理可能的交通图层资源
const cleanupTrafficResources = () => {
  // 清除当前路线实体
  if (routeEntity.value) {
    props.viewer.entities.remove(routeEntity.value);
    routeEntity.value = null;
  }
  
  // 移除之前可能添加的所有路段实体和标签
  const entitiesLength = markerEntities.value.length;
  for (let i = entitiesLength - 1; i >= 0; i--) {
    const entity = markerEntities.value[i];
    if (entity && (entity.polyline || entity.label)) { // 移除线段和标签实体，保留起终点标记
      props.viewer.entities.remove(entity);
      markerEntities.value.splice(i, 1);
    }
  }
  
  // 额外检查场景中所有实体，移除可能遗漏的道路名标签
  const entities = props.viewer.entities.values;
  for (let i = entities.length - 1; i >= 0; i--) {
    const entity = entities[i];
    if (entity.label && 
        entity !== routeEntity.value && 
        !markerEntities.value.includes(entity) &&
        (!entity.tag || (entity.tag !== 'A' && entity.tag !== 'B'))) {
      props.viewer.entities.remove(entity);
    }
  }
  
  // 禁用可能自动加载的交通图层
  const imageryLayers = props.viewer.scene.imageryLayers;
  for (let i = imageryLayers.length - 1; i >= 0; i--) {
    const layer = imageryLayers.get(i);
    if (layer.imageryProvider && 
        layer.imageryProvider._url && 
        typeof layer.imageryProvider._url === 'string' &&
        layer.imageryProvider._url.indexOf('traffic') !== -1) {
      imageryLayers.remove(layer);
    }
  }
  
  // 请求渲染更新，确保视图刷新
  props.viewer.scene.requestRender();
};

// 调整视角以显示整个路线
const flyToRouteBounds = (paths) => {
  if (!paths || paths.length === 0) return;
  
  // 计算边界
  let west = 180;
  let east = -180;
  let south = 90;
  let north = -90;
  
  paths.forEach(point => {
    west = Math.min(west, point.longitude);
    east = Math.max(east, point.longitude);
    south = Math.min(south, point.latitude);
    north = Math.max(north, point.latitude);
  });
  
  // 添加一点边距
  const padding = 0.01;
  west -= padding;
  east += padding;
  south -= padding;
  north += padding;
  
  // 创建矩形范围
  const rectangle = Cesium.Rectangle.fromDegrees(west, south, east, north);
  
  // 飞行到该范围
  props.viewer.camera.flyTo({
    destination: rectangle,
    duration: 1.5
  });
};

// 清除路线
const clearRoute = () => {
  // 清理交通资源
  cleanupTrafficResources();
  
  routeResult.value = null;
  errorMessage.value = '';
  showDetails.value = false;
};

// 格式化距离
const formatDistance = (meters) => {
  if (meters >= 1000) {
    return (meters / 1000).toFixed(1) + ' 公里';
  } else {
    return Math.round(meters) + ' 米';
  }
};

// 格式化时间
const formatDuration = (seconds) => {
  if (seconds < 60) {
    return seconds + ' 秒';
  } else if (seconds < 3600) {
    return Math.floor(seconds / 60) + ' 分钟';
  } else {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours + ' 小时 ' + minutes + ' 分钟';
  }
};

// 点击其他区域关闭建议框
const handleDocumentClick = (event) => {
  const originInputArea = document.querySelector('.input-group.origin');
  const destInputArea = document.querySelector('.input-group.destination');
  
  if (originInputArea && !originInputArea.contains(event.target)) {
    showOriginSuggestions.value = false;
  }
  
  if (destInputArea && !destInputArea.contains(event.target)) {
    showDestinationSuggestions.value = false;
  }
};

// 监听选择的交通方式
watch(selectedMode, () => {
  // 清除之前的路线
  if (routeResult.value) {
    clearRoute();
  }
});

// 挂载
onMounted(() => {
  // 设置点击选点
  setupMapClickHandler();
  
  // 添加点击其他区域关闭建议框事件
  document.addEventListener('click', handleDocumentClick);
});

// 销毁
onBeforeUnmount(() => {
  // 清理所有标记和路线
  clearAll();
  
  // 清理点击处理器
  if (clickHandler.value) {
    clickHandler.value.destroy();
    clickHandler.value = null;
  }
  
  // 移除事件监听
  document.removeEventListener('click', handleDocumentClick);
});
</script>

<style scoped>
.route-analysis {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 400px;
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

/* 输入区域样式 */
.input-section {
  margin-bottom: 15px;
}

.input-group {
  display: flex;
  margin-bottom: 12px;
  align-items: flex-start;
}

.input-icon {
  width: 28px;
  height: 28px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 50%;
  font-weight: bold;
  flex-shrink: 0;
  margin-right: 10px;
  margin-top: 5px;
}

.input-icon {
  background-color: rgba(255, 255, 255, 0.2);
  color: white;
  font-size: 14px;
}

.origin .input-icon {
  background-color: rgba(46, 204, 113, 0.3);
}

.destination .input-icon {
  background-color: rgba(231, 76, 60, 0.3);
}

.input-wrapper {
  flex: 1;
  position: relative;
}

.input-wrapper input {
  width: 100%;
  padding: 10px 12px;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 6px;
  color: white;
  font-size: 14px;
  outline: none;
  transition: all 0.3s;
}

.input-wrapper input:focus {
  background-color: rgba(255, 255, 255, 0.15);
  border-color: rgba(124, 255, 203, 0.5);
}

.input-wrapper input::placeholder {
  color: rgba(255, 255, 255, 0.5);
}

/* 建议列表样式 */
.suggestions {
  position: absolute;
  top: 100%;
  left: 0;
  width: 100%;
  background-color: rgba(40, 44, 52, 0.95);
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  max-height: 200px;
  overflow-y: auto;
  z-index: 1001;
  margin-top: 5px;
}

.suggestion-item {
  padding: 8px 12px;
  cursor: pointer;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  transition: background-color 0.2s;
}

.suggestion-item:last-child {
  border-bottom: none;
}

.suggestion-item:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.suggestion-name {
  font-size: 14px;
  margin-bottom: 2px;
}

.suggestion-address {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
}

/* 交通方式选择 */
.transport-modes {
  display: flex;
  justify-content: space-between;
  margin-bottom: 15px;
}

.mode-item {
  flex: 1;
  text-align: center;
  padding: 10px 5px;
  border-radius: 6px;
  cursor: pointer;
  background-color: rgba(255, 255, 255, 0.05);
  transition: all 0.3s;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 0 4px;
  position: relative;
}

.mode-item.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.mode-disabled-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  background-color: rgba(231, 76, 60, 0.8);
  color: white;
  font-size: 9px;
  padding: 2px 4px;
  border-radius: 4px;
  white-space: nowrap;
}

.mode-item:first-child {
  margin-left: 0;
}

.mode-item:last-child {
  margin-right: 0;
}

.mode-item:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.mode-item.active {
  background-color: rgba(124, 255, 203, 0.2);
  border: 1px solid rgba(124, 255, 203, 0.3);
}

.mode-icon {
  font-size: 18px;
  margin-bottom: 5px;
  font-style: normal;
}

.mode-name {
  font-size: 12px;
}

/* 操作按钮 */
.actions {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.search-btn {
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

.search-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #5CBF60, #3E8D42);
  transform: translateY(-1px);
}

.search-btn:disabled {
  background: linear-gradient(135deg, #999, #777);
  cursor: not-allowed;
  opacity: 0.7;
}

/* 加载按钮内容样式 */
.loading-btn-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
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
}

.clear-btn:hover:not(:disabled) {
  background-color: rgba(255, 255, 255, 0.2);
}

.clear-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 路径结果样式 */
.route-result {
  border-top: 1px dashed rgba(255, 255, 255, 0.2);
  padding-top: 15px;
}

.result-summary {
  display: flex;
  justify-content: space-around;
  margin-bottom: 15px;
  text-align: center;
}

.summary-item {
  flex: 1;
}

.summary-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-bottom: 5px;
}

.summary-value {
  font-size: 16px;
  font-weight: bold;
  color: #7cffcb;
}

/* 路段详情 */
.route-details {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  overflow: hidden;
}

.route-details-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 15px;
  background-color: rgba(0, 0, 0, 0.1);
  font-size: 14px;
}

.toggle-btn {
  background: none;
  border: none;
  color: #7cffcb;
  font-size: 12px;
  cursor: pointer;
}

.route-steps {
  padding: 10px 0;
  max-height: 300px;
  overflow-y: auto;
}

.route-step {
  display: flex;
  padding: 10px 15px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.route-step:last-child {
  border-bottom: none;
}

.step-index {
  width: 24px;
  height: 24px;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  margin-right: 12px;
  flex-shrink: 0;
  font-size: 12px;
}

.step-content {
  flex: 1;
}

.step-instruction {
  font-size: 13px;
  margin-bottom: 5px;
}

.step-info {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
}

/* 公交换乘样式 */
.route-segment {
  display: flex;
  padding: 10px 15px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.route-segment:last-child {
  border-bottom: none;
}

.segment-icon {
  width: 24px;
  height: 24px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 50%;
  margin-right: 12px;
  flex-shrink: 0;
}

.segment-icon.walking {
  background-color: rgba(46, 204, 113, 0.3);
}

.segment-icon.bus {
  background-color: rgba(52, 152, 219, 0.3);
}

.segment-content {
  flex: 1;
}

.segment-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 3px;
}

.segment-detail {
  font-size: 12px;
  margin-bottom: 3px;
}

.segment-info {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
}

/* 错误消息 */
.error-message {
  padding: 10px;
  background-color: rgba(231, 76, 60, 0.2);
  border-left: 3px solid #e74c3c;
  color: #ffcccc;
  font-size: 13px;
  border-radius: 4px;
  margin-top: 15px;
}

/* 路线样式选择器样式 */
.route-style-selector {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  padding: 8px;
  margin-top: 10px;
  margin-bottom: 10px;
}

.style-selector-header {
  font-size: 13px;
  margin-bottom: 8px;
  color: rgba(255, 255, 255, 0.8);
}

.style-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.style-option {
  flex: 1;
  min-width: calc(50% - 8px);
  text-align: center;
  padding: 6px 10px;
  background-color: rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.style-option:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.style-option.active {
  background-color: rgba(124, 255, 203, 0.2);
  border: 1px solid rgba(124, 255, 203, 0.5);
}

/* 交通状况样式 */
.traffic-status {
  font-weight: bold;
}

.status-smooth {
  color: #4CAF50 !important; /* 绿色 */
}

.status-slow {
  color: #FFC107 !important; /* 黄色 */
}

.status-congested {
  color: #FF9800 !important; /* 橙色 */
}

.status-very-congested {
  color: #F44336 !important; /* 红色 */
}

/* 拥堵比例条 */
.traffic-bar {
  margin-bottom: 15px;
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  padding: 10px;
}

.traffic-bar-label {
  font-size: 13px;
  margin-bottom: 5px;
  color: rgba(255, 255, 255, 0.8);
}

.traffic-bar-container {
  height: 8px;
  background-color: rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  overflow: hidden;
}

.traffic-bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}

.bar-smooth {
  background: linear-gradient(to right, #43A047, #66BB6A);
}

.bar-slow {
  background: linear-gradient(to right, #FFC107, #FFCA28);
}

.bar-congested {
  background: linear-gradient(to right, #FF9800, #FFA726);
}

.bar-very-congested {
  background: linear-gradient(to right, #F44336, #EF5350);
}

/* 路段交通状况标签 */
.traffic-badge {
  display: inline-block;
  padding: 2px 5px;
  border-radius: 3px;
  font-size: 10px;
  font-weight: bold;
  margin-left: 5px;
}

.road-name {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-left: 5px;
}

@media (max-width: 500px) {
  .route-analysis {
    width: 90vw;
    left: 5vw;
    right: 5vw;
  }
  
  .transport-modes {
    flex-wrap: wrap;
  }
  
  .mode-item {
    flex-basis: 45%;
    margin-bottom: 8px;
  }
}
</style>

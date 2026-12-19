<template>
  <div class="terrain-profiler">
    <div v-if="isDrawing" class="drawing-hint">
      {{ drawingHint }}
    </div>
    
    <div v-if="!profileData.length && !isDrawing" class="controls">
      <button class="start-btn" @click="startDrawing">
        <i class="btn-icon">📏</i> 开始绘制剖面线
      </button>
    </div>
    
    <div v-if="profileData.length > 0" class="profile-container">
      <div class="profile-header">
        <div class="profile-title">地形剖面图</div>
        <div class="profile-stats">
          <div class="stat-item">
            <span class="stat-label">总距离:</span>
            <span class="stat-value">{{ formatDistance(totalDistance) }}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">高差:</span>
            <span class="stat-value">{{ formatHeight(elevationDifference) }}</span>
          </div>
        </div>
      </div>
      
      <div class="profile-chart" ref="chartRef"></div>
      
      <div class="profile-actions">
        <button class="action-btn clear-btn" @click="clearProfile">
          <i class="btn-icon">🗑️</i> 清除
        </button>
        <button class="action-btn export-btn" @click="exportProfileData">
          <i class="btn-icon">📊</i> 导出数据
        </button>
      </div>
    </div>
    
    <LoadingSpinner 
      v-if="isProcessing" 
      :overlay="true" 
      text="采样地形高程中..." 
      spinnerStyle="squares"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import * as Cesium from 'cesium';
import LoadingSpinner from '@/views/demo/Cesium/components/common/LoadingSpinner.vue';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  },
  lineColor: {
    type: String,
    default: '#42A5F5'
  },
  profileColor: {
    type: String,
    default: '#7cffcb'
  },
  pointSize: {
    type: Number,
    default: 8
  },
  lineWidth: {
    type: Number,
    default: 3
  },
  sampleCount: {
    type: Number,
    default: 100
  }
});

const emit = defineEmits(['profile-created', 'profile-cleared']);

// 状态管理
const isDrawing = ref(false);
const isProcessing = ref(false);
const drawingHint = ref('点击地图添加第一个点');
const profileData = ref([]);
const chartRef = ref(null);
let chartInstance = null;

// 绘制相关
const drawHandler = ref(null);
const linePositions = ref([]);
const lineEntity = ref(null);
const pointEntities = ref([]);
const profileEntity = ref(null);

// 计算属性
const totalDistance = computed(() => {
  if (profileData.value.length === 0) return 0;
  return profileData.value[profileData.value.length - 1].distance;
});

const elevationDifference = computed(() => {
  if (profileData.value.length < 2) return 0;
  
  let minHeight = Number.MAX_VALUE;
  let maxHeight = -Number.MAX_VALUE;
  
  profileData.value.forEach(point => {
    minHeight = Math.min(minHeight, point.height);
    maxHeight = Math.max(maxHeight, point.height);
  });
  
  return maxHeight - minHeight;
});

// 格式化工具函数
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

// 开始绘制剖面线
const startDrawing = () => {
  // 清除之前的数据
  clearProfile();
  
  // 开启深度测试
  props.viewer.scene.globe.depthTestAgainstTerrain = true;
  
  isDrawing.value = true;
  linePositions.value = [];
  
  // 创建事件处理器
  if (drawHandler.value) {
    drawHandler.value.destroy();
  }
  
  drawHandler.value = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  
  // 添加点击事件 - 添加点
  drawHandler.value.setInputAction((event) => {
    const cartesian = props.viewer.scene.pickPosition(event.position);
    
    if (!Cesium.defined(cartesian)) return;
    
    if (linePositions.value.length === 0) {
      // 第一个点
      linePositions.value.push(cartesian);
      
      // 创建起点标记
      createPointEntity(cartesian, "起点");
      
      // 更新提示
      drawingHint.value = "点击添加下一个点，或双击结束绘制";
      
      // 创建动态线
      lineEntity.value = props.viewer.entities.add({
        polyline: {
          positions: new Cesium.CallbackProperty(() => {
            return linePositions.value;
          }, false),
          width: props.lineWidth,
          material: Cesium.Color.fromCssColorString(props.lineColor),
          clampToGround: true
        }
      });
    } else {
      // 添加中间点
      linePositions.value.push(cartesian);
      createPointEntity(cartesian);
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  
  // 双击结束绘制
  drawHandler.value.setInputAction((event) => {
    if (linePositions.value.length < 2) {
      drawingHint.value = "至少需要两个点";
      return;
    }
    
    // 最后一个点
    const cartesian = props.viewer.scene.pickPosition(event.position);
    if (Cesium.defined(cartesian)) {
      linePositions.value.push(cartesian);
      createPointEntity(cartesian, "终点");
    }
    
    // 计算地形剖面
    calculateTerrainProfile();
    
    // 清理绘制状态
    finishDrawing();
  }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
  
  // 鼠标移动事件 - 更新动态线
  drawHandler.value.setInputAction((event) => {
    if (linePositions.value.length === 0) return;
    
    const cartesian = props.viewer.scene.pickPosition(event.endPosition);
    if (Cesium.defined(cartesian)) {
      // 更新最后一个点为鼠标当前位置 (动态效果)
      if (linePositions.value.length > 1) {
        linePositions.value.pop();
      }
      linePositions.value.push(cartesian);
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
};

// 创建点实体
const createPointEntity = (position, label = null) => {
  const entity = props.viewer.entities.add({
    position: position,
    point: {
      pixelSize: props.pointSize,
      color: Cesium.Color.fromCssColorString(props.lineColor),
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
    }
  });
  
  if (label) {
    const labelEntity = props.viewer.entities.add({
      position: position,
      label: {
        text: label,
        font: '14px sans-serif',
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        outlineWidth: 2,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -10),
        showBackground: true,
        backgroundColor: new Cesium.Color(0.165, 0.165, 0.165, 0.7),
        backgroundPadding: new Cesium.Cartesian2(7, 5),
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      }
    });
    
    pointEntities.value.push(labelEntity);
  }
  
  pointEntities.value.push(entity);
};

// 计算地形剖面
const calculateTerrainProfile = async () => {
  isProcessing.value = true;
  
  try {
    // 验证是否有足够的点
    if (linePositions.value.length < 2) {
      throw new Error("需要至少两个点来创建剖面线");
    }
    
    // 将Cartesian3坐标转换为地理坐标
    const geoPositions = [];
    
    for (const position of linePositions.value) {
      const cartographic = Cesium.Cartographic.fromCartesian(position);
      geoPositions.push(cartographic);
    }
    
    // 根据采样数量生成插值点
    const sampledPositions = interpolatePositions(geoPositions, props.sampleCount);
    
    // 采样地形高程
    const updatedPositions = await sampleTerrainHeights(sampledPositions);
    
    // 如果第一种方法失败，尝试射线投影法
    if (!updatedPositions || updatedPositions.length === 0) {
      await samplingWithRayCasting(geoPositions);
    } else {
      // 计算累计距离并构建剖面数据
      createProfileFromSamples(updatedPositions);
    }
    
    // 生成剖面图
    setTimeout(() => {
      drawProfileChart();
    }, 100);
    
    // 通知父组件
    emit('profile-created', profileData.value);
    
  } catch (error) {
    console.error("计算地形剖面失败:", error);
    drawingHint.value = "计算剖面失败: " + error.message;
  } finally {
    isProcessing.value = false;
  }
};

// 在地理坐标点之间进行插值
const interpolatePositions = (positions, sampleCount) => {
  if (positions.length < 2) return positions;
  
  const result = [];
  
  // 计算剖面线的总长度
  let totalLength = 0;
  for (let i = 1; i < positions.length; i++) {
    const start = Cesium.Cartesian3.fromRadians(
      positions[i-1].longitude, 
      positions[i-1].latitude, 
      positions[i-1].height || 0
    );
    
    const end = Cesium.Cartesian3.fromRadians(
      positions[i].longitude, 
      positions[i].latitude, 
      positions[i].height || 0
    );
    
    totalLength += Cesium.Cartesian3.distance(start, end);
  }
  
  // 每段应该有多少个采样点
  const samplesPerSegment = [];
  let assignedSamples = 0;
  
  for (let i = 1; i < positions.length; i++) {
    const start = Cesium.Cartesian3.fromRadians(
      positions[i-1].longitude, 
      positions[i-1].latitude, 
      positions[i-1].height || 0
    );
    
    const end = Cesium.Cartesian3.fromRadians(
      positions[i].longitude, 
      positions[i].latitude, 
      positions[i].height || 0
    );
    
    const segmentLength = Cesium.Cartesian3.distance(start, end);
    const segmentSamples = Math.max(2, Math.round((segmentLength / totalLength) * sampleCount));
    samplesPerSegment.push(segmentSamples);
    assignedSamples += segmentSamples;
  }
  
  // 分配采样点
  for (let i = 0; i < positions.length - 1; i++) {
    const p1 = positions[i];
    const p2 = positions[i + 1];
    const count = samplesPerSegment[i];
    
    for (let j = 0; j < count; j++) {
      const fraction = j / (count - 1);
      
      const longitude = Cesium.Math.lerp(p1.longitude, p2.longitude, fraction);
      const latitude = Cesium.Math.lerp(p1.latitude, p2.latitude, fraction);
      
      result.push(new Cesium.Cartographic(longitude, latitude));
      
      // 最后一段的最后一个点是终点
      if (i === positions.length - 2 && j === count - 1) {
        result.pop(); // 移除最后一个插值点
        result.push(p2); // 添加实际终点
      }
    }
  }
  
  return result;
};

// 采样地形高程
const sampleTerrainHeights = async (positions) => {
  try {
    // 使用最高精度地形采样
    const updatedPositions = await Cesium.sampleTerrainMostDetailed(
      props.viewer.terrainProvider, 
      positions
    );
    
    // 验证是否有有效的高程数据
    const hasValidHeights = updatedPositions.some(pos => pos.height !== undefined && !isNaN(pos.height));
    
    if (!hasValidHeights) {
      console.log("地形采样未返回有效高程数据，尝试备选方法");
      return [];
    }
    
    return updatedPositions;
  } catch (error) {
    console.error("地形高程采样失败:", error);
    return [];
  }
};

// 使用射线投影进行地形采样
const samplingWithRayCasting = async (geoPositions) => {
  try {
    const sampledPositions = interpolatePositions(geoPositions, props.sampleCount);
    const results = [];
    
    for (const position of sampledPositions) {
      // 从高空向下投射射线
      const rayOrigin = Cesium.Cartesian3.fromRadians(
        position.longitude,
        position.latitude,
        10000 // 从高空开始射线
      );
      
      const rayDirection = Cesium.Cartesian3.normalize(
        Cesium.Cartesian3.negate(Cesium.Cartesian3.UNIT_Z, new Cesium.Cartesian3()),
        new Cesium.Cartesian3()
      );
      
      const ray = new Cesium.Ray(rayOrigin, rayDirection);
      
      // 射线与场景中物体的交点
      const result = props.viewer.scene.pickFromRay(ray, []);
      
      if (Cesium.defined(result) && result.position) {
        const cartographic = Cesium.Cartographic.fromCartesian(result.position);
        position.height = cartographic.height;
      } else {
        // 如果射线没有交点，尝试使用地形高度
        try {
          const samplePositions = [position];
          await Cesium.sampleTerrain(props.viewer.terrainProvider, 11, samplePositions);
          position.height = samplePositions[0].height || 0;
        } catch (e) {
          position.height = 0; // 默认高度
        }
      }
      
      results.push({
        longitude: position.longitude,
        latitude: position.latitude,
        height: position.height
      });
    }
    
    // 创建剖面数据
    createProfileFromSamples(results);
    
    return results;
  } catch (error) {
    console.error("射线采样失败:", error);
    throw error;
  }
};

// 从采样点创建剖面数据
const createProfileFromSamples = (sampledPositions) => {
  profileData.value = [];
  let accumulatedDistance = 0;
  let prevPosition = null;
  
  sampledPositions.forEach((position, index) => {
    if (index > 0 && prevPosition) {
      // 计算当前点与前一个点的笛卡尔距离
      const prevCart = Cesium.Cartesian3.fromRadians(
        prevPosition.longitude, 
        prevPosition.latitude, 
        prevPosition.height || 0
      );
      
      const currentCart = Cesium.Cartesian3.fromRadians(
        position.longitude, 
        position.latitude, 
        position.height || 0
      );
      
      accumulatedDistance += Cesium.Cartesian3.distance(prevCart, currentCart);
    }
    
    // 保存地形高度和距离
    profileData.value.push({
      distance: accumulatedDistance,
      height: position.height || 0,
      longitude: position.longitude,
      latitude: position.latitude
    });
    
    prevPosition = position;
  });
};

// 完成绘制
const finishDrawing = () => {
  isDrawing.value = false;
  drawingHint.value = '';
  
  // 清理事件处理器
  if (drawHandler.value) {
    drawHandler.value.destroy();
    drawHandler.value = null;
  }
  
  // 创建永久性线实体
  if (lineEntity.value) {
    props.viewer.entities.remove(lineEntity.value);
  }
  
  // 只有在有效的情况下才创建永久实体
  if (linePositions.value.length >= 2) {
    lineEntity.value = props.viewer.entities.add({
      polyline: {
        positions: linePositions.value,
        width: props.lineWidth,
        material: Cesium.Color.fromCssColorString(props.lineColor),
        clampToGround: true
      }
    });
  }
};

// 绘制剖面图
const drawProfileChart = () => {
  if (!chartRef.value || profileData.value.length < 2) return;
  
  // 创建Canvas绘制剖面图
  const canvas = document.createElement('canvas');
  canvas.width = chartRef.value.clientWidth || 300;
  canvas.height = chartRef.value.clientHeight || 150;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  
  // 清空以前的图表
  chartRef.value.innerHTML = '';
  chartRef.value.appendChild(canvas);
  
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // 找出高度范围
  let minHeight = Number.MAX_VALUE;
  let maxHeight = -Number.MAX_VALUE;
  
  profileData.value.forEach(point => {
    minHeight = Math.min(minHeight, point.height);
    maxHeight = Math.max(maxHeight, point.height);
  });
  
  // 确保有一定的高度范围
  const heightRange = Math.max(maxHeight - minHeight, 10);
  
  // 添加一些边距
  minHeight = Math.max(0, minHeight - heightRange * 0.1);
  maxHeight = maxHeight + heightRange * 0.1;
  
  // 绘制背景和边框
  ctx.fillStyle = 'rgba(40, 40, 40, 0.7)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(200, 200, 200, 0.5)';
  ctx.strokeRect(0, 0, canvas.width, canvas.height);
  
  // 计算比例
  const xScale = canvas.width / (profileData.value[profileData.value.length - 1].distance || 1);
  const yScale = canvas.height / (maxHeight - minHeight || 1);
  
  // 绘制地形剖面路径
  ctx.beginPath();
  ctx.moveTo(0, canvas.height - (profileData.value[0].height - minHeight) * yScale);
  
  profileData.value.forEach((point, index) => {
    if (index > 0) {
      const x = point.distance * xScale;
      const y = canvas.height - (point.height - minHeight) * yScale;
      ctx.lineTo(x, y);
    }
  });
  
  // 样式设置
  ctx.strokeStyle = `rgba(${hexToRgb(props.profileColor)}, 0.8)`;
  ctx.lineWidth = 2;
  ctx.stroke();
  
  // 填充地形下方区域
  ctx.lineTo(canvas.width, canvas.height);
  ctx.lineTo(0, canvas.height);
  ctx.closePath();
  ctx.fillStyle = `rgba(${hexToRgb(props.profileColor)}, 0.2)`;
  ctx.fill();
  
  // 绘制起点和终点
  const startX = 0;
  const startY = canvas.height - (profileData.value[0].height - minHeight) * yScale;
  const endX = canvas.width;
  const endY = canvas.height - (profileData.value[profileData.value.length - 1].height - minHeight) * yScale;
  
  // 起点
  ctx.fillStyle = 'green';
  ctx.beginPath();
  ctx.arc(startX, startY, 5, 0, Math.PI * 2);
  ctx.fill();
  
  // 终点
  ctx.fillStyle = 'red';
  ctx.beginPath();
  ctx.arc(endX, endY, 5, 0, Math.PI * 2);
  ctx.fill();
  
  // 添加标签
  ctx.fillStyle = 'white';
  ctx.font = '12px Arial';
  ctx.fillText('起点', 5, startY - 10);
  ctx.fillText('终点', endX - 30, endY - 10);
  
  // 添加高度标签
  ctx.fillText(`${Math.round(profileData.value[0].height)}m`, 5, startY + 20);
  ctx.fillText(`${Math.round(profileData.value[profileData.value.length - 1].height)}m`, endX - 30, endY + 20);
  
  // 添加距离刻度
  const maxDistance = profileData.value[profileData.value.length - 1].distance;
  const distanceStep = Math.ceil(maxDistance / 5 / 100) * 100; // 向上舍入到最近的100的倍数
  
  ctx.font = '10px Arial';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.textAlign = 'center';
  
  for (let dist = 0; dist <= maxDistance; dist += distanceStep) {
    const x = dist * xScale;
    if (x > canvas.width) break;
    
    // 绘制刻度线
    ctx.beginPath();
    ctx.moveTo(x, canvas.height);
    ctx.lineTo(x, canvas.height - 5);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.stroke();
    
    // 绘制距离标签
    let distLabel = '';
    if (dist >= 1000) {
      distLabel = `${(dist / 1000).toFixed(1)}km`;
    } else {
      distLabel = `${dist.toFixed(0)}m`;
    }
    
    ctx.fillText(distLabel, x, canvas.height - 7);
  }
  
  // 添加高度刻度
  const heightStep = Math.ceil((maxHeight - minHeight) / 4 / 10) * 10; // 向上舍入到最近的10的倍数
  
  ctx.textAlign = 'right';
  for (let h = Math.ceil(minHeight / heightStep) * heightStep; h <= maxHeight; h += heightStep) {
    const y = canvas.height - (h - minHeight) * yScale;
    if (y < 0) break;
    if (y > canvas.height) continue;
    
    // 绘制刻度线
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(5, y);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.stroke();
    
    // 绘制高度标签
    ctx.fillText(`${h.toFixed(0)}m`, 35, y + 4);
  }
};

// 清除剖面图
const clearProfile = () => {
  // 清除实体
  if (lineEntity.value) {
    props.viewer.entities.remove(lineEntity.value);
    lineEntity.value = null;
  }
  
  // 清除点实体
  pointEntities.value.forEach(entity => {
    props.viewer.entities.remove(entity);
  });
  pointEntities.value = [];
  
  // 清除剖面图
  if (chartRef.value) {
    chartRef.value.innerHTML = '';
  }
  
  // 清除数据
  profileData.value = [];
  linePositions.value = [];
  
  // 通知父组件
  emit('profile-cleared');
};

// 导出剖面数据
const exportProfileData = () => {
  if (profileData.value.length === 0) return;
  
  // 创建CSV内容
  let csvContent = "data:text/csv;charset=utf-8,";
  csvContent += "距离(米),高程(米),经度,纬度\n";
  
  profileData.value.forEach(point => {
    csvContent += `${point.distance.toFixed(2)},${point.height.toFixed(2)},${Cesium.Math.toDegrees(point.longitude).toFixed(6)},${Cesium.Math.toDegrees(point.latitude).toFixed(6)}\n`;
  });
  
  // 创建下载链接
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `地形剖面_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`);
  document.body.appendChild(link);
  
  // 下载文件
  link.click();
  document.body.removeChild(link);
};

// 工具函数：将HEX颜色转换为RGB
const hexToRgb = (hex) => {
  // 移除#号
  hex = hex.replace('#', '');
  
  // 解析RGB值
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  
  return `${r}, ${g}, ${b}`;
};

// 添加新方法：从已有点生成剖面图
const generateProfileFromPoints = async (positions) => {
  // 清除之前的数据
  clearProfile();
  
  // 开启深度测试
  props.viewer.scene.globe.depthTestAgainstTerrain = true;
  
  isProcessing.value = true;
  
  try {
    // 验证是否有足够的点
    if (!positions || positions.length < 2) {
      throw new Error("需要至少两个点来创建剖面线");
    }
    
    // 复制点位，避免修改原始数据
    linePositions.value = [...positions];
    
    // 为点创建可视化标记
    linePositions.value.forEach((position, index) => {
      if (index === 0) {
        createPointEntity(position, "起点");
      } else if (index === linePositions.value.length - 1) {
        createPointEntity(position, "终点");
      } else {
        createPointEntity(position);
      }
    });
    
    // 创建线实体
    lineEntity.value = props.viewer.entities.add({
      polyline: {
        positions: linePositions.value,
        width: props.lineWidth,
        material: Cesium.Color.fromCssColorString(props.lineColor),
        clampToGround: true
      }
    });
    
    // 计算地形剖面
    await calculateTerrainProfile();
    
  } catch (error) {
    console.error("自动生成地形剖面失败:", error);
    drawingHint.value = "生成剖面失败: " + error.message;
  } finally {
    isProcessing.value = false;
  }
};

// 生命周期钩子
onMounted(() => {
  // 确保深度测试开启
  props.viewer.scene.globe.depthTestAgainstTerrain = true;
});

onBeforeUnmount(() => {
  // 清理资源
  clearProfile();
  
  if (drawHandler.value) {
    drawHandler.value.destroy();
    drawHandler.value = null;
  }
});

// 监听窗口大小变化，重绘剖面图
watch(() => [window.innerWidth, window.innerHeight], () => {
  if (profileData.value.length > 0) {
    setTimeout(() => {
      drawProfileChart();
    }, 200);
  }
});

// 导出方法
defineExpose({
  clearProfile,
  generateProfileFromPoints,
  startDrawing
});
</script>

<style scoped>
.terrain-profiler {
  padding: 10px;
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  margin-top: 15px;
}

.drawing-hint {
  background-color: rgba(0, 0, 0, 0.2);
  padding: 8px 12px;
  border-radius: 4px;
  margin-bottom: 10px;
  text-align: center;
  font-size: 13px;
  color: #FFD700;
}

.controls {
  display: flex;
  justify-content: center;
  margin-bottom: 10px;
}

.start-btn {
  padding: 8px 15px;
  background: linear-gradient(135deg, #448AFF, #2979FF);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  display: flex;
  align-items: center;
  transition: all 0.2s;
}

.start-btn:hover {
  background: linear-gradient(135deg, #2979FF, #2962FF);
  transform: translateY(-1px);
}

.btn-icon {
  margin-right: 5px;
  font-style: normal;
}

.profile-container {
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 6px;
  padding: 10px;
  background-color: rgba(0, 0, 0, 0.2);
}

.profile-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.profile-title {
  font-size: 14px;
  font-weight: 500;
  color: rgba(124, 255, 203, 0.9);
}

.profile-stats {
  display: flex;
  gap: 10px;
}

.stat-item {
  font-size: 12px;
}

.stat-label {
  color: rgba(255, 255, 255, 0.7);
  margin-right: 5px;
}

.stat-value {
  color: #7cffcb;
  font-weight: 500;
}

.profile-chart {
  width: 100%;
  height: 180px;
  background-color: rgba(0, 0, 0, 0.3);
  border-radius: 4px;
  margin-bottom: 10px;
  overflow: hidden;
}

.profile-actions {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.action-btn {
  flex: 1;
  padding: 6px 10px;
  border: none;
  border-radius: 4px;
  color: white;
  cursor: pointer;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.clear-btn {
  background-color: rgba(255, 255, 255, 0.1);
}

.clear-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.export-btn {
  background-color: rgba(124, 255, 203, 0.2);
}

.export-btn:hover {
  background-color: rgba(124, 255, 203, 0.3);
}
</style>

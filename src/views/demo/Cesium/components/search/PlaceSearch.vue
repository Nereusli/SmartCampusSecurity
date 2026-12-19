<template>
  <div id="place-search" class="place-search" v-draggable="{ handle: '.search-header' }">
    <div class="search-header drag-handle">
      <div class="header-icon">🔍</div>
      <div class="header-title">地点搜索</div>
      <button class="header-close" @click="$emit('close')">×</button>
    </div>
    
    <div class="search-content">
      <div class="search-box">
        <input 
          v-model="searchKeyword" 
          placeholder="输入地点、地址或坐标..." 
          @input="onSearchInput"
          @keyup.enter="search" />
        <button class="search-button" @click="search" :disabled="!searchKeyword.trim()">
          <span v-if="isSearching" class="searching-icon">⏳</span>
          <span v-else>🔍</span>
        </button>
      </div>
      
      <div v-if="searchSuggestions.length > 0" class="search-suggestions">
        <div 
          v-for="(item, index) in searchSuggestions" 
          :key="index"
          class="suggestion-item"
          @click="selectSuggestion(item)">
          <span class="suggestion-icon">📍</span>
          <div class="suggestion-content">
            <div class="suggestion-title">{{ item.name }}</div>
            <div class="suggestion-address">{{ item.address }}</div>
          </div>
        </div>
      </div>
      
      <div v-if="searchResults.length > 0" class="search-results">
        <div class="results-title">
          搜索结果 ({{ searchResults.length }})
        </div>
        
        <div 
          v-for="(result, index) in searchResults" 
          :key="index"
          class="result-item"
          @click="flyToLocation(result)">
          <div class="result-index">{{ index + 1 }}</div>
          <div class="result-content">
            <div class="result-name">{{ result.name }}</div>
            <div class="result-address">{{ result.address }}</div>
            <div class="result-coordinates" v-if="result.location">
              {{ formatCoordinates(result.location) }}
            </div>
          </div>
          <div class="result-actions">
            <button class="action-btn fly-btn" title="定位到此地点" @click.stop="flyToLocation(result)">
              🚁
            </button>
            <button class="action-btn mark-btn" title="添加标记" @click.stop="addMarker(result)">
              📍
            </button>
          </div>
        </div>
      </div>
      
      <div v-if="searchHistory.length > 0 && !searchKeyword" class="search-history">
        <div class="history-header">
          <div class="history-title">搜索历史</div>
          <button class="clear-history" @click="clearHistory">清除</button>
        </div>
        
        <div 
          v-for="(item, index) in searchHistory" 
          :key="index"
          class="history-item"
          @click="useHistoryItem(item)">
          <span class="history-icon">🕒</span>
          <div class="history-content">{{ item }}</div>
        </div>
      </div>
      
      <div v-if="errorMessage" class="error-message">
        {{ errorMessage }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, defineProps, defineEmits, watch } from 'vue';
import * as Cesium from 'cesium';
import amapService from '../../utils/amap-service';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close', 'place-selected']);

// 搜索状态
const searchKeyword = ref('');
const isSearching = ref(false);
const searchDebounceTimer = ref(null);
const errorMessage = ref('');

// 搜索结果
const searchSuggestions = ref([]);
const searchResults = ref([]);
const searchHistory = ref([]);

// 地图标记
const placeMarkers = ref([]);

// 搜索建议
const onSearchInput = () => {
  // 清除之前的计时器
  if (searchDebounceTimer.value) {
    clearTimeout(searchDebounceTimer.value);
  }
  
  // 设置新的计时器，延迟搜索
  searchDebounceTimer.value = setTimeout(() => {
    getSuggestions();
  }, 300);
};

// 获取搜索建议
const getSuggestions = async () => {
  const keyword = searchKeyword.value.trim();
  if (!keyword || keyword.length < 2) {
    searchSuggestions.value = [];
    return;
  }
  
  try {
    errorMessage.value = '';
    const result = await amapService.searchPOI(keyword);
    
    if (result.success) {
      searchSuggestions.value = result.pois.slice(0, 5); // 最多显示5个建议
    } else {
      searchSuggestions.value = [];
    }
  } catch (error) {
    console.error('获取搜索建议失败:', error);
    searchSuggestions.value = [];
  }
};

// 选择建议
const selectSuggestion = (suggestion) => {
  searchKeyword.value = suggestion.name;
  searchSuggestions.value = [];
  search();
};

// 搜索
const search = async () => {
  const keyword = searchKeyword.value.trim();
  if (!keyword) return;
  
  try {
    isSearching.value = true;
    errorMessage.value = '';
    searchSuggestions.value = [];
    
    // 添加到搜索历史
    addToSearchHistory(keyword);
    
    // 判断是否是坐标输入
    if (isCoordinateString(keyword)) {
      const coords = parseCoordinates(keyword);
      if (coords) {
        searchResults.value = [{
          name: `坐标点 (${coords.longitude.toFixed(6)}, ${coords.latitude.toFixed(6)})`,
          address: '自定义坐标位置',
          location: `${coords.longitude},${coords.latitude}`,
          type: 'coordinate'
        }];
        
        // 飞行到坐标位置
        flyToLocation(searchResults.value[0]);
        return;
      }
    }
    
    // 正常POI搜索
    const result = await amapService.searchPOI(keyword);
    
    if (result.success) {
      searchResults.value = result.pois;
      
      // 如果只有一个结果，自动飞行到该位置
      if (searchResults.value.length === 1) {
        flyToLocation(searchResults.value[0]);
      }
      
      // 如果有多个结果，自动缩放地图以显示所有结果
      else if (searchResults.value.length > 1) {
        zoomToAllResults();
      }
    } else {
      errorMessage.value = result.message || '搜索失败，请重试';
      searchResults.value = [];
    }
  } catch (error) {
    console.error('搜索失败:', error);
    errorMessage.value = '搜索请求失败，请检查网络连接';
    searchResults.value = [];
  } finally {
    isSearching.value = false;
  }
};

// 飞行到位置
const flyToLocation = (place) => {
  try {
    if (!place || !place.location) return;
    
    // 解析坐标
    const [longitude, latitude] = place.location.split(',').map(parseFloat);
    
    if (isNaN(longitude) || isNaN(latitude)) {
      console.error('坐标解析失败');
      return;
    }
    
    // 飞行到位置
    props.viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(longitude, latitude, 2000),
      orientation: {
        heading: 0,
        pitch: -Cesium.Math.PI_OVER_TWO / 2,
        roll: 0
      },
      duration: 2
    });
    
    // 触发事件
    emit('place-selected', {
      name: place.name,
      address: place.address,
      longitude,
      latitude
    });
  } catch (error) {
    console.error('飞行到位置失败:', error);
    errorMessage.value = '无法定位到选中位置';
  }
};

// 添加标记
const addMarker = (place) => {
  try {
    if (!place || !place.location) return;
    
    // 解析坐标
    const [longitude, latitude] = place.location.split(',').map(parseFloat);
    
    if (isNaN(longitude) || isNaN(latitude)) {
      console.error('坐标解析失败');
      return;
    }
    
    // 创建位置标记
    const entity = props.viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(longitude, latitude),
      billboard: {
        image: createPinImage(place.name),
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        scale: 0.8
      },
      label: {
        text: place.name,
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
      }
    });
    
    // 添加到标记集合
    placeMarkers.value.push(entity);
    
    // 飞行到标记位置
    flyToLocation(place);
  } catch (error) {
    console.error('添加标记失败:', error);
    errorMessage.value = '无法添加位置标记';
  }
};

// 创建标记图标
const createPinImage = (text) => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  
  const ctx = canvas.getContext('2d');
  
  // 绘制图钉形状
  ctx.beginPath();
  ctx.arc(32, 24, 12, 0, 2 * Math.PI, false);
  ctx.fillStyle = '#4285F4';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'white';
  ctx.stroke();
  
  // 绘制图钉尖部
  ctx.beginPath();
  ctx.moveTo(32, 24);
  ctx.lineTo(32, 48);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#4285F4';
  ctx.stroke();
  
  // 绘制图钉底部阴影
  ctx.beginPath();
  ctx.arc(32, 48, 2, 0, 2 * Math.PI, false);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fill();
  
  // 文字缩写 (取第一个字符)
  const shortText = text.charAt(0).toUpperCase();
  ctx.font = 'bold 16px Arial';
  ctx.fillStyle = 'white';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shortText, 32, 24);
  
  return canvas;
};

// 清理所有标记
const clearMarkers = () => {
  placeMarkers.value.forEach(marker => {
    if (marker) {
      props.viewer.entities.remove(marker);
    }
  });
  placeMarkers.value = [];
};

// 缩放显示所有搜索结果
const zoomToAllResults = () => {
  try {
    // 需要至少两个结果才能计算边界
    if (searchResults.value.length < 2) return;
    
    let west = 180;
    let east = -180;
    let south = 90;
    let north = -90;
    
    // 计算所有位置的边界
    searchResults.value.forEach(result => {
      if (result.location) {
        const [longitude, latitude] = result.location.split(',').map(parseFloat);
        
        if (!isNaN(longitude) && !isNaN(latitude)) {
          west = Math.min(west, longitude);
          east = Math.max(east, longitude);
          south = Math.min(south, latitude);
          north = Math.max(north, latitude);
        }
      }
    });
    
    // 添加边距
    const padding = 0.05;
    west -= padding;
    east += padding;
    south -= padding;
    north += padding;
    
    // 创建矩形范围
    const rectangle = Cesium.Rectangle.fromDegrees(west, south, east, north);
    
    // 飞行到矩形范围
    props.viewer.camera.flyTo({
      destination: rectangle,
      duration: 2
    });
  } catch (error) {
    console.error('缩放显示所有结果失败:', error);
  }
};

// 搜索历史操作
const addToSearchHistory = (keyword) => {
  // 防止重复添加
  if (searchHistory.value.includes(keyword)) {
    // 将已有的移到最前面
    searchHistory.value = searchHistory.value.filter(item => item !== keyword);
  }
  
  // 添加到历史记录前面
  searchHistory.value.unshift(keyword);
  
  // 限制历史记录数量
  if (searchHistory.value.length > 10) {
    searchHistory.value = searchHistory.value.slice(0, 10);
  }
  
  // 保存到本地存储
  saveSearchHistory();
};

const clearHistory = () => {
  searchHistory.value = [];
  saveSearchHistory();
};

const useHistoryItem = (keyword) => {
  searchKeyword.value = keyword;
  search();
};

const saveSearchHistory = () => {
  try {
    localStorage.setItem('placeSearchHistory', JSON.stringify(searchHistory.value));
  } catch (error) {
    console.error('保存搜索历史失败:', error);
  }
};

const loadSearchHistory = () => {
  try {
    const history = localStorage.getItem('placeSearchHistory');
    if (history) {
      searchHistory.value = JSON.parse(history);
    }
  } catch (error) {
    console.error('加载搜索历史失败:', error);
    searchHistory.value = [];
  }
};

// 坐标相关工具方法
const isCoordinateString = (str) => {
  // 简单检查是否符合经纬度格式
  const pattern = /^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/;
  return pattern.test(str);
};

const parseCoordinates = (str) => {
  try {
    const pattern = /^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/;
    const matches = str.match(pattern);
    
    if (matches) {
      const longitude = parseFloat(matches[1]);
      const latitude = parseFloat(matches[3]);
      
      // 验证坐标范围
      if (longitude >= -180 && longitude <= 180 && latitude >= -90 && latitude <= 90) {
        return { longitude, latitude };
      }
    }
    
    return null;
  } catch (error) {
    console.error('解析坐标失败:', error);
    return null;
  }
};

const formatCoordinates = (locationStr) => {
  try {
    const [longitude, latitude] = locationStr.split(',').map(parseFloat);
    return `${longitude.toFixed(6)}, ${latitude.toFixed(6)}`;
  } catch (error) {
    return locationStr;
  }
};

// 组件生命周期钩子
onMounted(() => {
  // 加载搜索历史
  loadSearchHistory();
});

onBeforeUnmount(() => {
  // 清除所有标记
  clearMarkers();
  
  // 清除计时器
  if (searchDebounceTimer.value) {
    clearTimeout(searchDebounceTimer.value);
  }
});

// 监听关键词变化
watch(searchKeyword, (newVal) => {
  if (!newVal.trim()) {
    searchSuggestions.value = [];
  }
});
</script>

<style scoped>
.place-search {
  position: absolute;
  top: 70px;
  left: 10px;
  width: 350px;
  max-width: 95vw;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  color: white;
  z-index: 1000;
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
  overflow: hidden;
}

.search-header {
  display: flex;
  align-items: center;
  padding: 12px 15px;
  background-color: rgba(0, 0, 0, 0.2);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  cursor: move;
  user-select: none;
}

.header-icon {
  font-size: 16px;
  margin-right: 10px;
}

.header-title {
  flex: 1;
  font-size: 14px;
  font-weight: 600;
}

.header-close {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  font-size: 18px;
  cursor: pointer;
  transition: color 0.2s;
}

.header-close:hover {
  color: white;
}

.search-content {
  padding: 15px;
  max-height: 80vh;
  overflow-y: auto;
}

.search-box {
  display: flex;
  margin-bottom: 10px;
}

.search-box input {
  flex: 1;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px 0 0 8px;
  color: white;
  padding: 10px 12px;
  font-size: 14px;
  outline: none;
  transition: all 0.3s;
}

.search-box input:focus {
  background-color: rgba(255, 255, 255, 0.15);
  border-color: rgba(124, 255, 203, 0.5);
}

.search-box input::placeholder {
  color: rgba(255, 255, 255, 0.5);
}

.search-button {
  width: 40px;
  background-color: rgba(124, 255, 203, 0.3);
  border: none;
  border-radius: 0 8px 8px 0;
  color: white;
  cursor: pointer;
  font-size: 16px;
  transition: all 0.3s;
}

.search-button:hover:not(:disabled) {
  background-color: rgba(124, 255, 203, 0.5);
}

.search-button:disabled {
  background-color: rgba(255, 255, 255, 0.1);
  cursor: not-allowed;
  opacity: 0.7;
}

.searching-icon {
  animation: spin 1s linear infinite;
  display: inline-block;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

/* 搜索建议样式 */
.search-suggestions {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  margin-bottom: 15px;
  max-height: 200px;
  overflow-y: auto;
}

.suggestion-item {
  display: flex;
  align-items: center;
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

.suggestion-icon {
  font-size: 16px;
  margin-right: 10px;
  opacity: 0.8;
}

.suggestion-content {
  flex: 1;
}

.suggestion-title {
  font-size: 13px;
  margin-bottom: 2px;
}

.suggestion-address {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
}

/* 搜索结果样式 */
.search-results {
  margin-bottom: 15px;
}

.results-title {
  font-size: 13px;
  color: rgba(124, 255, 203, 0.9);
  margin-bottom: 10px;
  padding-bottom: 5px;
  border-bottom: 1px dashed rgba(124, 255, 203, 0.3);
}

.result-item {
  display: flex;
  align-items: flex-start;
  padding: 10px;
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.result-item:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.result-index {
  width: 24px;
  height: 24px;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: rgba(124, 255, 203, 0.2);
  border-radius: 50%;
  margin-right: 10px;
  font-size: 12px;
  flex-shrink: 0;
}

.result-content {
  flex: 1;
}

.result-name {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 3px;
}

.result-address {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-bottom: 2px;
}

.result-coordinates {
  font-size: 11px;
  color: rgba(124, 255, 203, 0.7);
  font-family: monospace;
}

.result-actions {
  display: flex;
  flex-direction: column;
  margin-left: 10px;
  gap: 5px;
}

.action-btn {
  width: 30px;
  height: 30px;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: rgba(255, 255, 255, 0.1);
  border: none;
  border-radius: 4px;
  color: white;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.action-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.fly-btn:hover {
  background-color: rgba(124, 255, 203, 0.3);
}

.mark-btn:hover {
  background-color: rgba(231, 76, 60, 0.3);
}

/* 搜索历史样式 */
.search-history {
  background-color: rgba(0, 0, 0, 0.15);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
}

.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.history-title {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.8);
}

.clear-history {
  background: none;
  border: none;
  color: rgba(124, 255, 203, 0.7);
  font-size: 12px;
  cursor: pointer;
  transition: color 0.2s;
}

.clear-history:hover {
  color: rgba(124, 255, 203, 1);
}

.history-item {
  display: flex;
  align-items: center;
  padding: 8px 10px;
  cursor: pointer;
  border-radius: 6px;
  transition: background-color 0.2s;
  margin-bottom: 4px;
}

.history-item:last-child {
  margin-bottom: 0;
}

.history-item:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.history-icon {
  font-size: 14px;
  margin-right: 10px;
  opacity: 0.7;
}

.history-content {
  font-size: 13px;
}

/* 错误消息样式 */
.error-message {
  padding: 10px;
  background-color: rgba(231, 76, 60, 0.2);
  border-left: 3px solid #e74c3c;
  color: #ffcccc;
  font-size: 13px;
  border-radius: 4px;
  margin-top: 15px;
}
</style>

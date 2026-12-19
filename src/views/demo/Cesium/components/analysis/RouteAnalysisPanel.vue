<template>
  <div id="route-analysis" v-draggable="{ handle: '.panel-header' }" class="route-analysis">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">
        ::::
      </div>
      <div class="panel-title">
        <i class="title-icon">🔍</i> 逃逸路径追踪
      </div>
      <button class="panel-close" @click="$emit('close')">
        ×
      </button>
    </div>

    <div class="panel-content">
      <!-- 步骤指示器 -->
      <div class="section">
        <div class="section-title">
          分析步骤
        </div>
        <div class="step-indicator">
          <div class="step" :class="{ active: currentStep >= 1, completed: currentStep > 1 }">
            <div class="step-number">1</div>
            <div class="step-text">导入摄像头</div>
          </div>
          <div class="step" :class="{ active: currentStep >= 2, completed: currentStep > 2 }">
            <div class="step-number">2</div>
            <div class="step-text">设置起点</div>
          </div>
          <div class="step" :class="{ active: currentStep >= 3, completed: currentStep > 3 }">
            <div class="step-number">3</div>
            <div class="step-text">设置时间</div>
          </div>
          <div class="step" :class="{ active: currentStep >= 4, completed: currentStep > 4 }">
            <div class="step-number">4</div>
            <div class="step-text">分析路径</div>
          </div>
        </div>
      </div>

      <!-- 操作状态提示 -->
      <div v-if="operationStatus" class="status-message" :class="operationStatus.type">
        <span class="status-icon">{{ operationStatus.icon }}</span>
        <span class="status-text">{{ operationStatus.message }}</span>
      </div>

      <!-- 摄像头数据导入 -->
      <div class="section">
        <div class="section-title">
          <span class="step-label">步骤1:</span> 摄像头数据
        </div>
        <div class="input-group">
          <input
            type="file"
            accept=".json,.geojson"
            @change="handleGeoJsonImport"
            style="display: none"
            ref="fileInput"
          >
          <button 
            class="import-btn"
            @click="$refs.fileInput.click()"
          >
            <i class="btn-icon">📁</i>
            导入摄像头数据
          </button>
          <div v-if="cameraPoints.length > 0" class="import-status">
            <span class="status-icon">✓</span>
            已导入 {{ cameraPoints.length }} 个摄像头
          </div>
        </div>
        
        <!-- 摄像头显示选项 -->
        <div v-if="cameraPoints.length > 0" class="options-group">
          <div class="option-item">
            <label class="option-label">
              <input 
                v-model="showCameras" 
                type="checkbox"
                class="option-checkbox"
              >
              <span class="option-text">显示摄像头</span>
            </label>
          </div>
          <div class="option-item">
            <label class="option-label">
              <input 
                v-model="showBuffer" 
                type="checkbox"
                class="option-checkbox"
              >
              <span class="option-text">显示缓冲区</span>
            </label>
          </div>
        </div>
      </div>

      <!-- 犯罪起点设置 -->
      <div class="section">
        <div class="section-title">
          <span class="step-label">步骤2:</span> 犯罪起点
        </div>
        <div class="input-group">
          <button 
            class="action-btn"
            :disabled="!canSelectStartPoint"
            @click="selectStartPoint"
          >
            <i class="btn-icon">📍</i>
            {{ startPoint ? '重新选择起点' : '在地图上选择起点' }}
          </button>
          <div v-if="startPoint" class="point-status">
            <span class="status-icon">✓</span>
            起点已设置
          </div>
        </div>
      </div>

      <!-- 犯罪时间设置 -->
      <div class="section">
        <div class="section-title">
          <span class="step-label">步骤3:</span> 犯罪时间
        </div>
        <div class="input-group">
          <input
            v-model="crimeTime"
            type="datetime-local"
            class="time-input"
            :disabled="!startPoint"
            @change="onCrimeTimeChange"
          >
          <div v-if="isValidCrimeTime" class="time-status">
            <span class="status-icon">✓</span>
            时间: {{ formatDisplayTime(crimeTime) }}
          </div>
        </div>
      </div>

      <!-- 目击点管理 -->
      <div class="section">
        <div class="section-title">
          目击点 (可选)
        </div>
        <div class="input-group">
          <button 
            class="action-btn secondary"
            :disabled="!startPoint"
            @click="addWitnessPoint"
          >
            <i class="btn-icon">👁️</i>
            添加目击点
          </button>
        </div>
        
        <div v-if="witnessPoints.length > 0" class="witness-list">
          <div 
            v-for="(witness, index) in witnessPoints" 
            :key="index" 
            class="witness-item"
          >
            <div class="witness-header">
              <span class="witness-name">目击点 {{ index + 1 }}</span>
              <button 
                class="remove-btn"
                @click="removeWitnessPoint(index)"
              >
                ×
              </button>
            </div>
            <div class="witness-info">
              <div class="witness-time">{{ formatDisplayTime(witness.time) }}</div>
              <div class="witness-desc">{{ witness.description }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 分析选项 -->
      <div class="section">
        <div class="section-title">
          分析选项
        </div>
        <div class="options-group">
          <div class="option-item">
            <label class="option-label">
              <input 
                v-model="allowDetour" 
                type="checkbox"
                class="option-checkbox"
              >
              <span class="option-text">允许绕行路径</span>
            </label>
          </div>
          <div class="option-item">
            <label class="option-label">
              <input 
                v-model="showIntermediatePoints" 
                type="checkbox"
                class="option-checkbox"
              >
              <span class="option-text">显示中间点</span>
            </label>
          </div>
        </div>
      </div>

      <!-- 路线显示选项 -->
      <div v-if="analysisResults.length > 0" class="section">
        <div class="section-title">
          路线显示
        </div>
        <div class="route-options">
          <div class="route-option">
            <label class="route-label">
              <input 
                v-model="showHighProbRoute" 
                type="checkbox"
                class="route-checkbox"
              >
              <span class="route-color high-prob"></span>
              <span class="route-text">高概率路径</span>
            </label>
          </div>
          <div class="route-option">
            <label class="route-label">
              <input 
                v-model="showMediumProbRoute" 
                type="checkbox"
                class="route-checkbox"
              >
              <span class="route-color medium-prob"></span>
              <span class="route-text">中概率路径</span>
            </label>
          </div>
          <div class="route-option">
            <label class="route-label">
              <input 
                v-model="showLowProbRoute" 
                type="checkbox"
                class="route-checkbox"
              >
              <span class="route-color low-prob"></span>
              <span class="route-text">低概率路径</span>
            </label>
          </div>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="actions">
        <button
          class="execute-btn"
          :disabled="!canStartAnalysis || analysisInProgress"
          @click="startAnalysis"
        >
          <div v-if="analysisInProgress" class="loading-btn-content">
            <div class="loading-spinner"></div>
            <span>{{ analysisStatusText }}</span>
          </div>
          <span v-else>
            <i class="btn-icon">🚀</i>
            开始分析
          </span>
        </button>
        <button
          class="clear-btn"
          :disabled="analysisInProgress || analysisResults.length === 0"
          @click="clearAnalysis"
        >
          清除结果
        </button>
      </div>

      <!-- 分析结果 -->
      <div v-if="analysisResults.length > 0" class="analysis-result">
        <div class="result-title">
          分析结果
        </div>
        <div class="result-content">
          <div 
            v-for="(result, index) in analysisResults" 
            :key="index"
            class="result-item"
          >
            <div class="result-header" @click="result.expanded = !result.expanded">
              <div 
                class="route-indicator" 
                :style="{ backgroundColor: pathColors[index]?.hex }"
              ></div>
              <div class="result-info">
                <div class="gate-name">{{ result.gate.name }}</div>
                <div class="probability">概率: {{ (result.probability * 100).toFixed(1) }}%</div>
              </div>
              <div class="expand-icon">
                {{ result.expanded ? '▼' : '▶' }}
              </div>
            </div>
            
            <div v-if="result.expanded" class="result-details">
              <div class="detail-line">
                <span class="detail-label">距离:</span>
                <span class="detail-value">{{ (result.distance / 1000).toFixed(2) }} 公里</span>
              </div>
              <div class="detail-line">
                <span class="detail-label">预计时间:</span>
                <span class="detail-value">{{ Math.round(result.duration / 60) }} 分钟</span>
              </div>
              <div class="detail-line">
                <span class="detail-label">经过摄像头:</span>
                <span class="detail-value">{{ result.cameraCount }} 个</span>
              </div>
              <button 
                class="detail-btn"
                @click="showRouteDetail(result.gate, result.probability, result.distance, result.duration, result.cameraCount, result.routePoints)"
              >
                查看详情
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 分析要求提示 -->
      <div v-if="!canStartAnalysis" class="requirements-hint">
        <div class="hint-title">分析要求</div>
        <ul class="hint-list">
          <li :class="{ completed: cameraPoints.length > 0 }">
            导入摄像头数据
          </li>
          <li :class="{ completed: startPoint }">
            设置犯罪起点
          </li>
          <li :class="{ completed: isValidCrimeTime }">
            设置犯罪时间
          </li>
        </ul>
      </div>
    </div>

    <!-- 目击点信息弹窗 -->
    <teleport to="body">
      <div v-if="showWitnessModal" class="modal">
        <div class="modal-content">
          <div class="modal-header">
            <h3>添加目击点信息</h3>
            <button class="modal-close" @click="cancelWitnessPoint">×</button>
          </div>
          <div class="modal-body">
            <div class="form-group">
              <label>目击时间:</label>
              <input
                v-model="witnessTime"
                type="datetime-local"
                class="modal-input"
              >
            </div>
            <div class="form-group">
              <label>目击描述:</label>
              <textarea
                v-model="witnessDescription"
                placeholder="请描述目击到的情况..."
                class="modal-textarea"
              ></textarea>
            </div>
          </div>
          <div class="modal-actions">
            <button class="modal-btn cancel" @click="cancelWitnessPoint">
              取消
            </button>
            <button class="modal-btn confirm" @click="confirmWitnessPoint">
              确认
            </button>
          </div>
        </div>
      </div>

      <!-- 路线详情弹窗 -->
      <div v-if="showRouteDetailModal" class="modal">
        <div class="modal-content large">
          <div class="modal-header">
            <h3>路线详情 - {{ selectedRouteGate?.name }}</h3>
            <button class="modal-close" @click="closeRouteDetail">×</button>
          </div>
          <div class="modal-body">
            <div class="route-summary">
              <div class="summary-item">
                <span class="summary-label">逃逸概率:</span>
                <span class="summary-value">{{ (selectedRouteProbability * 100).toFixed(1) }}%</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">路线距离:</span>
                <span class="summary-value">{{ (selectedRouteDistance / 1000).toFixed(2) }} 公里</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">预计时间:</span>
                <span class="summary-value">{{ Math.round(selectedRouteDuration / 60) }} 分钟</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">监控摄像头:</span>
                <span class="summary-value">{{ selectedRouteCameraCount }} 个</span>
              </div>
            </div>
            
            <div class="route-description">
              <h4>路线分析</h4>
              <p>{{ getRouteDescription(selectedRouteGate) }}</p>
            </div>
          </div>
          <div class="modal-actions">
            <button class="modal-btn confirm" @click="closeRouteDetail">
              关闭
            </button>
          </div>
        </div>
      </div>

      <!-- 摄像头详情弹窗 -->
      <div v-if="showCameraModal" class="modal">
        <div class="modal-content">
          <div class="modal-header">
            <h3>摄像头信息</h3>
            <button class="modal-close" @click="closeCameraModal">×</button>
          </div>
          <div class="modal-body">
            <div v-if="selectedCamera" class="camera-info">
              <div class="info-item">
                <span class="info-label">位置:</span>
                <span class="info-value">
                  {{ selectedCamera.longitude.toFixed(6) }}, {{ selectedCamera.latitude.toFixed(6) }}
                </span>
              </div>
              <div v-if="selectedCamera.arrivalTime" class="info-item">
                <span class="info-label">预计到达时间:</span>
                <span class="info-value arrival-time">
                  {{ formatArrivalTime(selectedCamera.arrivalTime) }}
                </span>
              </div>
              <div v-if="selectedCamera.arrivalTime" class="time-range">
                <strong>建议调取时间范围:</strong><br>
                {{ formatTimeRange(selectedCamera.arrivalTime) }}
              </div>
              <div v-else class="no-arrival-time">
                暂无到达时间信息
              </div>
            </div>
          </div>
          <div class="modal-actions">
            <button class="modal-btn confirm" @click="closeCameraModal">
              关闭
            </button>
          </div>
        </div>
      </div>
    </teleport>
  </div>
</template>

<script setup>
// 保持原有的所有 JavaScript 代码不变
import * as Cesium from 'cesium';
import { ref, watch, onUnmounted, computed } from 'vue';
import * as turf from '@turf/turf';

// 定义 props - 保持与您原项目一致
const props = defineProps({
    viewer: {
        type: Object,
        required: true,
    },
    analysisState: {
        type: Object,
        required: true,
    }
});

// 定义 emits - 保持简单
const emit = defineEmits([
    'close'
]);

// 高德地图 API 密钥池
const apiKeys = [
    '80f5c6f59532dd96f929a86e42c2f615',
    'b68cee0de255d074b4d5c24ea777afac',
    '82f6b925b45c19bd730a50171bcc7751'
];

// 密钥使用管理
let currentKeyIndex = 0;
const keyUsageCount = {};
const keyUsageTime = {};
const KEY_LIMIT_PER_SECOND = 10;

// 初始化密钥使用计数
apiKeys.forEach((key, index) => {
    keyUsageCount[index] = 0;
    keyUsageTime[index] = [];
});

// GCJ-02 to WGS84 转换函数
const gcj02ToWgs84 = (gcjLon, gcjLat) => {
    const a = 6378245.0;
    const ee = 0.00669342162296594323;
    const isInChina = (lon, lat) => {
        return lon >= 72.004 && lon <= 137.8347 && lat >= 0.8293 && lat <= 55.8271;
    };
    if (!isInChina(gcjLon, gcjLat)) {
        return { lon: gcjLon, lat: gcjLat };
    }
    const transformLat = (lon, lat) => {
        let ret = -100.0 + 2.0 * lon + 3.0 * lat + 0.2 * lat * lat +
                  0.1 * lon * lat + 0.2 * Math.sqrt(Math.abs(lon));
        ret += (20.0 * Math.sin(6.0 * lon * Math.PI) + 20.0 * Math.sin(2.0 * lon * Math.PI)) * 2.0 / 3.0;
        ret += (20.0 * Math.sin(lat * Math.PI) + 40.0 * Math.sin(lat / 3.0 * Math.PI)) * 2.0 / 3.0;
        ret += (160.0 * Math.sin(lat / 12.0 * Math.PI) + 320 * Math.sin(lat * Math.PI / 30.0)) * 2.0 / 3.0;
        return ret;
    };
    const transformLon = (lon, lat) => {
        let ret = 300.0 + lon + 2.0 * lat + 0.1 * lon * lon +
                  0.1 * lon * lat + 0.1 * Math.sqrt(Math.abs(lon));
        ret += (20.0 * Math.sin(6.0 * lon * Math.PI) + 20.0 * Math.sin(2.0 * lon * Math.PI)) * 2.0 / 3.0;
        ret += (20.0 * Math.sin(lon * Math.PI) + 40.0 * Math.sin(lon / 3.0 * Math.PI)) * 2.0 / 3.0;
        ret += (150.0 * Math.sin(lon / 12.0 * Math.PI) + 300.0 * Math.sin(lon / 30.0 * Math.PI)) * 2.0 / 3.0;
        return ret;
    };
    const dLon = transformLon(gcjLon - 105.0, gcjLat - 35.0);
    const dLat = transformLat(gcjLon - 105.0, gcjLat - 35.0);
    const radLat = gcjLat / 180.0 * Math.PI;
    let magic = Math.sin(radLat);
    magic = 1 - ee * magic * magic;
    const sqrtMagic = Math.sqrt(magic);
    let dLonDeg = (dLon * 180.0) / (a / sqrtMagic * Math.cos(radLat) * Math.PI);
    let dLatDeg = (dLat * 180.0) / ((a * (1 - ee)) / (magic * sqrtMagic) * Math.PI);
    const wgsLon = gcjLon - dLonDeg;
    const wgsLat = gcjLat - dLatDeg;
    return { lon: wgsLon, lat: wgsLat };
};

// WGS84 to GCJ-02 转换函数
const wgs84ToGcj02 = (wgsLon, wgsLat) => {
    const a = 6378245.0;
    const ee = 0.00669342162296594323;
    const isInChina = (lon, lat) => {
        return lon >= 72.004 && lon <= 137.8347 && lat >= 0.8293 && lat <= 55.8271;
    };
    if (!isInChina(wgsLon, wgsLat)) {
        return { lon: wgsLon, lat: wgsLat };
    }
    const transformLat = (lon, lat) => {
        let ret = -100.0 + 2.0 * lon + 3.0 * lat + 0.2 * lat * lat +
                  0.1 * lon * lat + 0.2 * Math.sqrt(Math.abs(lon));
        ret += (20.0 * Math.sin(6.0 * lon * Math.PI) + 20.0 * Math.sin(2.0 * lon * Math.PI)) * 2.0 / 3.0;
        ret += (20.0 * Math.sin(lat * Math.PI) + 40.0 * Math.sin(lat / 3.0 * Math.PI)) * 2.0 / 3.0;
        ret += (160.0 * Math.sin(lat / 12.0 * Math.PI) + 320 * Math.sin(lat * Math.PI / 30.0)) * 2.0 / 3.0;
        return ret;
    };
    const transformLon = (lon, lat) => {
        let ret = 300.0 + lon + 2.0 * lat + 0.1 * lon * lon +
                  0.1 * lon * lat + 0.1 * Math.sqrt(Math.abs(lon));
        ret += (20.0 * Math.sin(6.0 * lon * Math.PI) + 20.0 * Math.sin(2.0 * lon * Math.PI)) * 2.0 / 3.0;
        ret += (20.0 * Math.sin(lon * Math.PI) + 40.0 * Math.sin(lon / 3.0 * Math.PI)) * 2.0 / 3.0;
        ret += (150.0 * Math.sin(lon / 12.0 * Math.PI) + 300.0 * Math.sin(lon / 30.0 * Math.PI)) * 2.0 / 3.0;
        return ret;
    };
    const dLon = transformLon(wgsLon - 105.0, wgsLat - 35.0);
    const dLat = transformLat(wgsLon - 105.0, wgsLat - 35.0);
    const radLat = wgsLat / 180.0 * Math.PI;
    let magic = Math.sin(radLat);
    magic = 1 - ee * magic * magic;
    const sqrtMagic = Math.sqrt(magic);
    let dLonDeg = (dLon * 180.0) / (a / sqrtMagic * Math.cos(radLat) * Math.PI);
    let dLatDeg = (dLat * 180.0) / ((a * (1 - ee)) / (magic * sqrtMagic) * Math.PI);
    const gcjLon = wgsLon + dLonDeg;
    const gcjLat = wgsLat + dLatDeg;
    return { lon: gcjLon, lat: gcjLat };
};

// 分析弹窗状态
const showAnalysisModal = ref(false);
const showWitnessModal = ref(false);
const showRouteDetailModal = ref(false);
const showCameraModal = ref(false);

// UI状态管理
const currentStep = ref(1);
const operationStatus = ref(null);

// 犯罪起点
const startPoint = ref(null);

// 犯罪发生时间
const crimeTime = ref('');

// 目击点列表
const witnessPoints = ref([]);

// 摄像头点列表
const cameraPoints = ref([]);

// 摄像头和缓冲区显示开关
const showCameras = ref(true);
const showBuffer = ref(false);

// 目击信息
const witnessTime = ref('');
const witnessDescription = ref('');
const tempWitnessPosition = ref(null);

// 路径计算选项
const allowDetour = ref(true);
const showIntermediatePoints = ref(false);

// 路线显示选项
const showHighProbRoute = ref(true);
const showMediumProbRoute = ref(true);
const showLowProbRoute = ref(true);

// 分析状态
const analysisInProgress = ref(false);
const analysisStatusText = ref('');
const analysisResults = ref([]);

// 当前高亮的路线
const highlightedRoutePoints = ref(null);

// 选中的路线详情
const selectedRouteGate = ref(null);
const selectedRouteProbability = ref(0);
const selectedRouteDistance = ref(0);
const selectedRouteDuration = ref(0);
const selectedRouteCameraCount = ref(0);

// 选中的摄像头信息
const selectedCamera = ref(null);

// 图标URL
const MARKER_ICONS = {
    start: 'https://cesium.com/downloads/cesiumjs/releases/1.81/Build/Cesium/Assets/Textures/pin-blue.png',
    witness: 'https://cesium.com/downloads/cesiumjs/releases/1.81/Build/Cesium/Assets/Textures/pin-yellow.png',
    end: 'https://cesium.com/downloads/cesiumjs/releases/1.81/Build/Cesium/Assets/Textures/pin-red.png',
};

// 改进的路径颜色配置，更美观的颜色和效果
const pathColors = [
    { 
        color: Cesium.Color.fromCssColorString('#FF4757'), // 鲜艳红色
        hex: '#FF4757',
        name: '高概率路径',
        glowColor: Cesium.Color.fromCssColorString('#FF4757').withAlpha(0.4),
        shadowColor: Cesium.Color.fromCssColorString('#C44569'),
        outlineColor: Cesium.Color.WHITE
    },
    { 
        color: Cesium.Color.fromCssColorString('#5352ED'), // 鲜艳蓝色
        hex: '#5352ED',
        name: '中概率路径',
        glowColor: Cesium.Color.fromCssColorString('#5352ED').withAlpha(0.4),
        shadowColor: Cesium.Color.fromCssColorString('#3742FA'),
        outlineColor: Cesium.Color.WHITE
    },
    { 
        color: Cesium.Color.fromCssColorString('#00D2D3'), // 青色
        hex: '#00D2D3',
        name: '低概率路径',
        glowColor: Cesium.Color.fromCssColorString('#00D2D3').withAlpha(0.4),
        shadowColor: Cesium.Color.fromCssColorString('#01A3A4'),
        outlineColor: Cesium.Color.WHITE
    }
];

// 学校三个校门
const schoolGates = [
    { name: '东门', longitude: 114.617061, latitude: 30.460166, description: '位于学校东侧，靠近主干道，逃逸后容易搭乘公共交通工具或打车离开' },
    { name: '北门', longitude: 114.612874, latitude: 30.462608, description: '位于学校北侧，周边为居民区，人流量较大，容易隐藏在人群中' },
    { name: '南门', longitude: 114.610574, latitude: 30.457906, description: '位于学校南侧，靠近商业区，逃逸后可以迅速混入商场或餐厅' },
];

// 存储所有实体
let entities = [];
let handler = null;

// 摄像头点击处理器
let cameraHandler = null;

// 计算属性
const canSelectStartPoint = computed(() => cameraPoints.value.length > 0);
const isValidCrimeTime = computed(() => {
    if (!crimeTime.value) return false;
    const date = new Date(crimeTime.value);
    return !isNaN(date.getTime());
});
const canStartAnalysis = computed(() => {
    return cameraPoints.value.length > 0 && startPoint.value && isValidCrimeTime.value;
});

// 监听显示选项变化
watch([showHighProbRoute, showMediumProbRoute, showLowProbRoute], () => {
    updateRouteVisibility();
});
watch(showCameras, (newValue) => {
    updateCameraVisibility(newValue);
});
watch(showBuffer, (newValue) => {
    updateBufferVisibility(newValue);
});

// 监听步骤变化
watch(cameraPoints, (newValue) => {
    if (newValue.length > 0) {
        currentStep.value = Math.max(currentStep.value, 2);
    }
});
watch(startPoint, (newValue) => {
    if (newValue) {
        currentStep.value = Math.max(currentStep.value, 3);
    }
});
watch(isValidCrimeTime, (newValue) => {
    if (newValue) {
        currentStep.value = Math.max(currentStep.value, 4);
    }
});

// 设置操作状态
const setOperationStatus = (type, message, icon = '') => {
    operationStatus.value = { type, message, icon };
    setTimeout(() => {
        operationStatus.value = null;
    }, 3000);
};

// 格式化显示时间
const formatDisplayTime = (timeString) => {
    if (!timeString) return '';
    const date = new Date(timeString);
    return date.toLocaleString('zh-CN');
};

// 犯罪时间变化处理
const onCrimeTimeChange = () => {
    if (isValidCrimeTime.value) {
        setOperationStatus('success', '犯罪时间设置成功', '✓');
        // 如果已有分析结果，重新计算摄像头到达时间
        if (analysisResults.value.length > 0) {
            analysisResults.value.forEach(result => {
                if (result.routePoints && result.routePoints.length > 0) {
                    calculateCameraArrivalTimes(result.routePoints, crimeTime.value, result.duration);
                }
            });
        }
    } else {
        setOperationStatus('error', '请设置有效的犯罪时间', '✗');
    }
};

// 处理 GeoJSON 导入
const handleGeoJsonImport = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
        const text = await file.text();
        const geojson = JSON.parse(text);
        
        if (geojson.type !== 'FeatureCollection') {
            setOperationStatus('error', '无效的 GeoJSON 文件：必须是 FeatureCollection 类型', '✗');
            return;
        }

        cameraPoints.value = [];
        clearCameraEntities();

        geojson.features.forEach((feature) => {
            if (feature.geometry && feature.geometry.type === 'Point' && feature.geometry.coordinates) {
                const [lon, lat] = feature.geometry.coordinates;
                const properties = feature.properties || {};
                
                if (typeof lon === 'number' && typeof lat === 'number' && 
                    !isNaN(lon) && !isNaN(lat) && isFinite(lon) && isFinite(lat)) {
                    const cameraData = {
                        longitude: lon,
                        latitude: lat,
                        id: properties.ID || properties.编号 || 'unknown',
                        type: properties.类型 || 'unknown',
                        orientation1: properties.朝向1 || null,
                        orientation2: properties.朝向2 || null,
                        orientation3: properties.朝向3 || null,
                    };
                    
                    cameraPoints.value.push(cameraData);

                    const cartesian = Cesium.Cartesian3.fromDegrees(lon, lat, 10);
                    addMarker('camera', cartesian, `摄像头 ${properties.编号 || '未知'}`, cameraData);
                }
            }
        });

        // 设置摄像头点击事件
        setupCameraClickHandler();

        setOperationStatus('success', `成功导入 ${cameraPoints.value.length} 个摄像头点`, '✓');
        console.log(`成功导入 ${cameraPoints.value.length} 个摄像头点`);
    } catch (error) {
        setOperationStatus('error', '导入 GeoJSON 失败: ' + error.message, '✗');
        console.error('GeoJSON 解析错误:', error);
    }

    event.target.value = '';
};

// 设置摄像头点击事件处理器
const setupCameraClickHandler = () => {
    if (cameraHandler) {
        cameraHandler.destroy();
    }
    
    cameraHandler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
    cameraHandler.setInputAction((click) => {
        const pickedObject = props.viewer.scene.pick(click.position);
        if (pickedObject && pickedObject.id && pickedObject.id._isCameraEntity) {
            const cameraEntity = pickedObject.id;
            const cameraData = cameraEntity._cameraData;
            if (cameraData) {
                selectedCamera.value = { ...cameraData };
                showCameraModal.value = true;
            }
        }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};

// 清除摄像头实体
const clearCameraEntities = () => {
    const cameraEntities = entities.filter(e => e._isCameraEntity);
    cameraEntities.forEach(entity => {
        try {
            props.viewer.entities.remove(entity);
        } catch (error) {
            console.log('删除摄像头实体时出错:', error);
        }
    });
    entities = entities.filter(e => !e._isCameraEntity);
};

// 更新摄像头可见性
const updateCameraVisibility = (visible) => {
    const cameraEntities = entities.filter(e => e._isCameraEntity);
    cameraEntities.forEach(entity => {
        entity.show = visible;
    });
};

// 创建路径缓冲区实体
const createBufferEntity = (routePoints, gateInfo) => {
    if (!routePoints.length) return null;

    try {
        const coordinates = extractValidCoordinates(routePoints);
        if (coordinates.length < 2) {
            console.warn('缓冲区创建失败：有效坐标点不足');
            return null;
        }

        if (!validateCoordinates(coordinates)) {
            console.warn('缓冲区创建失败：坐标数据无效');
            return null;
        }

        const lineString = turf.lineString(coordinates);
        const buffer = turf.buffer(lineString, 0.02, { units: 'kilometers' });

        const positions = [];
        const polygon = buffer.geometry.type === 'Polygon' ? buffer.geometry.coordinates[0] : buffer.geometry.coordinates[0][0];
        polygon.forEach(([lon, lat]) => {
            if (typeof lon === 'number' && typeof lat === 'number' && !isNaN(lon) && !isNaN(lat)) {
                positions.push(Cesium.Cartesian3.fromDegrees(lon, lat, 0));
            }
        });

        if (positions.length < 3) {
            console.warn('缓冲区创建失败：有效位置点不足');
            return null;
        }

        const bufferEntity = props.viewer.entities.add({
            polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                material: Cesium.Color.BLUE.withAlpha(0.3),
                outline: true,
                outlineColor: Cesium.Color.BLUE,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
            },
            show: showBuffer.value,
            _isBufferEntity: true,
            _routeGate: gateInfo
        });

        entities.push(bufferEntity);
        return bufferEntity;
    } catch (error) {
        console.error('创建缓冲区实体失败:', error);
        return null;
    }
};

// 更新缓冲区可见性
const updateBufferVisibility = (visible) => {
    const bufferEntities = entities.filter(e => e._isBufferEntity);
    bufferEntities.forEach(entity => {
        entity.show = visible;
    });
};

// 改进的高德地图API调用，解决QPS问题
const getGaodeWalkingPath = async (startPoint, endPoint, waypoints = '', retryCount = 0) => {
    const maxRetries = apiKeys.length * 2; // 增加重试次数
    try {
        const currentKey = getNextAvailableKey();
        let url = `https://restapi.amap.com/v3/direction/walking?` +
                 `origin=${startPoint}&` +
                 `destination=${endPoint}&` +
                 `output=json&` +
                 `key=${currentKey}`;
        if (waypoints) {
            url += `&waypoints=${waypoints}`;
        }
        
        console.log(`请求高德地图API (尝试 ${retryCount + 1}/${maxRetries + 1}):`, url.substring(0, 100) + '...');
        
        // 增加请求延迟，降低QPS
        if (retryCount > 0) {
            await new Promise(resolve => setTimeout(resolve, Math.min(retryCount * 1000, 5000)));
        }
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000); // 增加超时时间
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            throw new Error(`网络请求失败: ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        if (data.status === '1') {
            return data;
        } else {
            if (data.info && (data.info.includes('CUQPS_HAS_EXCEEDED_THE_LIMIT') || 
                             data.info.includes('配额') || data.info.includes('超限'))) {
                console.warn(`密钥 ${currentKey.substring(0, 8)}... QPS超限，错误信息: ${data.info}`);
                if (retryCount < maxRetries) {
                    // QPS超限时等待更长时间
                    const waitTime = Math.min((retryCount + 1) * 2000, 10000);
                    console.log(`QPS超限，等待 ${waitTime}ms 后重试...`);
                    await new Promise(resolve => setTimeout(resolve, waitTime));
                    return await getGaodeWalkingPath(startPoint, endPoint, waypoints, retryCount + 1);
                }
            }
            throw new Error(data.info || '步行路径规划失败');
        }
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error('请求超时，请检查网络连接');
        }
        if (retryCount < maxRetries) {
            const waitTime = Math.min((retryCount + 1) * 1000, 5000);
            console.warn(`请求失败，等待 ${waitTime}ms 后重试: ${error.message}`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
            return await getGaodeWalkingPath(startPoint, endPoint, waypoints, retryCount + 1);
        }
        console.error('获取步行路径规划失败:', error);
        throw error;
    }
};

// 改进的批量路径规划，大幅降低QPS
const getBatchWalkingPaths = async (requests) => {
    const results = [];
    const BATCH_SIZE = 1;
    const BATCH_DELAY = 2000; // 增加到2秒延迟
    
    console.log(`开始批量路径规划，总请求数: ${requests.length}，预计耗时: ${Math.ceil(requests.length * BATCH_DELAY / 1000)} 秒`);
    
    for (let i = 0; i < requests.length; i += BATCH_SIZE) {
        const batch = requests.slice(i, i + BATCH_SIZE);
        
        for (const request of batch) {
            try {
                analysisStatusText.value = `计算路径 ${i + 1}/${requests.length}: ${request.gate.name} (剩余约 ${Math.ceil((requests.length - i - 1) * BATCH_DELAY / 1000)} 秒)`;
                
                // 添加进度更新
                await new Promise(resolve => setTimeout(resolve, 100));
                
                const result = await getAdvancedWalkingPath(request.startPoint, request.endPoint, request.waypoints);
                results.push(result);
                
                console.log(`✓ 路径 ${i + 1} 计算成功: ${request.gate.name}`);
            } catch (error) {
                console.error(`✗ 路径 ${i + 1} 计算失败: ${request.gate.name}`, error);
                results.push(null);
            }
        }
        
        // 每个请求后都等待，避免QPS超限
        if (i + BATCH_SIZE < requests.length) {
            console.log(`等待 ${BATCH_DELAY}ms 避免QPS超限...`);
            await new Promise(resolve => setTimeout(resolve, BATCH_DELAY));
        }
    }
    
    console.log(`批量路径规划完成，成功: ${results.filter(r => r !== null).length}/${requests.length}`);
    return results;
};

// 改进的密钥管理，更严格的QPS控制
const getNextAvailableKey = () => {
    const now = Date.now();
    
    // 清理过期的使用记录（超过1秒）
    apiKeys.forEach((key, index) => {
        keyUsageTime[index] = keyUsageTime[index].filter(time => now - time < 1000);
    });
    
    // 找到使用最少的密钥
    let bestKeyIndex = 0;
    let minUsage = keyUsageTime[0].length;
    
    for (let i = 1; i < apiKeys.length; i++) {
        if (keyUsageTime[i].length < minUsage) {
            minUsage = keyUsageTime[i].length;
            bestKeyIndex = i;
        }
    }
    
    // 如果最佳密钥也超限，强制等待
    if (keyUsageTime[bestKeyIndex].length >= KEY_LIMIT_PER_SECOND) {
        console.warn(`所有密钥都接近QPS限制，当前最少使用: ${minUsage}`);
        // 使用轮询方式
        bestKeyIndex = currentKeyIndex;
        currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
    }
    
    keyUsageTime[bestKeyIndex].push(now);
    console.log(`使用密钥 ${bestKeyIndex + 1}: ${apiKeys[bestKeyIndex].substring(0, 8)}..., 当前1秒内使用次数: ${keyUsageTime[bestKeyIndex].length}`);
    
    return apiKeys[bestKeyIndex];
};

// 处理路径重复和绕行的高级路径规划
const getAdvancedWalkingPath = async (startPoint, endPoint, waypoints = '') => {
    try {
        const directResult = await getGaodeWalkingPath(startPoint, endPoint, waypoints);
        if (!allowDetour.value) {
            return directResult;
        }
        const alternativePaths = [directResult];
        const campusCenterGcj = '114.619598,30.456653';
        const [gcjLon, gcjLat] = campusCenterGcj.split(',').map(Number);
        const { lon: wgsLon, lat: wgsLat } = gcj02ToWgs84(gcjLon, gcjLat);
        const campusCenterWgs = `${wgsLon},${wgsLat}`;
        try {
            const detourResult = await getGaodeWalkingPath(startPoint, endPoint, campusCenterGcj);
            if (detourResult && detourResult.route) {
                alternativePaths.push(detourResult);
            }
        } catch (error) {
            console.warn('绕行路径计算失败:', error);
        }
        if (witnessPoints.value.length > 1) {
            const previousWitnessPoints = witnessPoints.value.slice(0, -1);
            if (previousWitnessPoints.length > 0) {
                const lastPreviousPoint = previousWitnessPoints[previousWitnessPoints.length - 1];
                const waypointForDetour = `${lastPreviousPoint.longitude},${lastPreviousPoint.latitude}`;
                const { lon: gcjLon, lat: gcjLat } = wgs84ToGcj02(lastPreviousPoint.longitude, lastPreviousPoint.latitude);
                const waypointGcj = `${gcjLon},${gcjLat}`;
                try {
                    const circuitousResult = await getGaodeWalkingPath(startPoint, endPoint, waypointGcj);
                    if (circuitousResult && circuitousResult.route) {
                        alternativePaths.push(circuitousResult);
                    }
                } catch (error) {
                    console.warn('迂回路径计算失败:', error);
                }
            }
        }
        return alternativePaths.reduce((longest, current) => {
            if (!current || !current.route || !current.route.paths) return longest;
            if (!longest || !longest.route || !longest.route.paths) return current;
            const currentDistance = parseFloat(current.route.paths[0].distance);
            const longestDistance = parseFloat(longest.route.paths[0].distance);
            return currentDistance > longestDistance ? current : longest;
        });
    } catch (error) {
        console.error('高级路径规划失败:', error);
        throw error;
    }
};

// 计算两点之间的距离
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

// 估计逃逸概率
const estimateEscapeProbability = (start, witnesses) => {
    const probabilities = schoolGates.map(() => 1.0);
    if (witnesses.length > 0) {
        const lastWitness = witnesses[witnesses.length - 1];
        const witnessLat = lastWitness.latitude;
        const witnessLon = lastWitness.longitude;
        const distances = schoolGates.map(gate =>
            calculateDistance(witnessLat, witnessLon, gate.latitude, gate.longitude)
        );
        const minDistance = Math.min(...distances);
        const closestGateIndex = distances.indexOf(minDistance);
        schoolGates.forEach((gate, index) => {
            if (index === closestGateIndex) {
                probabilities[index] *= 2.5;
            }
            probabilities[index] = probabilities[index] / (distances[index] + 0.1);
        });
        if (witnesses.length > 1) {
            const previousWitness = witnesses[witnesses.length - 2];
            const direction = {
                lat: witnessLat - previousWitness.latitude,
                lon: witnessLon - previousWitness.longitude
            };
            schoolGates.forEach((gate, index) => {
                const gateDirection = {
                    lat: gate.latitude - witnessLat,
                    lon: gate.longitude - witnessLon
                };
                const directionConsistency =
                    direction.lat * gateDirection.lat +
                    direction.lon * gateDirection.lon;
                if (directionConsistency > 0) {
                    probabilities[index] *= (1 + directionConsistency * 5);
                }
            });
        }
    } else {
        schoolGates.forEach((gate, index) => {
            const distance = calculateDistance(
                start.latitude,
                start.longitude,
                gate.latitude,
                gate.longitude
            );
            probabilities[index] = 1 / (distance + 0.1);
        });
    }
    const total = probabilities.reduce((sum, p) => sum + p, 0);
    return probabilities.map(p => p / total);
};

// 路径缓冲区分析
const performBufferAnalysis = (routePoints, cameraPoints) => {
    if (!routePoints.length || !cameraPoints.length) return 0;
    
    try {
        const coordinates = extractValidCoordinates(routePoints);
        if (coordinates.length < 2) {
            console.warn('缓冲区分析失败：有效坐标点不足');
            return 0;
        }

        if (!validateCoordinates(coordinates)) {
            console.warn('缓冲区分析失败：坐标数据无效');
            return 0;
        }

        const lineString = turf.lineString(coordinates);
        const buffer = turf.buffer(lineString, 0.02, { units: 'kilometers' });
        
        let cameraCount = 0;
        cameraPoints.forEach(point => {
            try {
                if (typeof point.longitude === 'number' && typeof point.latitude === 'number' &&
                    !isNaN(point.longitude) && !isNaN(point.latitude) &&
                    isFinite(point.longitude) && isFinite(point.latitude)) {
                    const pointFeature = turf.point([point.longitude, point.latitude]);
                    if (turf.booleanPointInPolygon(pointFeature, buffer)) {
                        cameraCount++;
                    }
                }
            } catch (error) {
                console.warn('摄像头点缓冲区检测失败:', error);
            }
        });
        
        return cameraCount;
    } catch (error) {
        console.error('缓冲区分析失败:', error);
        return 0;
    }
};

// 格式化到达时间
const formatArrivalTime = (arrivalTime) => {
    if (!arrivalTime) return '未知';
    
    const date = new Date(arrivalTime);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

// 关闭摄像头信息弹窗
const closeCameraModal = () => {
    showCameraModal.value = false;
    selectedCamera.value = null;
};

// 生成路线说明
const getRouteDescription = (gate) => {
    if (!gate) return '';
    let description = gate.description || '';
    if (witnessPoints.value.length > 0) {
        const lastWitness = witnessPoints.value[witnessPoints.value.length - 1];
        const distance = calculateDistance(
            lastWitness.latitude,
            lastWitness.longitude,
            gate.latitude,
            gate.longitude
        );
        if (distance < 0.5) {
            description += `\n\n最后目击点距离${gate.name}较近，嫌疑人很可能选择此路线逃逸。`;
        } else if (distance < 1.0) {
            description += `\n\n最后目击点距离${gate.name}有一定距离，但仍是合理的逃逸路线。`;
        } else {
            description += `\n\n最后目击位置距离${gate.name}较远，嫌疑人选择此路线的可能性较低。`;
        }
        if (lastWitness.time) {
            const hour = parseInt(lastWitness.time.split(':')[0]);
            if (hour >= 6 && hour < 9) {
                description += `\n\n目击时间在早高峰，校门周边人流量大，嫌疑人可能借机混入人群。`;
            } else if (hour >= 17 && hour < 20) {
                description += `\n\n目击时间在晚高峰，校门周边人流量大，嫌疑人可能借机混入人群。`;
            } else if (hour >= 22 || hour < 5) {
                description += `\n\n目击时间在夜间，校门周边人流稀少，嫌疑人可能选择偏僻路线。`;
            }
        }
    } else {
        description += `\n\n由于缺乏目击信息，此路线仅基于起点位置进行推测。`;
    }
    if (allowDetour.value) {
        description += `\n\n已考虑校园内可能的绕行路径，嫌疑人可能为了避开监控或人群而选择迂回路线。`;
    }
    return description;
};

// 选择起点
const selectStartPoint = () => {
    if (!canSelectStartPoint.value) {
        setOperationStatus('warning', '请先导入摄像头数据', '⚠');
        return;
    }

    cancelPreviousOperation();
    const statusText = props.viewer.entities.add({
        position: new Cesium.Cartesian3(0, 0, 0),
        label: {
            show: true,
            showBackground: true,
            backgroundColor: Cesium.Color.BLACK.withAlpha(0.7),
            font: '14px monospace',
            horizontalOrigin: Cesium.HorizontalOrigin.LEFT,
            verticalOrigin: Cesium.VerticalOrigin.TOP,
            pixelOffset: new Cesium.Cartesian2(15, 0),
            text: new Cesium.ConstantProperty('请点击选择犯罪起点位置 (按ESC取消)')
        }
    });
    entities.push(statusText);
    props.analysisState.isAnalyzing = true;
    props.analysisState.currentAnalysis = 'escapeRoute';
    handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
    handler.setInputAction((movement) => {
        const cartesian = getCartesianPosition(movement.endPosition);
        if (cartesian) {
            statusText.position = cartesian;
        }
    }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
    handler.setInputAction((click) => {
        const cartesian = getCartesianPosition(click.position);
        if (!cartesian) return;
        const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
        const longitude = Cesium.Math.toDegrees(cartographic.longitude);
        const latitude = Cesium.Math.toDegrees(cartographic.latitude);
        startPoint.value = {
            cartesian,
            longitude,
            latitude
        };
        addMarker('start', cartesian, '犯罪起点');
        handler.destroy();
        handler = null;
        props.viewer.entities.remove(statusText);
        props.analysisState.isAnalyzing = false;
        setOperationStatus('success', '犯罪起点设置成功', '✓');
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    document.addEventListener('keydown', escapeKeyHandler);
};

// ESC键处理
const escapeKeyHandler = (event) => {
    if (event.key === 'Escape') {
        if (handler) {
            handler.destroy();
            handler = null;
            let statusText = null;
            for (let i = 0; i < entities.length; i++) {
                try {
                    const entity = entities[i];
                    if (entity && entity.label && entity.label.text) {
                        const text = entity.label.text.getValue(Cesium.JulianDate.now());
                        if (text && text.includes('请点击')) {
                            statusText = entity;
                            break;
                        }
                    }
                } catch (error) {
                    console.log('查找状态文本时出错:', error);
                }
            }
            if (statusText) {
                try {
                    props.viewer.entities.remove(statusText);
                    entities = entities.filter(e => e !== statusText);
                } catch (error) {
                    console.log('移除状态文本时出错:', error);
                }
            }
            document.removeEventListener('keydown', escapeKeyHandler);
            props.analysisState.isAnalyzing = false;
            setOperationStatus('info', '操作已取消', 'ℹ');
        }
    }
};

// 添加目击点
const addWitnessPoint = () => {
    if (!startPoint.value) {
        setOperationStatus('warning', '请先选择犯罪起点', '⚠');
        return;
    }

    cancelPreviousOperation();
    const statusText = props.viewer.entities.add({
        position: new Cesium.Cartesian3(0, 0, 0),
        label: {
            show: true,
            showBackground: true,
            backgroundColor: Cesium.Color.BLACK.withAlpha(0.7),
            font: '14px monospace',
            horizontalOrigin: Cesium.HorizontalOrigin.LEFT,
            verticalOrigin: Cesium.VerticalOrigin.TOP,
            pixelOffset: new Cesium.Cartesian2(15, 0),
            text: new Cesium.ConstantProperty('请点击选择目击点位置 (按ESC取消)')
        }
    });
    entities.push(statusText);
    props.analysisState.isAnalyzing = true;
    handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
    handler.setInputAction((movement) => {
        const cartesian = getCartesianPosition(movement.endPosition);
        if (cartesian) {
            statusText.position = cartesian;
        }
    }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
    handler.setInputAction((click) => {
        const cartesian = getCartesianPosition(click.position);
        if (!cartesian) return;
        const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
        const longitude = Cesium.Math.toDegrees(cartographic.longitude);
        const latitude = Cesium.Math.toDegrees(cartographic.latitude);
        tempWitnessPosition.value = { cartesian, longitude, latitude };
        const now = new Date();
        const hours = now.getHours().toString().padStart(2, '0');
        const minutes = now.getMinutes().toString().padStart(2, '0');
        witnessTime.value = `${hours}:${minutes}`;
        handler.destroy();
        handler = null;
        props.viewer.entities.remove(statusText);
        document.removeEventListener('keydown', escapeKeyHandler);
        props.analysisState.isAnalyzing = false;
        showWitnessModal.value = true;
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    document.addEventListener('keydown', escapeKeyHandler);
};

// 确认目击点
const confirmWitnessPoint = () => {
    if (!tempWitnessPosition.value) return;
    const { cartesian, longitude, latitude } = tempWitnessPosition.value;
    witnessPoints.value.push({
        cartesian,
        longitude,
        latitude,
        time: witnessTime.value,
        description: witnessDescription.value
    });
    const label = `目击点 ${witnessPoints.value.length}\n${witnessTime.value}`;
    addMarker('witness', cartesian, label);
    witnessTime.value = '';
    witnessDescription.value = '';
    showWitnessModal.value = false;
    tempWitnessPosition.value = null;
    setOperationStatus('success', `目击点 ${witnessPoints.value.length} 添加成功`, '✓');
};

// 取消添加目击点
const cancelWitnessPoint = () => {
    witnessTime.value = '';
    witnessDescription.value = '';
    showWitnessModal.value = false;
    tempWitnessPosition.value = null;
};

// 移除目击点
const removeWitnessPoint = (index) => {
    const witnessEntities = [];
    entities.forEach(entity => {
        try {
            if (entity && entity.label && entity.label.text) {
                const text = entity.label.text.getValue(Cesium.JulianDate.now());
                if (text && text.includes(`目击点 ${index + 1}`)) {
                    witnessEntities.push(entity);
                }
            }
        } catch (error) {
            console.log('查找目击点实体时出错:', error);
        }
    });
    witnessEntities.forEach(entity => {
        try {
            props.viewer.entities.remove(entity);
            entities = entities.filter(e => e !== entity);
        } catch (error) {
            console.log('移除目击点实体时出错:', error);
        }
    });
    witnessPoints.value.splice(index, 1);
    const remainingWitnessEntities = [];
    entities.forEach(entity => {
        try {
            if (entity && entity.label && entity.label.text) {
                const text = entity.label.text.getValue(Cesium.JulianDate.now());
                if (text && text.includes('目击点')) {
                    remainingWitnessEntities.push(entity);
                }
            }
        } catch (error) {
            console.log('查找剩余目击点实体时出错:', error);
        }
    });
    remainingWitnessEntities.forEach((entity, i) => {
        if (i < witnessPoints.value.length) {
            const time = witnessPoints.value[i].time;
            entity.label.text = new Cesium.ConstantProperty(`目击点 ${i + 1}\n${time}`);
        }
    });
    clearAnalysis();
    setOperationStatus('info', `目击点 ${index + 1} 已删除`, 'ℹ');
};

// 更新单个路径的可见性
const updateSingleRouteVisibility = (result) => {
    const routeEntities = entities.filter(entity =>
        entity._routeGate && entity._routeGate.name === result.gate.name
    );
    const bufferEntities = entities.filter(entity =>
        entity._isBufferEntity && entity._routeGate && entity._routeGate.name === result.gate.name
    );
    routeEntities.forEach(entity => {
        entity.show = result.visible;
    });
    bufferEntities.forEach(entity => {
        entity.show = result.visible && showBuffer.value;
    });
    
    // 如果路径被隐藏，重置摄像头颜色
    if (!result.visible) {
        resetCameraColors();
    } else if (result.routePoints) {
        highlightRouteCameras(result.routePoints);
    }
};

// 更新路径可见性
const updateRouteVisibility = () => {
    analysisResults.value.forEach((result, index) => {
        const shouldShow = (
            (index === 0 && showHighProbRoute.value) ||
            (index === 1 && showMediumProbRoute.value) ||
            (index === 2 && showLowProbRoute.value)
        );
        if (result.visible !== shouldShow) {
            result.visible = shouldShow;
            updateSingleRouteVisibility(result);
        }
    });
};

// 开始分析
const startAnalysis = async () => {
    if (!canStartAnalysis.value) {
        let missingItems = [];
        if (cameraPoints.value.length === 0) missingItems.push('摄像头数据');
        if (!startPoint.value) missingItems.push('犯罪起点');
        if (!isValidCrimeTime.value) missingItems.push('犯罪时间');
        
        setOperationStatus('error', `请先完成: ${missingItems.join('、')}`, '✗');
        return;
    }
    
    try {
        analysisInProgress.value = true;
        analysisStatusText.value = '准备分析...';
        clearPreviousPaths();
        
        // 重置所有摄像头的到达时间
        cameraPoints.value.forEach(camera => {
            camera.arrivalTime = null;
            camera.routeTimes = {};
        });
        
        const probabilities = estimateEscapeProbability(startPoint.value, witnessPoints.value);
        const sortedGates = [...schoolGates]
            .map((gate, index) => ({ ...gate, probability: probabilities[index] }))
            .sort((a, b) => b.probability - a.probability);
        
        const allRequests = [];
        for (let i = 0; i < sortedGates.length; i++) {
            const currentGate = sortedGates[i];
            let currentPoint = {
                longitude: startPoint.value.longitude,
                latitude: startPoint.value.latitude
            };
            const { lon: gcjStartLon, lat: gcjStartLat } = wgs84ToGcj02(currentPoint.longitude, currentPoint.latitude);
            let startPointStr = `${gcjStartLon},${gcjStartLat}`;
            const pointsToVisit = [];
            
            for (let j = 0; j < witnessPoints.value.length; j++) {
                const witnessPoint = witnessPoints.value[j];
                pointsToVisit.push(witnessPoint);
            }
            pointsToVisit.push({
                longitude: currentGate.longitude,
                latitude: currentGate.latitude,
                isGate: true,
                name: currentGate.name
            });
            
            for (let j = 0; j < pointsToVisit.length; j++) {
                const nextPoint = pointsToVisit[j];
                const { lon: gcjLon, lat: gcjLat } = wgs84ToGcj02(nextPoint.longitude, nextPoint.latitude);
                const endPointStr = `${gcjLon},${gcjLat}`;
                allRequests.push({
                    startPoint: startPointStr,
                    endPoint: endPointStr,
                    waypoints: '',
                    gateIndex: i,
                    segmentIndex: j,
                    gate: currentGate
                });
                currentPoint = nextPoint;
                startPointStr = endPointStr;
            }
        }
        
        console.log(`准备发起 ${allRequests.length} 个路径规划请求`);
        const allResults = await getBatchWalkingPaths(allRequests);
        const gateResults = {};
        
        allRequests.forEach((request, index) => {
            const result = allResults[index];
            const gateKey = `gate_${request.gateIndex}`;
            if (!gateResults[gateKey]) {
                gateResults[gateKey] = {
                    gate: request.gate,
                    segments: [],
                    totalDistance: 0,
                    totalDuration: 0,
                    allRoutePoints: []
                };
            }
            if (result && result.route && result.route.paths) {
                gateResults[gateKey].segments.push(result);
            }
        });
        
        analysisResults.value = [];
        for (const [gateKey, gateData] of Object.entries(gateResults)) {
            try {
                const currentGateInfo = gateData.gate;
                const gateIndex = parseInt(gateKey.split('_')[1]);
                const pathColorData = pathColors[gateIndex];
                let totalDistance = 0;
                let totalDuration = 0;
                const allRoutePoints = [];

                gateData.segments.forEach((result) => {
                    if (result && result.route && result.route.paths && result.route.paths.length > 0) {
                        const path = result.route.paths[0];
                        totalDistance += parseFloat(path.distance || 0);
                        totalDuration += parseFloat(path.duration || 0);
                        path.steps.forEach((step) => {
                            const polyline = step.polyline.split(';');
                            polyline.forEach((point) => {
                                const [lon, lat] = point.split(',').map(Number);
                                // 添加坐标验证
                                if (typeof lon === 'number' && typeof lat === 'number' && 
                                    !isNaN(lon) && !isNaN(lat) && isFinite(lon) && isFinite(lat)) {
                                    const { lon: wgsLon, lat: wgsLat } = gcj02ToWgs84(lon, lat);
                                    if (typeof wgsLon === 'number' && typeof wgsLat === 'number' && 
                                        !isNaN(wgsLon) && !isNaN(wgsLat) && isFinite(wgsLon) && isFinite(wgsLat)) {
                                        allRoutePoints.push(Cesium.Cartesian3.fromDegrees(wgsLon, wgsLat, 10));
                                    }
                                }
                            });
                        });
                    }
                });

                const cameraCount = parseInt(performBufferAnalysis(allRoutePoints, cameraPoints.value)) || 0;

                const analysisResult = {
                    gate: currentGateInfo,
                    probability: currentGateInfo.probability,
                    distance: totalDistance,
                    duration: totalDuration,
                    routePoints: allRoutePoints,
                    cameraCount: cameraCount,
                    color: pathColorData.color,
                    colorHex: pathColorData.hex,
                    visible: true,
                    entities: []
                };

                if (allRoutePoints.length > 0) {
                    // 创建路径阴影效果（底层）
                    const shadowLine = props.viewer.entities.add({
                        polyline: {
                            positions: allRoutePoints,
                            width: 14,
                            material: Cesium.Color.BLACK.withAlpha(0.4),
                            clampToGround: true,
                            zIndex: 999
                        },
                        _isRouteEntity: true,
                        _routeGate: currentGateInfo,
                        show: analysisResult.visible
                    });
                    entities.push(shadowLine);
                    analysisResult.entities.push(shadowLine);

                    // 创建主路径线 - 使用发光材质
                    const routeLine = props.viewer.entities.add({
                        polyline: {
                            positions: allRoutePoints,
                            width: 10,
                            material: new Cesium.PolylineGlowMaterialProperty({
                                glowPower: 0.25,
                                taperPower: 0.7,
                                color: pathColorData.color
                            }),
                            clampToGround: true,
                            zIndex: 1001
                        },
                        _isRouteEntity: true,
                        _routeGate: currentGateInfo,
                        show: analysisResult.visible
                    });
                    entities.push(routeLine);
                    analysisResult.entities.push(routeLine);

                    // 创建路径轮廓线（增强效果）
                    const outlineLine = props.viewer.entities.add({
                        polyline: {
                            positions: allRoutePoints,
                            width: 12,
                            material: new Cesium.PolylineOutlineMaterialProperty({
                                color: pathColorData.color,
                                outlineWidth: 2,
                                outlineColor: pathColorData.outlineColor
                            }),
                            clampToGround: true,
                            zIndex: 1000
                        },
                        _isRouteEntity: true,
                        _routeGate: currentGateInfo,
                        show: analysisResult.visible
                    });
                    entities.push(outlineLine);
                    analysisResult.entities.push(outlineLine);

                    // 改进的缓冲区显示
                    const bufferEntity = createEnhancedBufferEntity(allRoutePoints, currentGateInfo, pathColorData);
                    if (bufferEntity) {
                        analysisResult.entities.push(bufferEntity);
                    }

                    // 增强的校门标记
                    const gateEntity = props.viewer.entities.add({
                        position: Cesium.Cartesian3.fromDegrees(currentGateInfo.longitude, currentGateInfo.latitude, 25),
                        billboard: {
                            image: createCustomGateIcon(pathColorData.color, currentGateInfo.name),
                            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                            scale: 0.8,
                            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                            disableDepthTestDistance: Number.POSITIVE_INFINITY,
                            scaleByDistance: new Cesium.NearFarScalar(1.0, 1.0, 8000.0, 0.6)
                        },
                        label: {
                            text: new Cesium.ConstantProperty(`${currentGateInfo.name}\n概率: ${(currentGateInfo.probability * 100).toFixed(1)}%`),
                            font: '16px "Microsoft YaHei", Arial, sans-serif',
                            fillColor: Cesium.Color.WHITE,
                            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                            outlineWidth: 3,
                            outlineColor: Cesium.Color.BLACK,
                            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                            pixelOffset: new Cesium.Cartesian2(0, -60),
                            showBackground: true,
                            backgroundColor: pathColorData.color.withAlpha(0.9),
                            backgroundPadding: new Cesium.Cartesian2(12, 8),
                            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                            disableDepthTestDistance: Number.POSITIVE_INFINITY,
                            scaleByDistance: new Cesium.NearFarScalar(1.0, 1.0, 5000.0, 0.7),
                            eyeOffset: new Cesium.Cartesian3(0, 0, -100) // 确保标签在模型上方
                        },
                        _isRouteEntity: true,
                        _routeGate: currentGateInfo,
                        show: analysisResult.visible
                    });
                    entities.push(gateEntity);
                    analysisResult.entities.push(gateEntity);

                    // 增强的中间点显示
                    if (showIntermediatePoints.value && allRoutePoints.length > 10) {
                        const step = Math.floor(allRoutePoints.length / 8);
                        for (let i = step; i < allRoutePoints.length - step; i += step) {
                            // 创建路径节点指示器
                            const nodeEntity = props.viewer.entities.add({
                                position: allRoutePoints[i],
                                point: {
                                    pixelSize: 8,
                                    color: Cesium.Color.WHITE,
                                    outlineColor: pathColorData.color,
                                    outlineWidth: 4,
                                    heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                                    disableDepthTestDistance: Number.POSITIVE_INFINITY,
                                    scaleByDistance: new Cesium.NearFarScalar(1.0, 1.0, 3000.0, 0.4)
                                },
                                _isRouteEntity: true,
                                _routeGate: currentGateInfo,
                                show: analysisResult.visible
                            });
                            entities.push(nodeEntity);
                            analysisResult.entities.push(nodeEntity);

                            // 添加方向箭头（可选）
                            if (i < allRoutePoints.length - step - 1) {
                                const currentPos = allRoutePoints[i];
                                const nextPos = allRoutePoints[i + step];
                                const midPoint = Cesium.Cartesian3.midpoint(currentPos, nextPos, new Cesium.Cartesian3());
                                
                                const arrowEntity = props.viewer.entities.add({
                                    position: midPoint,
                                    billboard: {
                                        image: createDirectionArrow(pathColorData.color),
                                        scale: 0.6,
                                        rotation: calculateHeading(currentPos, nextPos),
                                        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                                        disableDepthTestDistance: Number.POSITIVE_INFINITY,
                                        scaleByDistance: new Cesium.NearFarScalar(1.0, 1.0, 2000.0, 0.3)
                                    },
                                    _isRouteEntity: true,
                                    _routeGate: currentGateInfo,
                                    show: analysisResult.visible && showIntermediatePoints.value
                                });
                                entities.push(arrowEntity);
                                analysisResult.entities.push(arrowEntity);
                            }
                        }
                    }
                    
                    // 计算这条路径上摄像头的到达时间
                    if (crimeTime.value) {
                        calculateCameraArrivalTimes(allRoutePoints, crimeTime.value, totalDuration, currentGateInfo.name);
                    }
                    
                    analysisResults.value.push(analysisResult);
                }
            } catch (error) {
                console.error(`处理校门 ${gateData.gate.name} 路径结果时出错:`, error);
            }
        }

        updateRouteVisibility();
        
        // 完成分析后处理
        finalizeAnalysisResults();
        
        analysisInProgress.value = false;
        analysisStatusText.value = '';
        
        setOperationStatus('success', `路径分析完成！生成了 ${analysisResults.value.length} 条逃逸路径`, '✓');

        console.log('路径规划完成，密钥使用统计:', 
            apiKeys.map((key, index) => ({
                key: `Key${index + 1}`,
                totalUsage: keyUsageTime[index].length
            }))
        );
    } catch (error) {
        setOperationStatus('error', '逃逸路径分析失败: ' + error.message, '✗');
        console.error('路径分析失败:', error);
        analysisInProgress.value = false;
        analysisStatusText.value = '';
    }
};

// 改进的坐标验证函数
const validateCoordinates = (coordinates) => {
    if (!Array.isArray(coordinates) || coordinates.length < 2) {
        console.warn('坐标验证失败：不是数组或长度不足');
        return false;
    }
    
    let validCount = 0;
    for (let i = 0; i < coordinates.length; i++) {
        const coord = coordinates[i];
        if (!Array.isArray(coord) || coord.length < 2) {
            console.warn(`坐标 ${i} 格式错误:`, coord);
            continue;
        }
        
        const [lon, lat] = coord;
        if (typeof lon !== 'number' || typeof lat !== 'number' ||
            isNaN(lon) || isNaN(lat) || 
            !isFinite(lon) || !isFinite(lat) ||
            lon < -180 || lon > 180 ||
            lat < -90 || lat > 90) {
            console.warn(`坐标 ${i} 值无效: [${lon}, ${lat}]`);
            continue;
        }
        
        validCount++;
    }
    
    const isValid = validCount >= 2;
    console.log(`坐标验证结果: ${validCount}/${coordinates.length} 个有效坐标，验证${isValid ? '通过' : '失败'}`);
    return isValid;
};

// 清除分析结果
const clearAnalysis = () => {
    clearPreviousPaths();
    analysisResults.value = [];
    highlightedRoutePoints.value = null;
    resetCameraColors();
    
    // 清除摄像头到达时间
    cameraPoints.value.forEach(camera => {
        camera.arrivalTime = null;
    });
    
    // 更新摄像头实体数据
    const cameraEntities = entities.filter(e => e._isCameraEntity);
    cameraEntities.forEach(entity => {
        if (entity._cameraData) {
            entity._cameraData.arrivalTime = null;
        }
    });
    
    setOperationStatus('info', '分析结果已清除', 'ℹ');
};

// 取消分析
const cancelAnalysis = () => {
    showAnalysisModal.value = false;
    props.analysisState.isAnalyzing = false;
};

// 创建增强的路径缓冲区实体
const createEnhancedBufferEntity = (routePoints, gateInfo, pathColorData) => {
    if (!routePoints.length) return null;

    try {
        const coordinates = extractValidCoordinates(routePoints);
        if (coordinates.length < 2) {
            console.warn('缓冲区创建失败：有效坐标点不足');
            return null;
        }

        if (!validateCoordinates(coordinates)) {
            console.warn('缓冲区创建失败：坐标数据无效');
            return null;
        }

        const lineString = turf.lineString(coordinates);
        const buffer = turf.buffer(lineString, 0.025, { units: 'kilometers' }); // 稍微增大缓冲区

        const positions = [];
        const polygon = buffer.geometry.type === 'Polygon' ? buffer.geometry.coordinates[0] : buffer.geometry.coordinates[0][0];
        polygon.forEach(([lon, lat]) => {
            if (typeof lon === 'number' && typeof lat === 'number' && !isNaN(lon) && !isNaN(lat)) {
                positions.push(Cesium.Cartesian3.fromDegrees(lon, lat, 0));
            }
        });

        if (positions.length < 3) {
            console.warn('缓冲区创建失败：有效位置点不足');
            return null;
        }

        // 创建渐变材质
        const bufferEntity = props.viewer.entities.add({
            polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                material: new Cesium.ColorMaterialProperty(pathColorData.color.withAlpha(0.25)),
                outline: true,
                outlineColor: pathColorData.color.withAlpha(0.6),
                outlineWidth: 2,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                classificationType: Cesium.ClassificationType.TERRAIN
            },
            show: showBuffer.value,
            _isBufferEntity: true,
            _routeGate: gateInfo
        });

        entities.push(bufferEntity);
        return bufferEntity;
    } catch (error) {
        console.error('创建增强缓冲区实体失败:', error);
        return null;
    }
};

// 创建方向箭头图标
const createDirectionArrow = (color) => {
    const canvas = document.createElement('canvas');
    canvas.width = 30;
    canvas.height = 20;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = color.toCssColorString();
    
    // 绘制箭头形状
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(20, 10);
    ctx.lineTo(15, 5);
    ctx.moveTo(20, 10);
    ctx.lineTo(15, 15);
    ctx.strokeStyle = color.toCssColorString();
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
    
    return canvas.toDataURL();
};

// 计算两点间的航向角
const calculateHeading = (startPos, endPos) => {
    const startCartographic = Cesium.Cartographic.fromCartesian(startPos);
    const endCartographic = Cesium.Cartographic.fromCartesian(endPos);
    
    const deltaLon = endCartographic.longitude - startCartographic.longitude;
    const y = Math.sin(deltaLon) * Math.cos(endCartographic.latitude);
    const x = Math.cos(startCartographic.latitude) * Math.sin(endCartographic.latitude) -
              Math.sin(startCartographic.latitude) * Math.cos(endCartographic.latitude) * Math.cos(deltaLon);
    
    return Math.atan2(y, x);
};

// 清除之前的路径和缓冲区
const clearPreviousPaths = () => {
    const pathEntities = entities.filter(entity => entity._isRouteEntity || entity._isBufferEntity);
    pathEntities.forEach(entity => {
        try {
            props.viewer.entities.remove(entity);
        } catch (error) {
            console.log('删除路径或缓冲区实体时出错:', error);
        }
    });
    entities = entities.filter(entity => !entity._isRouteEntity && !entity._isBufferEntity);
};

// 取消之前的操作
const cancelPreviousOperation = () => {
    if (handler) {
        handler.destroy();
        handler = null;
    }
    document.removeEventListener('keydown', escapeKeyHandler);
};

// 清理所有实体
const clearAllEntities = () => {
    entities.forEach(entity => {
        try {
            if (entity) {
                props.viewer.entities.remove(entity);
            }
        } catch (error) {
            console.log('清理实体时出错:', error);
        }
    });
    entities = [];
    cameraPoints.value = [];
    analysisResults.value = [];
    highlightedRoutePoints.value = null;
    resetCameraColors();
};

// 获取坐标位置
const getCartesianPosition = (clickPosition) => {
    let cartesian = props.viewer.scene.pickPosition(clickPosition);
    if (!cartesian) {
        const ray = props.viewer.camera.getPickRay(clickPosition);
        if (ray) {
            cartesian = props.viewer.scene.globe.pick(ray, props.viewer.scene);
        }
    }
    if (!cartesian) {
        cartesian = props.viewer.scene.camera.pickEllipsoid(
            clickPosition,
            props.viewer.scene.globe.ellipsoid
        );
    }
    return cartesian;
};

// 改进的摄像头到达时间计算函数，避免数据覆盖
const calculateCameraArrivalTimes = (routePoints, startTime, duration, routeId = 'default') => {
    if (!routePoints.length || !startTime) {
        console.warn('计算到达时间失败：参数不足');
        return;
    }

    try {
        const crimeDateTime = new Date(startTime);
        if (isNaN(crimeDateTime.getTime())) {
            console.warn('计算到达时间失败：无效的开始时间');
            return;
        }

        const coordinates = extractValidCoordinates(routePoints);
        if (coordinates.length < 2) {
            console.warn('计算到达时间失败：有效坐标点不足');
            return;
        }

        console.log(`计算路径 ${routeId} 的摄像头时间，坐标点数:`, coordinates.length);

        const lineString = turf.lineString(coordinates);
        const buffer = turf.buffer(lineString, 0.02, { units: 'kilometers' });

        // 计算路径总长度
        const totalDistance = turf.length(lineString, { units: 'kilometers' });
        const avgSpeed = Math.max(totalDistance / (duration / 3600), 0.1);

        console.log(`路径 ${routeId} - 总长度: ${totalDistance.toFixed(3)} km, 平均速度: ${avgSpeed.toFixed(2)} km/h`);

        let processedCount = 0;
        let successCount = 0;
        let inBufferCount = 0;

        cameraPoints.value.forEach(camera => {
            processedCount++;
            try {
                if (typeof camera.longitude === 'number' && typeof camera.latitude === 'number' &&
                    !isNaN(camera.longitude) && !isNaN(camera.latitude) &&
                    isFinite(camera.longitude) && isFinite(camera.latitude) &&
                    camera.longitude >= -180 && camera.longitude <= 180 &&
                    camera.latitude >= -90 && camera.latitude <= 90) {
                    
                    const pointFeature = turf.point([camera.longitude, camera.latitude]);
                    
                    if (turf.booleanPointInPolygon(pointFeature, buffer)) {
                        inBufferCount++;
                        
                        // 计算摄像头到路径起点的距离
                        const startPoint = turf.point(coordinates[0]);
                        const distanceFromStart = turf.distance(pointFeature, startPoint, { units: 'kilometers' });
                        
                        // 基于距离比例计算到达时间
                        let distanceRatio = Math.min(distanceFromStart / totalDistance, 1.0);
                        
                        // 考虑目击点对时间的影响
                        if (witnessPoints.value.length > 0) {
                            let adjustedRatio = distanceRatio;
                            
                            witnessPoints.value.forEach((witness, index) => {
                                const witnessPoint = turf.point([witness.longitude, witness.latitude]);
                                const distanceToWitness = turf.distance(pointFeature, witnessPoint, { units: 'kilometers' });
                                
                                // 如果摄像头距离目击点很近（小于50米），调整时间
                                if (distanceToWitness < 0.05) {
                                    // 根据目击点在路径中的位置调整时间
                                    const witnessToStart = turf.distance(witnessPoint, startPoint, { units: 'kilometers' });
                                    const witnessRatio = Math.min(witnessToStart / totalDistance, 1.0);
                                    
                                    // 如果目击时间已设置，使用目击时间
                                    if (witness.time) {
                                        try {
                                            const witnessDateTime = new Date(`${crimeDateTime.toDateString()} ${witness.time}`);
                                            if (!isNaN(witnessDateTime.getTime())) {
                                                const timeDiff = witnessDateTime.getTime() - crimeDateTime.getTime();
                                                if (timeDiff > 0) {
                                                    // 使用目击时间作为基准
                                                    adjustedRatio = timeDiff / (duration * 1000);
                                                    console.log(`摄像头 ${camera.id} 受目击点 ${index + 1} 影响，调整时间比例: ${adjustedRatio.toFixed(3)}`);
                                                }
                                            }
                                        } catch (timeError) {
                                            console.warn(`解析目击时间失败:`, timeError);
                                        }
                                    } else {
                                        // 使用位置比例
                                        adjustedRatio = witnessRatio;
                                    }
                                }
                            });
                            
                            distanceRatio = adjustedRatio;
                        }
                        
                        const timeToReach = distanceRatio * duration; // 秒
                        const arrivalTime = new Date(crimeDateTime.getTime() + timeToReach * 1000);
                        
                        // 为每个路径存储独立的时间数据，避免覆盖
                        if (!camera.routeTimes) {
                            camera.routeTimes = {};
                        }
                        camera.routeTimes[routeId] = arrivalTime;
                        
                        // 默认使用第一个计算的时间作为显示时间
                        if (!camera.arrivalTime) {
                            camera.arrivalTime = arrivalTime;
                        }
                        
                        successCount++;
                        console.log(`摄像头 ${camera.id} 路径 ${routeId} 到达时间: ${arrivalTime.toLocaleString()}`);
                    } else {
                        // 如果不在当前路径缓冲区内，清除该路径的时间数据
                        if (camera.routeTimes && camera.routeTimes[routeId]) {
                            delete camera.routeTimes[routeId];
                        }
                    }
                } else {
                    console.warn(`摄像头 ${camera.id} 坐标无效`);
                }
            } catch (error) {
                console.warn(`计算摄像头 ${camera.id} 到达时间失败:`, error);
            }
        });

        // 更新摄像头实体的数据
        const cameraEntities = entities.filter(e => e._isCameraEntity);
        cameraEntities.forEach(entity => {
            const cameraData = entity._cameraData;
            if (cameraData) {
                const updatedCamera = cameraPoints.value.find(c => 
                    c.id === cameraData.id && 
                    Math.abs(c.longitude - cameraData.longitude) < 0.000001 &&
                    Math.abs(c.latitude - cameraData.latitude) < 0.000001
                );
                if (updatedCamera) {
                    entity._cameraData = { ...updatedCamera };
                }
            }
        });

        console.log(`路径 ${routeId} 摄像头时间计算完成: ${successCount}/${processedCount} 个摄像头计算成功, ${inBufferCount} 个在缓冲区内`);
    } catch (error) {
        console.error(`计算路径 ${routeId} 摄像头到达时间失败:`, error);
    }
};

// 改进的坐标提取函数，添加更多验证
const extractValidCoordinates = (routePoints) => {
    const coordinates = [];
    let invalidCount = 0;
    
    routePoints.forEach((point, index) => {
        try {
            if (!point) {
                invalidCount++;
                return;
            }
            
            const cartographic = Cesium.Cartographic.fromCartesian(point);
            if (!cartographic) {
                invalidCount++;
                return;
            }
            
            const lon = Cesium.Math.toDegrees(cartographic.longitude);
            const lat = Cesium.Math.toDegrees(cartographic.latitude);
            
            // 更严格的验证
            if (typeof lon === 'number' && typeof lat === 'number' && 
                !isNaN(lon) && !isNaN(lat) && 
                isFinite(lon) && isFinite(lat) &&
                lon >= -180 && lon <= 180 &&
                lat >= -90 && lat <= 90 &&
                Math.abs(lon) < 1000 && Math.abs(lat) < 1000) {
                
                // 四舍五入到合理的精度
                const roundedLon = Math.round(lon * 1000000) / 1000000;
                const roundedLat = Math.round(lat * 1000000) / 1000000;
                
                coordinates.push([roundedLon, roundedLat]);
            } else {
                invalidCount++;
            }
        } catch (error) {
            console.warn(`提取路径点 ${index} 坐标失败:`, error);
            invalidCount++;
        }
    });
    
    console.log(`坐标提取完成: ${coordinates.length} 个有效坐标，${invalidCount} 个无效坐标`);
    
    // 如果前几个坐标有效，打印出来验证
    if (coordinates.length > 0) {
        console.log('前3个坐标示例:', coordinates.slice(0, 3));
    }
    
    return coordinates;
};

// 格式化时间范围，考虑目击时间影响
const formatTimeRange = (arrivalTime) => {
    if (!arrivalTime) return '未知';
    
    const arrivalDate = new Date(arrivalTime);
    let startOffset = 10; // 默认提前10分钟
    let endOffset = 10;   // 默认延后10分钟
    
    // 如果有目击点，调整时间范围
    if (witnessPoints.value.length > 0) {
        // 有目击信息时，可以缩小时间范围
        startOffset = 5;  // 提前5分钟
        endOffset = 5;    // 延后5分钟
        
        // 检查是否有紧邻的目击时间
        let hasNearbyWitness = false;
        witnessPoints.value.forEach(witness => {
            if (witness.time) {
                try {
                    const witnessDateTime = new Date(`${arrivalDate.toDateString()} ${witness.time}`);
                    const timeDiff = Math.abs(arrivalDate.getTime() - witnessDateTime.getTime()) / (1000 * 60); // 分钟
                    
                    if (timeDiff < 10) { // 如果目击时间在10分钟内
                        hasNearbyWitness = true;
                        startOffset = 3;  // 缩小到提前3分钟
                        endOffset = 3;    // 延后3分钟
                    }
                } catch (error) {
                    console.warn('解析目击时间失败:', error);
                }
            }
        });
        
        if (hasNearbyWitness) {
            console.log('检测到附近目击时间，缩小监控调取时间范围');
        }
    }
    
    const startTime = new Date(arrivalDate.getTime() - startOffset * 60 * 1000);
    const endTime = new Date(arrivalDate.getTime() + endOffset * 60 * 1000);
    
    const formatTime = (date) => {
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        return `${hours}:${minutes}`;
    };
    
    return `${formatTime(startTime)} - ${formatTime(endTime)}`;
};

// 强制重置所有摄像头颜色
const forceResetAllCameraColors = () => {
    try {
        const allEntities = props.viewer.entities.values;
        const cameraEntities = allEntities.filter(entity => 
            entity._isCameraEntity && entity.point
        );
        
        cameraEntities.forEach((entity, index) => {
            try {
                delete entity.point.color;
                entity.point.color = Cesium.Color.GREEN;
            } catch (error) {
                console.warn(`重置摄像头 ${index} 颜色失败:`, error);
            }
        });
        
        console.log(`强制重置 ${cameraEntities.length} 个摄像头为绿色`);
        props.viewer.scene.requestRender();
    } catch (error) {
        console.error('强制重置摄像头颜色失败:', error);
    }
};

// 修改高亮摄像头函数，使用强制更新
const highlightRouteCameras = (routePoints) => {
    console.log('调用摄像头高亮函数');
    forceUpdateCameraColors(routePoints);
};

// 修改重置函数
const resetCameraColors = () => {
    console.log('调用摄像头重置函数');
    forceResetAllCameraColors();
};

// 修改显示路线详情函数，正确管理摄像头状态
const showRouteDetail = (gate, probability, distance, duration, cameraCount, routePoints) => {
    selectedRouteGate.value = gate;
    selectedRouteProbability.value = probability;
    selectedRouteDistance.value = distance;
    selectedRouteDuration.value = duration;
    selectedRouteCameraCount.value = cameraCount;
    highlightedRoutePoints.value = routePoints;
    showRouteDetailModal.value = true;
    
    console.log(`显示路线详情: ${gate.name}，路径点数: ${routePoints.length}`);
    
    // 重置所有摄像头的当前显示时间为该路径的时间
    updateCameraDisplayTimes(gate.name);
    
    // 强制更新摄像头颜色（高亮当前路径）
    forceUpdateCameraColors(routePoints);
    
    // 计算并更新当前路径的摄像头到达时间
    if (crimeTime.value && routePoints.length > 0) {
        console.log(`重新计算路径 ${gate.name} 的摄像头到达时间...`);
        calculateCameraArrivalTimes(routePoints, crimeTime.value, duration, gate.name);
    }
};

// 新增函数：更新摄像头显示时间
const updateCameraDisplayTimes = (routeId) => {
    console.log(`更新摄像头显示时间为路径: ${routeId}`);
    
    cameraPoints.value.forEach(camera => {
        if (camera.routeTimes && camera.routeTimes[routeId]) {
            // 如果该摄像头在当前路径上有时间数据，设置为显示时间
            camera.arrivalTime = camera.routeTimes[routeId];
            console.log(`摄像头 ${camera.id} 显示时间更新为: ${camera.arrivalTime.toLocaleString()}`);
        } else {
            // 如果没有时间数据，清除显示时间
            camera.arrivalTime = null;
        }
    });
    
    // 更新实体数据
    const cameraEntities = entities.filter(e => e._isCameraEntity);
    cameraEntities.forEach(entity => {
        const cameraData = entity._cameraData;
        if (cameraData) {
            const updatedCamera = cameraPoints.value.find(c => 
                c.id === cameraData.id && 
                Math.abs(c.longitude - cameraData.longitude) < 0.000001 &&
                Math.abs(c.latitude - cameraData.latitude) < 0.000001
            );
            if (updatedCamera) {
                entity._cameraData = { ...updatedCamera };
            }
        }
    });
};

// 修改关闭路线详情函数
const closeRouteDetail = () => {
    showRouteDetailModal.value = false;
    highlightedRoutePoints.value = null;
    
    // 重置所有摄像头为绿色
    forceResetAllCameraColors();
    
    // 恢复默认时间显示（使用第一条路径的时间）
    if (analysisResults.value.length > 0) {
        updateCameraDisplayTimes(analysisResults.value[0].gate.name);
    }
};

// 修改切换路径可见性函数，支持摄像头高亮切换
const toggleRouteVisibility = (result) => {
    result.visible = !result.visible;
    updateSingleRouteVisibility(result);
    
    // 如果显示路径，同时高亮该路径的摄像头
    if (result.visible && result.routePoints) {
        console.log(`显示路径 ${result.gate.name}，高亮摄像头`);
        updateCameraDisplayTimes(result.gate.name);
        forceUpdateCameraColors(result.routePoints);
    } else {
        console.log(`隐藏路径 ${result.gate.name}，重置摄像头颜色`);
        forceResetAllCameraColors();
        // 如果有其他可见路径，显示第一个可见路径的摄像头
        const visibleRoute = analysisResults.value.find(r => r.visible);
        if (visibleRoute) {
            updateCameraDisplayTimes(visibleRoute.gate.name);
            forceUpdateCameraColors(visibleRoute.routePoints);
        }
    }
};

// 修改完成分析函数，为所有路径计算时间但不重复高亮
const finalizeAnalysisResults = () => {
    console.log('=== 完成分析，处理所有路径的摄像头时间 ===');
    
    // 为每条路径计算独立的摄像头时间
    analysisResults.value.forEach((result, index) => {
        if (result.routePoints && result.routePoints.length > 0 && crimeTime.value) {
            console.log(`计算路径 ${index + 1} (${result.gate.name}) 的摄像头时间`);
            calculateCameraArrivalTimes(result.routePoints, crimeTime.value, result.duration, result.gate.name);
        }
    });
    
    // 默认显示第一条路径的时间和高亮
    if (analysisResults.value.length > 0) {
        const firstRoute = analysisResults.value[0];
        console.log(`默认显示第一条路径 (${firstRoute.gate.name}) 的摄像头时间和高亮`);
        updateCameraDisplayTimes(firstRoute.gate.name);
        if (firstRoute.routePoints) {
            forceUpdateCameraColors(firstRoute.routePoints);
        }
    }
};

// 修改获取摄像头分析描述函数，显示所有路径信息
const getCameraAnalysisDescription = (camera) => {
    let description = '';
    
    if (camera.arrivalTime) {
        description += `当前显示路径中，嫌疑人预计在 ${formatArrivalTime(camera.arrivalTime)} 经过此摄像头。\n\n`;
        
        // 显示所有路径的时间信息
        if (camera.routeTimes) {
            description += '📍 所有逃逸路径的到达时间:\n';
            Object.keys(camera.routeTimes).forEach(routeId => {
                const time = camera.routeTimes[routeId];
                description += `• ${routeId}: ${formatArrivalTime(time)}\n`;
            });
            description += '\n';
        }
        
        // 检查是否受目击信息影响
        if (witnessPoints.value.length > 0) {
            description += '🔍 目击信息分析:\n';
            
            witnessPoints.value.forEach((witness, index) => {
                if (witness.time) {
                    description += `• 目击点 ${index + 1} (${witness.time}): ${witness.description || '无描述'}\n`;
                }
            });
            
            description += '\n💡 基于目击信息，建议重点关注相应时间段的监控录像。\n';
        } else {
            description += '⚠️ 无目击信息，时间估算基于路径距离计算，建议适当扩大查看时间范围。\n';
        }
        
        description += `\n🎥 建议调取时间: ${formatTimeRange(camera.arrivalTime)}`;
    } else {
        description += '该摄像头不在当前显示的逃逸路径上。\n\n';
        
        // 检查是否在其他路径上
        if (camera.routeTimes && Object.keys(camera.routeTimes).length > 0) {
            description += '但在以下逃逸路径上:\n';
            Object.keys(camera.routeTimes).forEach(routeId => {
                const time = camera.routeTimes[routeId];
                description += `• ${routeId}: ${formatArrivalTime(time)}\n`;
            });
        }
    }
    
    return description;
};

// 创建自定义校门图标
const createCustomGateIcon = (color, gateName) => {
    const canvas = document.createElement('canvas');
    const size = 80;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    
    // 创建渐变背景
    const gradient = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
    gradient.addColorStop(0, color.toCssColorString());
    gradient.addColorStop(0.7, color.toCssColorString());
    gradient.addColorStop(1, color.brighten(0.3, new Cesium.Color()).toCssColorString());
    
    // 绘制外圈光晕
    ctx.fillStyle = color.withAlpha(0.3).toCssColorString();
    ctx.beginPath();
    ctx.arc(size/2, size/2, size/2 - 2, 0, 2 * Math.PI);
    ctx.fill();
    
    // 绘制主体圆形
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(size/2, size/2, size/2 - 8, 0, 2 * Math.PI);
    ctx.fill();
    
    // 绘制白色边框
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(size/2, size/2, size/2 - 8, 0, 2 * Math.PI);
    ctx.stroke();
    
    // 绘制内部阴影
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(size/2, size/2, size/2 - 12, 0, 2 * Math.PI);
    ctx.stroke();
    
    // 绘制校门图标 - 门的形状
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(size/2 - 16, size/2 - 8, 32, 16);
    
    // 绘制门框
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.strokeRect(size/2 - 16, size/2 - 8, 32, 16);
    
    // 绘制门把手
    ctx.fillStyle = color.toCssColorString();
    ctx.beginPath();
    ctx.arc(size/2 + 10, size/2, 2, 0, 2 * Math.PI);
    ctx.fill();
    
    return canvas.toDataURL();
};

// 创建自定义标记图标
const createCustomMarkerIcon = (type) => {
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 50;
    const ctx = canvas.getContext('2d');
    
    const color = getMarkerColor(type);
    
    // 创建渐变
    const gradient = ctx.createLinearGradient(0, 0, 0, 50);
    gradient.addColorStop(0, color.brighten(0.2, new Cesium.Color()).toCssColorString());
    gradient.addColorStop(1, color.toCssColorString());
    
    // 绘制阴影
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(20, 20, 18, 0, 2 * Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(20, 35);
    ctx.lineTo(10, 25);
    ctx.lineTo(30, 25);
    ctx.closePath();
    ctx.fill();
    
    // 绘制主体标记
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(20, 18, 16, 0, 2 * Math.PI);
    ctx.fill();
    
    // 绘制指针
    ctx.beginPath();
    ctx.moveTo(20, 32);
    ctx.lineTo(8, 22);
    ctx.lineTo(32, 22);
    ctx.closePath();
    ctx.fill();
    
    // 绘制白色边框
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(20, 18, 16, 0, 2 * Math.PI);
    ctx.stroke();
    
    // 绘制指针边框
    ctx.beginPath();
    ctx.moveTo(20, 32);
    ctx.lineTo(8, 22);
    ctx.lineTo(32, 22);
    ctx.closePath();
    ctx.stroke();
    
    // 绘制图标文字
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    const iconText = type === 'start' ? '起' : type === 'witness' ? '目' : '终';
    ctx.fillText(iconText, 20, 18);
    
    return canvas.toDataURL();
};

// 改进的添加标记函数
const addMarker = (type, position, labelText, cameraData = null) => {
    let entityConfig = {
        position: position,
        _type: type,
        _isCameraEntity: type === 'camera'
    };

    if (type === 'camera') {
        entityConfig.point = {
            pixelSize: 12,
            color: new Cesium.ConstantProperty(Cesium.Color.fromCssColorString('#26DE81')), // 更鲜艳的绿色
            outlineColor: new Cesium.ConstantProperty(Cesium.Color.WHITE),
            outlineWidth: 3,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
            scaleByDistance: new Cesium.NearFarScalar(1.0, 1.2, 2000.0, 0.6)
        };
        entityConfig._cameraData = cameraData;
    } else {
        entityConfig.billboard = {
            image: createCustomMarkerIcon(type),
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            scale: 0.9,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
            scaleByDistance: new Cesium.NearFarScalar(1.0, 1.0, 5000.0, 0.6)
        };
        
        entityConfig.label = {
            text: new Cesium.ConstantProperty(labelText),
            font: '14px "Microsoft YaHei", Arial, sans-serif',
            fillColor: Cesium.Color.WHITE,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            outlineWidth: 3,
            outlineColor: Cesium.Color.BLACK,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -55),
            showBackground: true,
            backgroundColor: getMarkerColor(type).withAlpha(0.85),
            backgroundPadding: new Cesium.Cartesian2(10, 6),
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
            scaleByDistance: new Cesium.NearFarScalar(1.0, 1.0, 3000.0, 0.6),
            eyeOffset: new Cesium.Cartesian3(0, 0, -50) // 确保标签在模型上方
        };
    }

    const marker = props.viewer.entities.add(entityConfig);
    entities.push(marker);
    return marker;
};

// 优化摄像头颜色更新
const forceUpdateCameraColors = (routePoints) => {
    console.log('=== 开始强制更新摄像头颜色 ===');
    
    if (!routePoints || !cameraPoints.value.length) {
        console.log('参数检查失败，重置所有摄像头为绿色');
        forceResetAllCameraColors();
        return;
    }
    
    try {
        const coordinates = extractValidCoordinates(routePoints);
        if (coordinates.length < 2) {
            console.warn('坐标点不足，重置所有摄像头为绿色');
            forceResetAllCameraColors();
            return;
        }
        
        console.log(`创建缓冲区，坐标点数: ${coordinates.length}`);
        const lineString = turf.lineString(coordinates);
        const buffer = turf.buffer(lineString, 0.025, { units: 'kilometers' });
        
        // 获取所有摄像头实体
        const allEntities = props.viewer.entities.values;
        const cameraEntities = allEntities.filter(entity => 
            entity._isCameraEntity && entity.point && entity._cameraData
        );
        
        console.log(`找到摄像头实体总数: ${cameraEntities.length}`);
        
        let yellowCount = 0;
        let greenCount = 0;
        let errorCount = 0;
        
        cameraEntities.forEach((entity, index) => {
            try {
                const cameraData = entity._cameraData;
                
                if (!cameraData || 
                    typeof cameraData.longitude !== 'number' || 
                    typeof cameraData.latitude !== 'number' ||
                    isNaN(cameraData.longitude) || isNaN(cameraData.latitude)) {
                    
                    console.warn(`摄像头 ${index} 数据无效:`, cameraData);
                    errorCount++;
                    return;
                }
                
                const pointFeature = turf.point([cameraData.longitude, cameraData.latitude]);
                const isInBuffer = turf.booleanPointInPolygon(pointFeature, buffer);
                
                // 强制删除旧的颜色属性并重新创建
                delete entity.point.color;
                delete entity.point.pixelSize;
                
                if (isInBuffer) {
                    entity.point.color = Cesium.Color.fromCssColorString('#FFD700'); // 金黄色
                    entity.point.pixelSize = 16; // 高亮时增大
                    entity.point.outlineWidth = 4;
                    yellowCount++;
                    console.log(`✓ 摄像头 ${cameraData.id} -> 金黄色`);
                } else {
                    entity.point.color = Cesium.Color.fromCssColorString('#26DE81'); // 鲜艳绿色
                    entity.point.pixelSize = 12; // 正常大小
                    entity.point.outlineWidth = 3;
                    greenCount++;
                }
                
            } catch (error) {
                console.error(`更新摄像头 ${index} 颜色失败:`, error);
                errorCount++;
            }
        });
        
        console.log(`=== 颜色更新完成 ===`);
        console.log(`金黄色摄像头: ${yellowCount} 个`);
        console.log(`绿色摄像头: ${greenCount} 个`);
        console.log(`错误数量: ${errorCount} 个`);
        
        // 强制场景更新
        props.viewer.scene.requestRender();
        
        // 延迟再次更新确保生效
        setTimeout(() => {
            props.viewer.scene.requestRender();
            console.log('延迟渲染完成');
        }, 200);
        
    } catch (error) {
        console.error('强制更新摄像头颜色失败:', error);
        forceResetAllCameraColors();
    }
};

// 获取标记颜色 - 更鲜艳的配色
const getMarkerColor = (type) => {
    switch (type) {
        case 'start':
            return Cesium.Color.fromCssColorString('#FF6B35'); // 橙红色
        case 'witness':
            return Cesium.Color.fromCssColorString('#F7931E'); // 橙色
        case 'end':
            return Cesium.Color.fromCssColorString('#C44569'); // 深粉色
        default:
            return Cesium.Color.fromCssColorString('#2F3542'); // 深灰色
    }
};

// 组件卸载时清理
onUnmounted(() => {
    clearAllEntities();
    cancelPreviousOperation();
    if (cameraHandler) {
        cameraHandler.destroy();
        cameraHandler = null;
    }
});
</script>

<style scoped>
.route-analysis {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 420px;
  max-width: 95vw;
  max-height: 85vh;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border-radius: 12px;
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.3),
    0 0 0 1px rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  overflow: hidden;
  color: white;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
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
  max-height: calc(85vh - 60px);
}

.section {
  margin-bottom: 20px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 10px;
  color: rgba(124, 255, 203, 0.9);
}

.step-label {
  color: rgba(124, 255, 203, 1);
  font-weight: 600;
}

/* 步骤指示器 */
.step-indicator {
  display: flex;
  justify-content: space-between;
  margin-bottom: 15px;
  padding: 12px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.step {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  position: relative;
}

.step:not(:last-child)::after {
  content: '';
  position: absolute;
  top: 15px;
  left: 60%;
  width: 80%;
  height: 2px;
  background: rgba(255, 255, 255, 0.2);
  z-index: 1;
}

.step.completed:not(:last-child)::after {
  background: rgba(124, 255, 203, 0.8);
}

.step-number {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 12px;
  margin-bottom: 5px;
  position: relative;
  z-index: 2;
  transition: all 0.3s ease;
}

.step.active .step-number {
  background: rgba(124, 255, 203, 0.8);
  box-shadow: 0 0 10px rgba(124, 255, 203, 0.5);
}

.step.completed .step-number {
  background: rgba(124, 255, 203, 1);
}

.step-text {
  font-size: 11px;
  text-align: center;
  color: rgba(255, 255, 255, 0.7);
  line-height: 1.2;
}

.step.active .step-text,
.step.completed .step-text {
  color: rgba(124, 255, 203, 1);
  font-weight: 500;
}

/* 状态消息 */
.status-message {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  border-radius: 6px;
  margin-bottom: 15px;
  font-size: 13px;
}

.status-message.success {
  background: rgba(39, 174, 96, 0.2);
  border: 1px solid rgba(39, 174, 96, 0.4);
  color: rgba(125, 255, 188, 1);
}

.status-message.error {
  background: rgba(231, 76, 60, 0.2);
  border: 1px solid rgba(231, 76, 60, 0.4);
  color: rgba(255, 193, 193, 1);
}

.status-message.warning {
  background: rgba(243, 156, 18, 0.2);
  border: 1px solid rgba(243, 156, 18, 0.4);
  color: rgba(255, 235, 159, 1);
}

.status-message.info {
  background: rgba(52, 152, 219, 0.2);
  border: 1px solid rgba(52, 152, 219, 0.4);
  color: rgba(174, 219, 255, 1);
}

.status-icon {
  margin-right: 8px;
  font-weight: bold;
}

.status-text {
  flex: 1;
}

/* 输入组件 */
.input-group {
  margin-bottom: 10px;
}

.import-btn,
.action-btn {
  width: 100%;
  padding: 10px 15px;
  background: linear-gradient(135deg, #4caf50, #2e7d32);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.action-btn.secondary {
  background: linear-gradient(135deg, #2196f3, #1565c0);
}

.import-btn:hover:not(:disabled),
.action-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(76, 175, 80, 0.4);
}

.action-btn.secondary:hover:not(:disabled) {
  box-shadow: 0 4px 12px rgba(33, 150, 243, 0.4);
}

.import-btn:disabled,
.action-btn:disabled {
  background: rgba(255, 255, 255, 0.2);
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.btn-icon {
  font-style: normal;
}

.import-status,
.point-status,
.time-status {
  display: flex;
  align-items: center;
  margin-top: 8px;
  padding: 8px 12px;
  background: rgba(39, 174, 96, 0.2);
  border-radius: 6px;
  font-size: 13px;
  color: rgba(125, 255, 188, 1);
}

.time-input {
  width: 100%;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 6px;
  color: white;
  font-size: 14px;
}

.time-input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.time-input::-webkit-calendar-picker-indicator {
  filter: invert(1);
}

/* 选项组 */
.options-group {
  margin-top: 10px;
}

.option-item {
  margin-bottom: 8px;
}

.option-label {
  display: flex;
  align-items: center;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.9);
  font-size: 14px;
}

.option-checkbox {
  width: 16px;
  height: 16px;
  margin-right: 10px;
  cursor: pointer;
}

.option-text {
  flex: 1;
}

/* 路线选项 */
.route-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.route-option {
  display: flex;
  align-items: center;
}

.route-label {
  display: flex;
  align-items: center;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.9);
  font-size: 14px;
  width: 100%;
}

.route-checkbox {
  width: 16px;
  height: 16px;
  margin-right: 10px;
  cursor: pointer;
}

.route-color {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  margin-right: 10px;
  border: 2px solid rgba(255, 255, 255, 0.3);
}

.route-color.high-prob {
  background-color: #FF4757;
}

.route-color.medium-prob {
  background-color: #5352ED;
}

.route-color.low-prob {
  background-color: #00D2D3;
}

.route-text {
  flex: 1;
}

/* 目击点列表 */
.witness-list {
  margin-top: 10px;
  max-height: 200px;
  overflow-y: auto;
}

.witness-item {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  padding: 10px;
  margin-bottom: 8px;
}

.witness-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 5px;
}

.witness-name {
  font-weight: 500;
  color: rgba(124, 255, 203, 0.9);
}

.remove-btn {
  background: rgba(231, 76, 60, 0.8);
  color: white;
  border: none;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}

.witness-info {
  font-size: 12px;
}

.witness-time {
  color: rgba(255, 255, 255, 0.8);
  margin-bottom: 3px;
}

.witness-desc {
  color: rgba(255, 255, 255, 0.7);
  line-height: 1.3;
}

/* 操作按钮 */
.actions {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.execute-btn {
  flex: 2;
  padding: 12px;
  background: linear-gradient(135deg, #4caf50, #2e7d32);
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

.execute-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(76, 175, 80, 0.4);
}

.execute-btn:disabled {
  background: rgba(255, 255, 255, 0.2);
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.clear-btn {
  flex: 1;
  padding: 12px;
  background: rgba(255, 255, 255, 0.1);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
}

.clear-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.2);
}

.clear-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.loading-btn-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.loading-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid transparent;
  border-top: 2px solid white;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

/* 分析结果 */
.analysis-result {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
}

.result-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 10px;
  color: rgba(124, 255, 203, 0.9);
}

.result-content {
  max-height: 300px;
  overflow-y: auto;
}

.result-item {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  margin-bottom: 8px;
  overflow: hidden;
}

.result-header {
  display: flex;
  align-items: center;
  padding: 10px;
  cursor: pointer;
  transition: background 0.2s;
}

.result-header:hover {
  background: rgba(255, 255, 255, 0.05);
}

.route-indicator {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  margin-right: 10px;
  border: 2px solid rgba(255, 255, 255, 0.3);
}

.result-info {
  flex: 1;
}

.gate-name {
  font-weight: 500;
  margin-bottom: 2px;
}

.probability {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.expand-icon {
  color: rgba(255, 255, 255, 0.6);
  margin-left: 5px;
}

.result-details {
  padding: 10px;
  background: rgba(0, 0, 0, 0.2);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.detail-line {
  display: flex;
  justify-content: space-between;
  margin-bottom: 5px;
  font-size: 13px;
}

.detail-label {
  color: rgba(255, 255, 255, 0.7);
}

.detail-value {
  color: rgba(255, 255, 255, 0.9);
  font-weight: 500;
}

.detail-btn {
  width: 100%;
  padding: 8px;
  background: linear-gradient(135deg, #2196f3, #1565c0);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  margin-top: 8px;
  transition: all 0.2s;
}

.detail-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(33, 150, 243, 0.4);
}

/* 要求提示 */
.requirements-hint {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 12px;
  margin-top: 15px;
}

.hint-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 8px;
  color: rgba(124, 255, 203, 0.9);
}

.hint-list {
  margin: 0;
  padding-left: 20px;
}

.hint-list li {
  margin-bottom: 5px;
  color: rgba(255, 255, 255, 0.7);
  font-size: 13px;
}

.hint-list li.completed {
  color: rgba(124, 255, 203, 1);
  font-weight: 500;
}

/* 模态弹窗 */
.modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 10000;
  backdrop-filter: blur(5px);
}

.modal-content {
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.95), rgba(25, 26, 38, 0.95));
  border-radius: 12px;
  width: 450px;
  max-width: 95vw;
  max-height: 90vh;
  overflow: hidden;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  color: white;
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.modal-content.large {
  width: 600px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.modal-header h3 {
  margin: 0;
  font-size: 16px;
  color: rgba(124, 255, 203, 0.9);
}

.modal-close {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  font-size: 20px;
  cursor: pointer;
  padding: 5px;
  transition: color 0.2s;
}

.modal-close:hover {
  color: white;
}

.modal-body {
  padding: 20px;
  max-height: 60vh;
  overflow-y: auto;
}

.form-group {
  margin-bottom: 15px;
}

.form-group label {
  display: block;
  margin-bottom: 5px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.9);
}

.modal-input,
.modal-textarea {
  width: 100%;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 6px;
  color: white;
  font-size: 14px;
  box-sizing: border-box;
}

.modal-input::-webkit-calendar-picker-indicator {
  filter: invert(1);
}

.modal-textarea {
  height: 80px;
  resize: vertical;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 20px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.modal-btn {
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s;
}

.modal-btn.cancel {
  background: rgba(255, 255, 255, 0.1);
  color: white;
}

.modal-btn.confirm {
  background: linear-gradient(135deg, #4caf50, #2e7d32);
  color: white;
}

.modal-btn:hover {
  transform: translateY(-1px);
}

.route-summary {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 15px;
  margin-bottom: 20px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  padding: 12px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.summary-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-bottom: 5px;
}

.summary-value {
  font-size: 16px;
  font-weight: 600;
  color: rgba(124, 255, 203, 1);
}

.route-description {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  padding: 15px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.route-description h4 {
  margin: 0 0 10px 0;
  color: rgba(124, 255, 203, 0.9);
  font-size: 14px;
}

.camera-info {
  padding: 15px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
  padding: 8px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.info-label {
  color: rgba(255, 255, 255, 0.7);
  font-weight: 500;
}

.info-value {
  color: rgba(255, 255, 255, 0.9);
}

.arrival-time {
  font-family: 'Courier New', monospace;
  background: rgba(124, 255, 203, 0.2);
  padding: 5px 8px;
  border-radius: 4px;
  color: rgba(124, 255, 203, 1);
}

.time-range {
  background: rgba(39, 174, 96, 0.2);
  border: 1px solid rgba(39, 174, 96, 0.4);
  border-radius: 6px;
  padding: 10px;
  margin-top: 10px;
  color: rgba(125, 255, 188, 1);
  font-size: 13px;
}

.no-arrival-time {
  color: rgba(255, 193, 193, 1);
  background: rgba(231, 76, 60, 0.2);
  border: 1px solid rgba(231, 76, 60, 0.4);
  border-radius: 6px;
  padding: 10px;
  text-align: center;
  font-style: italic;
}

/* 滚动条样式 */
.panel-content::-webkit-scrollbar,
.result-content::-webkit-scrollbar,
.witness-list::-webkit-scrollbar,
.modal-body::-webkit-scrollbar {
  width: 6px;
}

.panel-content::-webkit-scrollbar-track,
.result-content::-webkit-scrollbar-track,
.witness-list::-webkit-scrollbar-track,
.modal-body::-webkit-scrollbar-track {
  background: rgba(30, 31, 48, 0.5);
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb,
.result-content::-webkit-scrollbar-thumb,
.witness-list::-webkit-scrollbar-thumb,
.modal-body::-webkit-scrollbar-thumb {
  background-color: rgba(124, 255, 203, 0.3);
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb:hover,
.result-content::-webkit-scrollbar-thumb:hover,
.witness-list::-webkit-scrollbar-thumb:hover,
.modal-body::-webkit-scrollbar-thumb:hover {
  background-color: rgba(124, 255, 203, 0.5);
}

@media (max-width: 500px) {
  .route-analysis {
    width: 90vw;
    left: 5vw;
    right: 5vw;
  }
  
  .modal-content {
    width: 90vw;
  }
  
  .route-summary {
    grid-template-columns: 1fr;
  }
}
</style>
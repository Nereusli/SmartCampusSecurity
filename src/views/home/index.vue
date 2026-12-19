<template>
  <div class="security-dashboard">
    <!-- 顶部标题栏 -->
    <header class="dashboard-header">
      <div class="header-left">
        <div class="logo">
          <div class="logo-icon">
            <i class="fas fa-shield-alt"></i>
          </div>
          <div class="logo-text">
            <h1>智慧校园安防系统</h1>
            <span>Smart Campus Security System</span>
          </div>
        </div>
      </div>
      <div class="header-center">
        <div class="status-info">
          <div class="status-item">
            <span class="status-dot online"></span>
            <span>系统正常</span>
          </div>
          <div class="status-item">
            <span class="status-dot"></span>
            <span>{{ dashboardData.onlineCameras }}/{{ dashboardData.totalCameras }} 摄像头在线</span>
          </div>
        </div>
      </div>
      <div class="header-right">
        <div class="datetime">{{ currentTime }}</div>
        <div class="weather">
          <i class="fas fa-sun"></i>
          <span>晴 24°C</span>
        </div>
      </div>
    </header>

    <div class="dashboard-body">
      <!-- 左侧控制面板 -->
      <aside class="left-panel">
        <!-- 校园概览 -->
        <div class="panel-section">
          <div class="section-header">
            <i class="fas fa-users"></i>
            <span>校园概览</span>
          </div>
          <div class="overview-stats">
            <div class="stat-item">
              <div class="stat-value">{{ dashboardData.totalPeople.toLocaleString() }}</div>
              <div class="stat-label">在校人数</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{{ dashboardData.totalVehicles }}</div>
              <div class="stat-label">校内车辆</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{{ dashboardData.securityLevel }}</div>
              <div class="stat-label">安全等级</div>
            </div>
          </div>
        </div>

        <!-- 摄像头列表 -->
        <div class="panel-section">
          <div class="section-header">
            <i class="fas fa-video"></i>
            <span>监控点位</span>
            <div class="section-controls">
              <button class="ctrl-btn" :class="{ active: showAllCameras }" @click="toggleAllCameras">
                <i class="fas fa-eye"></i>
              </button>
            </div>
          </div>
          <div class="camera-list">
            <div 
              class="camera-item" 
              v-for="camera in filteredCameras" 
              :key="camera.id"
              :class="{ active: selectedCamera?.id === camera.id, offline: !camera.online }"
              @click="selectCamera(camera)"
            >
              <div class="camera-icon">
                <i class="fas fa-video"></i>
                <span class="camera-status" :class="camera.online ? 'online' : 'offline'"></span>
              </div>
              <div class="camera-info">
                <div class="camera-name">{{ camera.name }}</div>
                <div class="camera-location">{{ camera.location }}</div>
              </div>
              <div class="camera-actions">
                <button class="action-btn" title="查看视频">
                  <i class="fas fa-play"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <!-- 中央地图区域 -->
      <main class="map-container">
        <div class="map-header">
          <div class="map-info">
            <span>智慧校园地图</span>
          </div>
        </div>
        
        <!-- 地图区域（上半部分） -->
        <div class="cesium-container">
          <div class="cesium-placeholder">
            <div class="map-overlay">
              <div class="campus-map">
                <div class="building" v-for="building in buildings" :key="building.id" 
                     :style="{ left: building.x + '%', top: building.y + '%' }"
                     @click="selectBuilding(building)">
                  <div class="building-icon">
                    <i :class="building.icon"></i>
                  </div>
                  <div class="building-label">{{ building.name }}</div>
                </div>
                
                <div class="camera-marker" v-for="camera in filteredCameras" :key="'marker-' + camera.id"
                     :style="{ left: camera.x + '%', top: camera.y + '%' }"
                     :class="{ active: selectedCamera?.id === camera.id, offline: !camera.online }"
                     @click="selectCamera(camera)">
                  <div class="marker-pulse" v-if="camera.online"></div>
                  <i class="fas fa-video"></i>
                </div>
                
                <div class="alert-marker" v-for="alert in activeAlerts" :key="'alert-' + alert.id"
                     :style="{ left: alert.x + '%', top: alert.y + '%' }"
                     @click="selectAlert(alert)">
                  <div class="alert-pulse"></div>
                  <i class="fas fa-exclamation-triangle"></i>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 图片轮播区域（下半部分） -->
        <div class="carousel-container">
          <div class="carousel-main">
            <!-- 主图片显示区域 -->
            <div class="carousel-display">
              <div class="carousel-image-wrapper">
                <img 
                  :src="carouselImages[currentImageIndex].url"
                  :alt="carouselImages[currentImageIndex].title"
                  class="carousel-image"
                />
                
                <!-- 图片信息覆盖层 -->
                <div class="carousel-overlay">
                  <div class="carousel-title">{{ carouselImages[currentImageIndex].title }}</div>
                  <div class="carousel-description">{{ carouselImages[currentImageIndex].description }}</div>
                  <div class="carousel-meta">
                    <span>{{ carouselImages[currentImageIndex].camera }}</span>
                    <span>{{ carouselImages[currentImageIndex].time }}</span>
                  </div>
                </div>
                
                <!-- 左右切换按钮 -->
                <button class="carousel-btn carousel-btn-prev" @click="prevImage">
                  <i class="fas fa-chevron-left"></i>
                </button>
                <button class="carousel-btn carousel-btn-next" @click="nextImage">
                  <i class="fas fa-chevron-right"></i>
                </button>
              </div>
            </div>
            
            <!-- 控制面板 -->
            <div class="carousel-controls">
              <!-- 控制按钮 -->
              <div class="carousel-header">
                <div class="carousel-header-title">摄像头分析结果</div>
                <div class="carousel-header-actions">
                  <button 
                    class="carousel-play-btn"
                    :class="{ playing: isPlaying }"
                    @click="togglePlayPause"
                  >
                    <i :class="`fas ${isPlaying ? 'fa-pause' : 'fa-play'}`"></i>
                  </button>
                </div>
              </div>
              
              <!-- 缩略图网格 -->
              <div class="carousel-thumbnails">
                <div 
                  v-for="(image, index) in carouselImages" 
                  :key="image.id"
                  class="thumbnail-item"
                  :class="{ active: index === currentImageIndex }"
                  @click="goToImage(index)"
                >
                  <img 
                    :src="image.url"
                    :alt="image.title"
                    class="thumbnail-image"
                  />
                  <div class="thumbnail-overlay">
                    <div class="thumbnail-title">{{ image.title }}</div>
                    <div class="thumbnail-time">{{ image.time.split(' ')[1] }}</div>
                  </div>
                  <div v-if="index === currentImageIndex" class="thumbnail-indicator"></div>
                </div>
              </div>
              
              <!-- 进度指示器 -->
              <div class="carousel-indicators">
                <button
                  v-for="(_, index) in carouselImages"
                  :key="index"
                  class="carousel-indicator"
                  :class="{ active: index === currentImageIndex }"
                  @click="goToImage(index)"
                ></button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <!-- 右侧面板 -->
      <aside class="right-panel">
        <div class="panel-tabs">
          <button 
            v-for="tab in tabs" 
            :key="tab.id"
            :class="{ active: activeTab === tab.id }"
            @click="activeTab = tab.id"
          >
            <i :class="tab.icon"></i>
            {{ tab.label }}
          </button>
        </div>

        <div class="panel-content">
          <!-- AI分析 -->
          <div v-if="activeTab === 'ai'" class="tab-content">
            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-eye"></i>
                <span>人脸识别</span>
              </div>
              <div class="stats-grid">
                <div class="stat-card">
                  <div class="stat-number">{{ aiAnalysis.faceRecognition.todayCount }}</div>
                  <div class="stat-text">今日识别</div>
                </div>
                <div class="stat-card">
                  <div class="stat-number yellow">{{ aiAnalysis.faceRecognition.unknownFaces }}</div>
                  <div class="stat-text">陌生面孔</div>
                </div>
                <div class="stat-card">
                  <div class="stat-number green">{{ aiAnalysis.faceRecognition.blacklistAlerts }}</div>
                  <div class="stat-text">黑名单</div>
                </div>
              </div>
            </div>

            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-running"></i>
                <span>行为分析</span>
              </div>
              <div class="stats-list">
                <div class="stat-item">
                  <span>人群聚集</span>
                  <span class="yellow">{{ aiAnalysis.behaviorAnalysis.crowdGathering }}</span>
                </div>
                <div class="stat-item">
                  <span>异常行为</span>
                  <span class="red">{{ aiAnalysis.behaviorAnalysis.abnormalBehavior }}</span>
                </div>
                <div class="stat-item">
                  <span>摔倒检测</span>
                  <span class="green">{{ aiAnalysis.behaviorAnalysis.fallDetection }}</span>
                </div>
                <div class="stat-item">
                  <span>打架检测</span>
                  <span class="green">{{ aiAnalysis.behaviorAnalysis.fightDetection }}</span>
                </div>
              </div>
            </div>

            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-car"></i>
                <span>车辆分析</span>
              </div>
              <div class="stats-grid">
                <div class="stat-card">
                  <div class="stat-number">{{ aiAnalysis.vehicleAnalysis.licenseRecognition }}</div>
                  <div class="stat-text">牌照识别</div>
                </div>
                <div class="stat-card">
                  <div class="stat-number red">{{ aiAnalysis.vehicleAnalysis.illegalParking }}</div>
                  <div class="stat-text">违规停车</div>
                </div>
              </div>
            </div>

            <div class="panel-section alert-section">
              <div class="section-header">
                <i class="fas fa-exclamation-triangle"></i>
                <span>安全告警</span>
                <div class="alert-count">{{ alerts.length }}</div>
              </div>
              <div class="alert-list">
                <div
                  class="alert-item"
                  v-for="alert in alerts.slice(0, 5)"
                  :key="alert.id"
                  :class="alert.level"
                >
                  <div class="alert-icon">
                    <i :class="getAlertIcon(alert.type)"></i>
                  </div>
                  <div class="alert-content">
                    <div class="alert-title">{{ alert.message }}</div>
                    <div class="alert-detail">{{ alert.location }}</div>
                    <div class="alert-time">{{ alert.time }}</div>
                  </div>
                  <div class="alert-actions">
                    <button class="action-btn" title="处理" @click="handleAlert(alert)">
                      <i class="fas fa-check"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 可视域分析 -->
          <div v-if="activeTab === 'viewshed'" class="tab-content">
            <!-- 核心指标概览 -->
            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-tachometer-alt"></i>
                <span>核心指标</span>
              </div>
              <div class="overview-stats">
                <div class="stat-item">
                  <div class="stat-value" style="color:#ff6b6b;">{{ viewshedAnalysis.coverage.coverageRatio }}%</div>
                  <div class="stat-label">覆盖率</div>
                </div>
                <div class="stat-item">
                  <div class="stat-value" style="color:#ffaa00;">{{ viewshedAnalysis.overlap.overlapRatio }}%</div>
                  <div class="stat-label">重叠率</div>
                </div>
                <div class="stat-item">
                  <div class="stat-value" style="color:#00ff88;">{{ viewshedAnalysis.basic.totalCameras }}</div>
                  <div class="stat-label">设备总数</div>
                </div>
              </div>
            </div>

            <!-- 设备类型分布图 -->
            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-chart-pie"></i>
                <span>设备类型分布</span>
              </div>
              <div style="height: 240px;">
                <canvas ref="cameraTypeChart" style="width: 100%; height: 100%;"></canvas>
              </div>
            </div>

            <!-- 覆盖效果对比 -->
            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-chart-bar"></i>
                <span>覆盖效果分析</span>
              </div>
              <div style="height: 240px;">
                <canvas ref="coverageChart" style="width: 100%; height: 100%;"></canvas>
              </div>
            </div>
          </div>

          <!-- 校园服务 -->
          <div v-if="activeTab === 'service'" class="tab-content">
            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-utensils"></i>
                <span>食堂状况</span>
              </div>
              <div class="stats-list">
                <div class="stat-item" v-for="dining in serviceData.dining" :key="dining.name">
                  <span>{{ dining.name }}</span>
                  <div class="progress-container">
                    <div class="progress-bar">
                      <div :class="getUsageColor(dining.usage)" :style="{ width: dining.usage + '%' }"></div>
                    </div>
                    <span class="progress-value">{{ dining.queue }}人</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-book"></i>
                <span>图书馆</span>
              </div>
              <div class="stats-grid">
                <div class="stat-card">
                  <div class="stat-number">{{ serviceData.library.occupiedSeats }}</div>
                  <div class="stat-text">已占用</div>
                </div>
                <div class="stat-card">
                  <div class="stat-number green">{{ serviceData.library.availableSeats }}</div>
                  <div class="stat-text">可用座位</div>
                </div>
              </div>
            </div>

            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-car"></i>
                <span>停车状况</span>
              </div>
              <div class="stats-list">
                <div class="stat-item" v-for="parking in serviceData.parking" :key="parking.name">
                  <span>{{ parking.name }}</span>
                  <span :class="getParkingColor(parking.available)">{{ parking.available }}余位</span>
                </div>
              </div>
            </div>

            <div class="panel-section">
              <div class="section-header">
                <i class="fas fa-bus"></i>
                <span>校园巴士</span>
              </div>
              <div class="stats-list">
                <div class="stat-item" v-for="bus in serviceData.shuttle" :key="bus.id">
                  <span>{{ bus.route }}</span>
                  <span class="green">{{ bus.eta }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import VChart from 'vue-echarts'
import * as echarts from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { Chart } from 'chart.js/auto'

echarts.use([TooltipComponent, GridComponent, LegendComponent, BarChart, LineChart])

// 时间显示
const currentTime = ref('')
const updateTime = () => {
  const now = new Date()
  currentTime.value = now.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

// 基础数据
const dashboardData = ref({
  totalPeople: 8247,
  totalVehicles: 312,
  onlineCameras: 146,
  totalCameras: 150,
  securityLevel: '正常',
  aiAlerts: 3,
  predictions: 5
})

// 摄像头数据
const cameras = ref([
  { id: 1, name: '主门岗', location: '学校正门', online: true, x: 45, y: 85, type: 'entrance' },
  { id: 2, name: '教学楼A栋', location: '1号教学楼', online: true, x: 30, y: 40, type: 'building' },
  { id: 3, name: '图书馆', location: '图书馆大厅', online: true, x: 70, y: 30, type: 'library' },
  { id: 4, name: '学生宿舍', location: '宿舍区域', online: false, x: 80, y: 70, type: 'dormitory' },
  { id: 5, name: '食堂监控', location: '学生食堂', online: true, x: 20, y: 60, type: 'dining' },
  { id: 6, name: '操场监控', location: '运动场地', online: true, x: 60, y: 75, type: 'sports' },
])

const selectedCamera = ref(null)
const showAllCameras = ref(true)

// 建筑物数据
const buildings = ref([
  { id: 1, name: '教学楼A', icon: 'fas fa-building', x: 30, y: 40 },
  { id: 2, name: '图书馆', icon: 'fas fa-book', x: 70, y: 30 },
  { id: 3, name: '学生宿舍', icon: 'fas fa-home', x: 80, y: 70 },
  { id: 4, name: '学生食堂', icon: 'fas fa-utensils', x: 20, y: 60 },
  { id: 5, name: '体育馆', icon: 'fas fa-dumbbell', x: 60, y: 75 },
  { id: 6, name: '主门', icon: 'fas fa-flask', x: 45, y: 85 },
])

// 📸 新增：图片轮播数据
const carouselImages = ref([
  {
    id: 1,
    url: '/image/01_overlap_count_standard.jpg',
    title: '摄像头重叠数量图',
    description: '',
    time: '',
    camera: ''
  },
  {
    id: 2,
    url: '/image/02_coverage_binary_standard.jpg',
    title: '摄像头覆盖区域图',
    description: '',
    time: '',
    camera: ''
  },
  {
    id: 3,
    url: '/image/03_overlap_levels_standard.jpg',
    title: '摄像头重叠级别分布图',
    description: '',
    time: '',
    camera: ''
  },
  {
    id: 4,
    url: '/image/04_overlap_count_with_dsm.jpg',
    title: '摄像头覆盖重叠分析',
    description: '',
    time: '',
    camera: ''
  },
  {
    id: 5,
    url: '/image/05_coverage_binary_with_dsm.jpg',
    title: '摄像头覆盖区域分析',
    description: '',
    time: '',
    camera: ''
  },
  {
    id: 6,
    url: '/image/06_overlap_levels_with_dsm.jpg',
    title: '摄像头重叠级别分布',
    description: '',
    time: '',
    camera: ''
  }
])

// 📸 新增：轮播控制变量
const currentImageIndex = ref(0)
const isPlaying = ref(true)

// AI分析数据
const aiAnalysis = ref({
  faceRecognition: {
    todayCount: 1247,
    unknownFaces: 23,
    blacklistAlerts: 0
  },
  behaviorAnalysis: {
    crowdGathering: 3,
    abnormalBehavior: 1,
    fallDetection: 0,
    fightDetection: 0
  },
  vehicleAnalysis: {
    licenseRecognition: 356,
    illegalParking: 5,
    speedViolation: 2,
    unknownVehicles: 12
  }
})

// 可视域分析数据
const viewshedAnalysis = ref({
  basic: {
    totalCameras: 150,
    omnidirectionalCameras: 56,
    directionalCameras: 94,
    onlineCameras: 150,
    successfulTasks: 187,
    failedTasks: 0
  },
  coverage: {
    totalArea: 484682.55,
    coveredArea: 142856.38 ,
    coverageRatio: 29.47,
    totalPixels: 2152020,
    coveredPixels: 645600,
    uncoveredArea: 1057735.20
  },
  overlap: {
    overlappedArea: 56404.78,
    overlapRatio: 39.34,
    maxOverlap: 9,
    meanOverlap: 0.193,
    overlapRange: '0-9'
  },
  technical: {
    pixelResolution: 0.47,
    viewingDistance: 55,
    observerHeight: 5.0,
    processingTime: 5.76,
    dsmSize: '2180×2449',
    totalTasks: 187,
    memoryUsage: '20.4 MB'
  },
  metadata: {
    analysisTime: '2025-06-16 09:50:05',
    analyst: 'DrAdmireZ',
    version: '6图输出摄像头分析系统',
    support360: true,
    outputFiles: 9
  }
})

// 校园服务数据
const serviceData = ref({
  dining: [
    { name: '学一食堂', queue: 23, capacity: 200, usage: 85 },
    { name: '学二食堂', queue: 15, capacity: 150, usage: 60 },
    { name: '教工食堂', queue: 8, capacity: 80, usage: 40 }
  ],
  library: {
    totalSeats: 1200,
    occupiedSeats: 892,
    reservedSeats: 156,
    availableSeats: 152
  },
  parking: [
    { name: '地下停车场', total: 150, occupied: 128, available: 22 },
    { name: '教学区停车场', total: 80, occupied: 65, available: 15 },
    { name: '宿舍区停车场', total: 100, occupied: 78, available: 22 }
  ],
  shuttle: [
    { id: 1, route: '南望山-未来城', eta: '23分钟' },
    { id: 2, route: '未来城-南望山', eta: '15分钟' }
  ]
})

// 告警数据
const alerts = ref([])
const activeAlerts = computed(() => alerts.value.slice(0, 3))

// 标签页
const tabs = ref([
  { id: 'ai', label: 'AI分析', icon: 'fas fa-brain' },
  { id: 'viewshed', label: '可视域分析', icon: 'fas fa-eye' },
  { id: 'service', label: '校园服务', icon: 'fas fa-running' }
])
const activeTab = ref('ai')

// 计算属性
const filteredCameras = computed(() => {
  return showAllCameras.value ? cameras.value : cameras.value.filter(c => c.online)
})

// 📸 新增：图片轮播控制方法
const nextImage = () => {
  currentImageIndex.value = (currentImageIndex.value + 1) % carouselImages.value.length
}

const prevImage = () => {
  currentImageIndex.value = (currentImageIndex.value - 1 + carouselImages.value.length) % carouselImages.value.length
}

const goToImage = (index) => {
  currentImageIndex.value = index
}

const togglePlayPause = () => {
  isPlaying.value = !isPlaying.value
}

// 原有方法
const selectCamera = (camera) => {
  selectedCamera.value = camera
}

const toggleAllCameras = () => {
  showAllCameras.value = !showAllCameras.value
}

const selectBuilding = (building) => {
  console.log('Selected building:', building)
}

const selectAlert = (alert) => {
  console.log('Selected alert:', alert)
}

const handleAlert = (alert) => {
  alerts.value = alerts.value.filter(a => a.id !== alert.id)
}

const getAlertIcon = (type) => {
  const icons = {
    ai: 'fas fa-brain',
    system: 'fas fa-exclamation-circle',
  }
  return icons[type] || 'fas fa-exclamation'
}

const getUsageColor = (usage) => {
  if (usage >= 80) return 'bg-red'
  if (usage >= 60) return 'bg-yellow'
  return 'bg-green'
}

const getParkingColor = (available) => {
  if (available > 10) return 'green'
  if (available > 5) return 'yellow'
  return 'red'
}

// 实时告警模拟
const messages = [
  '检测到异常行为',
  '发现可疑人员',
  '设备温度异常',
  '门禁未关闭',
  '烟雾报警触发'
]

const locations = [
  '教学楼A栋',
  '教学楼B栋',
  '图书馆',
  '实验楼',
  '宿舍区'
]

const addAlert = () => {
  if (Math.random() > 0.95) {
    const newAlert = {
      id: Date.now() + Math.floor(Math.random() * 10000),
      type: Math.random() > 0.5 ? 'ai' : 'system',
      level: ['low', 'medium', 'high'][Math.floor(Math.random() * 3)],
      message: messages[Math.floor(Math.random() * messages.length)],
      location: locations[Math.floor(Math.random() * locations.length)],
      time: new Date().toLocaleTimeString(),
      x: 30 + Math.random() * 20,
      y: 40 + Math.random() * 15
    }
    alerts.value = [newAlert, ...alerts.value.slice(0, 9)]
  }
}

// 图表相关
const cameraTypeChart = ref(null)
const coverageChart = ref(null)

function createCharts() {
  // 设备类型分布饼图
  if (cameraTypeChart.value) {
    new Chart(cameraTypeChart.value.getContext('2d'), {
      type: 'pie',
      data: {
        labels: ['全景摄像头', '方向性摄像头'],
        datasets: [{
          data: [
            viewshedAnalysis.value.basic.omnidirectionalCameras,
            viewshedAnalysis.value.basic.directionalCameras
          ],
          backgroundColor: ['#00d4ff', '#ffaa00']
        }]
      },
      options: {
        plugins: {
          legend: {
            display: true,
            position: 'bottom',
            align: 'center',
            labels: {
              color: '#fff',
              boxWidth: 18,
              padding: 20
            }
          }
        }
      }
    })
  }

  // 覆盖效果对比柱状图
  if (coverageChart.value) {
    new Chart(coverageChart.value.getContext('2d'), {
      type: 'bar',
      data: {
        labels: ['总像素', '已覆盖像素'],
        datasets: [{
          label: '像素数',
          data: [
            viewshedAnalysis.value.coverage.totalPixels,
            viewshedAnalysis.value.coverage.coveredPixels
          ],
          backgroundColor: ['#00d4ff', '#00ff88']
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: '#fff' } },
          y: { ticks: { color: '#fff' } }
        }
      }
    })
  }
}

let timer = null
let alertTimer = null
let carouselTimer = null // 📸 新增：轮播定时器

onMounted(() => {
  updateTime()
  timer = setInterval(updateTime, 1000)
  alertTimer = setInterval(addAlert, 5000)
  setTimeout(() => {
    createCharts()
  }, 100)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
  if (alertTimer) clearInterval(alertTimer)
  if (carouselTimer) clearInterval(carouselTimer) // 📸 新增：清理轮播定时器
})

// 📸 新增：图片轮播自动播放
watch(isPlaying, (playing) => {
  if (carouselTimer) {
    clearInterval(carouselTimer)
    carouselTimer = null
  }
  
  if (playing) {
    carouselTimer = setInterval(nextImage, 4000)
  }
}, { immediate: true })

watch(activeTab, (val) => {
  if (val === 'viewshed') {
    setTimeout(() => {
      createCharts()
    }, 100)
  }
})
</script>

<style scoped>
/* 保持所有原有样式，只添加轮播相关的新样式 */

/* 原有样式保持不变... */
.security-dashboard {
  width: 100vw;
  height: 100vh;
  background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
  color: #fff;
  font-family: 'Microsoft YaHei', sans-serif;
  overflow: hidden;
}

/* ... 省略中间的原有样式，这里只显示修改的部分 ... */

/* 📸 修改地图容器，改为上下分割 */
.cesium-container {
  height: 60%; /* 地图占上半部分60%高度 */
  position: relative;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
}

/* 📸 新增：图片轮播容器样式 */
.carousel-container {
  height: 40%; /* 轮播占下半部分40%高度 */
  border-top: 1px solid rgba(0, 212, 255, 0.2);
  background: rgba(0, 0, 0, 0.2);
}

.carousel-main {
  height: 100%;
  display: flex;
}

.carousel-display {
  flex: 1;
  position: relative;
  overflow: hidden;
}

.carousel-image-wrapper {
  position: relative;
  width: 100%;
  height: 100%;
}

.carousel-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.carousel-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.8), transparent);
  padding: 20px;
}

.carousel-title {
  font-size: 18px;
  font-weight: bold;
  color: #fff;
  margin-bottom: 8px;
}

.carousel-description {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
  margin-bottom: 8px;
}

.carousel-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
}

.carousel-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  background: rgba(0, 0, 0, 0.5);
  border: none;
  border-radius: 50%;
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s;
}

.carousel-btn:hover {
  background: rgba(0, 0, 0, 0.7);
}

.carousel-btn-prev {
  left: 10px;
}

.carousel-btn-next {
  right: 10px;
}

.carousel-controls {
  width: 320px;
  border-left: 1px solid rgba(0, 212, 255, 0.2);
  background: rgba(0, 0, 0, 0.3);
  padding: 20px;
  display: flex;
  flex-direction: column;
}

.carousel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.carousel-header-title {
  font-size: 14px;
  font-weight: bold;
  color: #00d4ff;
}

.carousel-play-btn {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: none;
  background: #ff6b6b;
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s;
}

.carousel-play-btn.playing {
  background: #00ff88;
}

.carousel-thumbnails {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  max-height: 240px;
  overflow-y: auto;
  margin-bottom: 20px;
}

.thumbnail-item {
  position: relative;
  cursor: pointer;
  border-radius: 6px;
  overflow: hidden;
  border: 2px solid transparent;
  transition: all 0.3s;
}

.thumbnail-item.active {
  border-color: #00d4ff;
}

.thumbnail-image {
  width: 100%;
  height: 80px;
  object-fit: cover;
  transition: transform 0.3s;
}

.thumbnail-item:hover .thumbnail-image {
  transform: scale(1.1);
}

.thumbnail-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.8), transparent);
  padding: 8px;
}

.thumbnail-title {
  font-size: 12px;
  font-weight: bold;
  color: #fff;
  margin-bottom: 4px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.thumbnail-time {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.6);
}

.thumbnail-indicator {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 8px;
  height: 8px;
  background: #00d4ff;
  border-radius: 50%;
}

.carousel-indicators {
  display: flex;
  justify-content: center;
  gap: 8px;
}

.carousel-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.3);
  cursor: pointer;
  transition: all 0.3s;
}

.carousel-indicator.active {
  background: #00d4ff;
}

/* 原有的其他样式保持不变... */
.dashboard-header {
  height: 70px;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(10px);
  border-bottom: 2px solid #00d4ff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 30px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 15px;
}

.logo-icon {
  width: 45px;
  height: 45px;
  background: linear-gradient(135deg, #00d4ff, #0066cc);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}

.logo-text h1 {
  margin: 0;
  font-size: 20px;
  color: #00d4ff;
  font-weight: bold;
}

.logo-text span {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.status-info {
  display: flex;
  gap: 30px;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #666;
}

.status-dot.online {
  background: #00ff88;
  box-shadow: 0 0 10px #00ff88;
  animation: pulse 2s infinite;
}

.header-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
}

.datetime {
  font-size: 18px;
  color: #00d4ff;
  font-weight: bold;
}

.weather {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
}

.dashboard-body {
  height: calc(100vh - 70px);
  display: flex;
  gap: 20px;
  padding: 20px;
}

.left-panel, .right-panel {
  width: 400px;
  background: rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(0, 212, 255, 0.3);
  border-radius: 12px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.map-container {
  flex: 1;
  background: rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(0, 212, 255, 0.3);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
}

.panel-section {
  background: rgba(0, 212, 255, 0.05);
  border: 1px solid rgba(0, 212, 255, 0.2);
  border-radius: 8px;
  padding: 15px;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 15px;
  font-size: 14px;
  font-weight: bold;
  color: #00d4ff;
}

.section-controls {
  margin-left: auto;
  display: flex;
  gap: 5px;
}

.ctrl-btn, .tool-btn, .action-btn {
  width: 28px;
  height: 28px;
  background: rgba(0, 212, 255, 0.1);
  border: 1px solid rgba(0, 212, 255, 0.3);
  border-radius: 4px;
  color: #00d4ff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s;
}

.ctrl-btn:hover, .tool-btn:hover, .action-btn:hover,
.ctrl-btn.active, .tool-btn.active {
  background: rgba(0, 212, 255, 0.2);
  border-color: #00d4ff;
}

.overview-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 15px;
}

.stat-item {
  text-align: center;
  padding: 10px;
  background: rgba(0, 212, 255, 0.1);
  border-radius: 6px;
}

.stat-value {
  font-size: 18px;
  font-weight: bold;
  color: #00d4ff;
}

.stat-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-top: 5px;
}

.camera-list {
  max-height: 600px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.camera-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  background: rgba(0, 212, 255, 0.05);
  border: 1px solid rgba(0, 212, 255, 0.1);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
  min-width: 260px;
}

.camera-item:hover, .camera-item.active {
  background: rgba(0, 212, 255, 0.15);
  border-color: rgba(0, 212, 255, 0.3);
}

.camera-item.offline {
  opacity: 0.5;
}

.camera-icon {
  position: relative;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #00d4ff;
}

.camera-status {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #666;
}

.camera-status.online {
  background: #00ff88;
}

.camera-info {
  flex: 1;
}

.camera-name {
  font-size: 13px;
  color: #fff;
  font-weight: bold;
}

.camera-location {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
}

.map-header {
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  border-bottom: 1px solid rgba(0, 212, 255, 0.2);
}

.map-info {
  font-size: 16px;
  color: #00d4ff;
  font-weight: bold;
}

.cesium-placeholder {
  width: 100%;
  height: 100%;
  position: relative;
}

.map-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 20px;
}

.campus-map {
  position: relative;
  width: 100%;
  height: 100%;
  background: 
    linear-gradient(90deg, rgba(0, 212, 255, 0.1) 1px, transparent 1px),
    linear-gradient(rgba(0, 212, 255, 0.1) 1px, transparent 1px);
  background-size: 50px 50px;
}

.building {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  transform: translate(-50%, -50%);
}

.building-icon {
  width: 40px;
  height: 40px;
  background: rgba(0, 212, 255, 0.2);
  border: 2px solid #00d4ff;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #00d4ff;
  font-size: 16px;
}

.building-label {
  margin-top: 5px;
  font-size: 10px;
  color: #fff;
  background: rgba(0, 0, 0, 0.7);
  padding: 2px 6px;
  border-radius: 4px;
  white-space: nowrap;
}

.camera-marker {
  position: absolute;
  width: 24px;
  height: 24px;
  background: rgba(0, 212, 255, 0.2);
  border: 2px solid #00d4ff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #00d4ff;
  cursor: pointer;
  transform: translate(-50%, -50%);
  transition: all 0.3s;
}

.camera-marker.active {
  background: rgba(0, 212, 255, 0.4);
  box-shadow: 0 0 20px rgba(0, 212, 255, 0.6);
}

.camera-marker.offline {
  border-color: #666;
  color: #666;
}

.marker-pulse {
  position: absolute;
  width: 100%;
  height: 100%;
  border: 2px solid #00d4ff;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

.alert-marker {
  position: absolute;
  width: 24px;
  height: 24px;
  background: rgba(255, 107, 107, 0.2);
  border: 2px solid #ff6b6b;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ff6b6b;
  cursor: pointer;
  transform: translate(-50%, -50%);
}

.alert-pulse {
  position: absolute;
  width: 100%;
  height: 100%;
  border: 2px solid #ff6b6b;
  border-radius: 50%;
  animation: alertPulse 1s infinite;
}

@keyframes pulse {
  0% { transform: scale(1); opacity: 1; }
  100% { transform: scale(2); opacity: 0; }
}

@keyframes alertPulse {
  0% { transform: scale(1); opacity: 1; }
  100% { transform: scale(2.5); opacity: 0; }
}

.panel-tabs {
  display: flex;
  border-bottom: 1px solid rgba(0, 212, 255, 0.2);
}

.panel-tabs button {
  flex: 1;
  padding: 12px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.7);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 0.3s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.panel-tabs button.active {
  color: #00d4ff;
  background: rgba(0, 212, 255, 0.2);
  border-bottom: 2px solid #00d4ff;
}

.panel-content {
  flex: 1;
  overflow-y: auto;
}

.tab-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.stat-card {
  padding: 10px;
  background: rgba(0, 212, 255, 0.1);
  border: 1px solid rgba(0, 212, 255, 0.2);
  border-radius: 6px;
  text-align: center;
}

.stat-card .stat-number {
  font-size: 18px;
  font-weight: bold;
  color: #00d4ff;
}

.stat-card .stat-number.red { color: #ff6b6b; }
.stat-card .stat-number.yellow { color: #ffaa00; }
.stat-card .stat-number.green { color: #00ff88; }

.stats-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.stats-list .stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px;
  font-size: 12px;
}

.stats-list .stat-item span.yellow { color: #ffaa00; }
.stats-list .stat-item span.red { color: #ff6b6b; }
.stats-list .stat-item span.green { color: #00ff88; }

.progress-container {
  display: flex;
  align-items: center;
  gap: 10px;
}

.progress-bar {
  flex: 1;
  height: 6px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
  overflow: hidden;
}

.progress-bar div {
  height: 100%;
  transition: width 0.3s;
}

.progress-bar .bg-red { background: #ff6b6b; }
.progress-bar .bg-yellow { background: #ffaa00; }
.progress-bar .bg-green { background: #00ff88; }

.progress-value {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.alert-list {
  max-height: 150px;
  overflow-y: auto;
}

.alert-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 6px;
  margin-bottom: 8px;
}

.alert-item.high {
  background: rgba(255, 107, 107, 0.2);
  border: 1px solid #ff6b6b;
}

.alert-item.medium {
  background: rgba(255, 170, 0, 0.2);
  border: 1px solid #ffaa00;
}

.alert-item.low {
  background: rgba(102, 102, 102, 0.2);
  border: 1px solid #666;
}

.alert-icon {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ff6b6b;
}

.alert-content {
  flex: 1;
}

.alert-title {
  font-size: 12px;
  font-weight: bold;
  color: #fff;
}

.alert-detail {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.7);
}

.alert-time {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.5);
}

.alert-count {
  background: #ff6b6b;
  color: #fff;
  padding: 2px 6px;
  border-radius: 10px;
  font-size: 10px;
  min-width: 16px;
  text-align: center;
}
</style>
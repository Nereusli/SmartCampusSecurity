<template>
  <CommonPage>
    <div class="camera-monitor-system">
      <!-- 系统标题 -->
      <div class="system-header">
        <div class="header-content">
          <div class="title-section">
            <i class="i-mdi:video-outline title-icon" />
            <div class="title-text">
              <h1 class="main-title">智能监控大屏系统</h1>
              <p class="sub-title">Campus Security Monitor Array</p>
            </div>
          </div>
          <div class="status-section">
            <div class="status-item online">
              <div class="status-dot"></div>
              <span>在线: {{ onlineCameras }}/{{ totalCameras }}</span>
            </div>
            <div class="current-time">{{ currentTime }}</div>
          </div>
        </div>
      </div>

      <!-- 摄像头网格 -->
      <div class="camera-grid">
        <div 
          v-for="(camera, index) in cameraList" 
          :key="index" 
          class="camera-card"
          @click="selectCamera(index)"
          :class="{ active: selectedCamera === index }"
        >
          <!-- 摄像头头部信息 -->
          <div class="camera-header">
            <div class="camera-info">
              <div class="camera-name">{{ camera.name }}</div>
              <div class="camera-location">{{ camera.location }}</div>
            </div>
            <div class="camera-status">
              <div 
                class="status-indicator" 
                :class="camera.status"
                :title="getStatusText(camera.status)"
              ></div>
            </div>
          </div>

          <!-- 视频播放区域 -->
          <div class="video-container">
            <video 
              :ref="el => videoRefs[index] = el"
              class="camera-video"
              :src="camera.videoUrl"
              muted
              loop
              :autoplay="camera.autoplay"
              @loadstart="onVideoLoadStart(index)"
              @canplay="onVideoCanPlay(index)"
              @error="onVideoError(index)"
            >
              您的浏览器不支持视频播放
            </video>
            
            <!-- 视频覆盖层 -->
            <div class="video-overlay">
              <!-- 录制指示器 -->
              <div v-if="camera.recording" class="recording-indicator">
                <div class="rec-dot"></div>
                <span>REC</span>
              </div>
              
              <!-- 视频控制按钮 -->
              <div class="video-controls">
                <button 
                  class="control-btn play-btn"
                  @click.stop="togglePlay(index)"
                  :title="camera.playing ? '暂停' : '播放'"
                >
                  <i :class="camera.playing ? 'i-mdi:pause' : 'i-mdi:play'" />
                </button>
                <button 
                  class="control-btn volume-btn"
                  @click.stop="toggleMute(index)"
                  :title="camera.muted ? '取消静音' : '静音'"
                >
                  <i :class="camera.muted ? 'i-mdi:volume-off' : 'i-mdi:volume-high'" />
                </button>
                <button 
                  class="control-btn fullscreen-btn"
                  @click.stop="enterFullscreen(index)"
                  title="全屏"
                >
                  <i class="i-mdi:fullscreen" />
                </button>
              </div>

              <!-- 时间戳 -->
              <div class="timestamp">
                {{ formatTimestamp(camera.timestamp) }}
              </div>
            </div>

            <!-- 加载状态 -->
            <div v-if="camera.loading" class="loading-overlay">
              <div class="loading-spinner"></div>
              <div class="loading-text">加载中...</div>
            </div>

            <!-- 错误状态 -->
            <div v-if="camera.error" class="error-overlay">
              <i class="i-mdi:alert-circle error-icon" />
              <div class="error-text">连接失败</div>
              <button class="retry-btn" @click.stop="retryConnection(index)">
                重试
              </button>
            </div>
          </div>

          <!-- 摄像头底部信息 -->
          <div class="camera-footer">
            <div class="camera-details">
              <span class="resolution">{{ camera.resolution }}</span>
              <span class="fps">{{ camera.fps }}fps</span>
            </div>
            <div class="camera-actions">
              <button 
                class="action-btn"
                @click.stop="startRecording(index)"
                :class="{ active: camera.recording }"
                title="录制"
              >
                <i class="i-mdi:record" />
              </button>
              <button 
                class="action-btn"
                @click.stop="takeScreenshot(index)"
                title="截图"
              >
                <i class="i-mdi:camera" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部控制栏 -->
      <div class="control-bar">
        <div class="control-section">
          <button class="control-button primary" @click="playAll">
            <i class="i-mdi:play-circle" />
            全部播放
          </button>
          <button class="control-button" @click="pauseAll">
            <i class="i-mdi:pause-circle" />
            全部暂停
          </button>
          <button class="control-button" @click="refreshAll">
            <i class="i-mdi:refresh" />
            刷新全部
          </button>
        </div>
        <div class="control-section">
          <button class="control-button" @click="toggleLayout">
            <i class="i-mdi:view-grid" />
            切换布局
          </button>
          <button class="control-button" @click="exportScreenshots">
            <i class="i-mdi:download" />
            导出截图
          </button>
        </div>
      </div>
    </div>
  </CommonPage>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted } from 'vue'

defineOptions({ name: 'CameraMonitor' })

// 响应式数据
const videoRefs = ref([])
const selectedCamera = ref(-1)
const currentTime = ref('')
const onlineCameras = ref(0)
const totalCameras = ref(12)

// 摄像头数据
const cameraList = reactive([
  {
    name: '图书馆入口',
    location: '一楼大厅',
    videoUrl: '/Assets/videos/c.mp4',
    status: 'online',
    recording: false,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '教学楼走廊',
    location: 'A栋二楼',
    videoUrl: '/Assets/videos/k.mp4',
    status: 'online',
    recording: true,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '实验室门口',
    location: 'B栋三楼',
    videoUrl: '/Assets/videos/j.mp4',
    status: 'online',
    recording: false,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '停车场监控',
    location: '东区停车场',
    videoUrl: '/Assets/videos/i.mp4',
    status: 'offline',
    recording: false,
    playing: false,
    muted: true,
    loading: false,
    error: true,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '食堂大厅',
    location: '学生食堂',
    videoUrl: '/Assets/videos/h.mp4',
    status: 'online',
    recording: true,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '宿舍楼入口',
    location: '1号宿舍楼',
    videoUrl: '/Assets/videos/g.mp4',
    status: 'online',
    recording: false,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '体育馆监控',
    location: '体育馆正门',
    videoUrl: '/Assets/videos/a.mp4',
    status: 'online',
    recording: false,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '校门监控',
    location: '学校正门',
    videoUrl: '/Assets/videos/b.mp4',
    status: 'online',
    recording: true,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '操场监控',
    location: '田径场',
    videoUrl: '/Assets/videos/library.mp4',
    status: 'maintenance',
    recording: false,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '办公楼监控',
    location: '行政办公楼',
    videoUrl: '/Assets/videos/d.mp4',
    status: 'online',
    recording: false,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '花园监控',
    location: '中央花园',
    videoUrl: '/Assets/videos/k.mp4',
    status: 'online',
    recording: false,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  },
  {
    name: '后门监控',
    location: '学校后门',
    videoUrl: '/Assets/videos/f.mp4',
    status: 'online',
    recording: false,
    playing: false,
    muted: true,
    loading: false,
    error: false,
    autoplay: false,
    resolution: '1920x1080',
    fps: 30,
    timestamp: new Date()
  }
])

// 计时器
let timeInterval = null

// 组件挂载
onMounted(() => {
  updateTime()
  timeInterval = setInterval(updateTime, 1000)
  updateOnlineCount()
  updateTimestamps()
})

// 组件卸载
onUnmounted(() => {
  if (timeInterval) {
    clearInterval(timeInterval)
  }
})

// 更新时间
const updateTime = () => {
  const now = new Date()
  currentTime.value = now.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

// 更新在线摄像头数量
const updateOnlineCount = () => {
  onlineCameras.value = cameraList.filter(camera => camera.status === 'online').length
}

// 更新时间戳
const updateTimestamps = () => {
  setInterval(() => {
    cameraList.forEach(camera => {
      if (camera.status === 'online' && !camera.error) {
        camera.timestamp = new Date()
      }
    })
  }, 1000)
}

// 获取状态文本
const getStatusText = (status) => {
  const statusMap = {
    online: '在线',
    offline: '离线',
    maintenance: '维护中'
  }
  return statusMap[status] || '未知'
}

// 格式化时间戳
const formatTimestamp = (timestamp) => {
  return timestamp.toLocaleTimeString('zh-CN')
}

// 选择摄像头
const selectCamera = (index) => {
  selectedCamera.value = selectedCamera.value === index ? -1 : index
}

// 视频事件处理
const onVideoLoadStart = (index) => {
  cameraList[index].loading = true
  cameraList[index].error = false
}

const onVideoCanPlay = (index) => {
  cameraList[index].loading = false
  cameraList[index].error = false
}

const onVideoError = (index) => {
  cameraList[index].loading = false
  cameraList[index].error = true
  cameraList[index].status = 'offline'
  updateOnlineCount()
}

// 重试连接
const retryConnection = (index) => {
  const camera = cameraList[index]
  camera.loading = true
  camera.error = false
  
  // 重新加载视频
  const video = videoRefs.value[index]
  if (video) {
    video.load()
  }
  
  // 模拟重连
  setTimeout(() => {
    camera.loading = false
    camera.status = 'online'
    camera.error = false
    updateOnlineCount()
    $message.success(`${camera.name} 重连成功`)
  }, 2000)
}

// 播放控制
const togglePlay = (index) => {
  const video = videoRefs.value[index]
  const camera = cameraList[index]
  
  if (video) {
    if (camera.playing) {
      video.pause()
      camera.playing = false
    } else {
      video.play()
      camera.playing = true
    }
  }
}

// 静音控制
const toggleMute = (index) => {
  const video = videoRefs.value[index]
  const camera = cameraList[index]
  
  if (video) {
    video.muted = !video.muted
    camera.muted = video.muted
  }
}

// 全屏
const enterFullscreen = (index) => {
  const video = videoRefs.value[index]
  if (video && video.requestFullscreen) {
    video.requestFullscreen()
  }
}

// 开始录制
const startRecording = (index) => {
  const camera = cameraList[index]
  camera.recording = !camera.recording
  $message.success(camera.recording ? '开始录制' : '停止录制')
}

// 截图
const takeScreenshot = (index) => {
  const camera = cameraList[index]
  $message.success(`${camera.name} 截图已保存`)
}

// 全部播放
const playAll = () => {
  videoRefs.value.forEach((video, index) => {
    if (video && !cameraList[index].error) {
      video.play()
      cameraList[index].playing = true
    }
  })
  $message.success('全部摄像头开始播放')
}

// 全部暂停
const pauseAll = () => {
  videoRefs.value.forEach((video, index) => {
    if (video) {
      video.pause()
      cameraList[index].playing = false
    }
  })
  $message.success('全部摄像头已暂停')
}

// 刷新全部
const refreshAll = () => {
  videoRefs.value.forEach((video, index) => {
    if (video) {
      video.load()
      cameraList[index].loading = true
      cameraList[index].error = false
    }
  })
  $message.success('正在刷新全部摄像头')
}

// 切换布局
const toggleLayout = () => {
  $message.info('布局切换功能开发中')
}

// 导出截图
const exportScreenshots = () => {
  $message.success('截图导出功能开发中')
}
</script>

<style scoped>
.camera-monitor-system {
  min-height: 100vh;
  background: linear-gradient(135deg, #0c1426 0%, #1a2332 100%);
  color: white;
  padding: 20px;
}

/* 系统头部 */
.system-header {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.title-section {
  display: flex;
  align-items: center;
}

.title-icon {
  font-size: 48px;
  color: #00d4aa;
  margin-right: 20px;
}

.main-title {
  font-size: 28px;
  font-weight: 700;
  margin: 0;
  background: linear-gradient(135deg, #00d4aa, #00bcd4);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.sub-title {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.7);
  margin: 5px 0 0 0;
}

.status-section {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.status-item.online {
  color: #00d4aa;
}

.status-dot {
  width: 8px;
  height: 8px;
  background: #00d4aa;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.current-time {
  font-family: 'Courier New', monospace;
  font-size: 16px;
  color: rgba(255, 255, 255, 0.9);
}

/* 摄像头网格 */
.camera-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  margin-bottom: 20px;
}

.camera-card {
  background: rgba(0, 0, 0, 0.4);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  overflow: hidden;
  transition: all 0.3s ease;
  cursor: pointer;
  position: relative;
}

.camera-card:hover {
  border-color: #00d4aa;
  box-shadow: 0 8px 32px rgba(0, 212, 170, 0.2);
  transform: translateY(-2px);
}

.camera-card.active {
  border-color: #00d4aa;
  box-shadow: 0 0 20px rgba(0, 212, 170, 0.4);
}

/* 摄像头头部 */
.camera-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgba(0, 0, 0, 0.3);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.camera-name {
  font-weight: 600;
  font-size: 14px;
  color: white;
}

.camera-location {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-top: 2px;
}

.status-indicator {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  position: relative;
}

.status-indicator.online {
  background: #00d4aa;
  box-shadow: 0 0 10px rgba(0, 212, 170, 0.6);
}

.status-indicator.offline {
  background: #ff4757;
  box-shadow: 0 0 10px rgba(255, 71, 87, 0.6);
}

.status-indicator.maintenance {
  background: #ffa502;
  box-shadow: 0 0 10px rgba(255, 165, 2, 0.6);
}

/* 视频容器 */
.video-container {
  position: relative;
  width: 100%;
  height: 200px;
  background: #000;
  overflow: hidden;
}

.camera-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.video-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.1);
  opacity: 0;
  transition: opacity 0.3s ease;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.camera-card:hover .video-overlay {
  opacity: 1;
}

/* 录制指示器 */
.recording-indicator {
  position: absolute;
  top: 10px;
  left: 10px;
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 0, 0, 0.8);
  color: white;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: bold;
}

.rec-dot {
  width: 6px;
  height: 6px;
  background: white;
  border-radius: 50%;
  animation: blink 1s infinite;
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

/* 视频控制 */
.video-controls {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  gap: 5px;
}

.control-btn {
  width: 32px;
  height: 32px;
  background: rgba(0, 0, 0, 0.7);
  border: none;
  border-radius: 4px;
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
}

.control-btn:hover {
  background: rgba(0, 212, 170, 0.8);
}

/* 时间戳 */
.timestamp {
  position: absolute;
  bottom: 10px;
  right: 10px;
  background: rgba(0, 0, 0, 0.7);
  color: white;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-family: 'Courier New', monospace;
}

/* 加载和错误状态 */
.loading-overlay,
.error-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: white;
}

.loading-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255, 255, 255, 0.3);
  border-top: 3px solid #00d4aa;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 10px;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.loading-text,
.error-text {
  font-size: 14px;
  margin-bottom: 10px;
}

.error-icon {
  font-size: 32px;
  color: #ff4757;
  margin-bottom: 10px;
}

.retry-btn {
  background: #00d4aa;
  color: white;
  border: none;
  padding: 6px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}

/* 摄像头底部 */
.camera-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  background: rgba(0, 0, 0, 0.2);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.camera-details {
  display: flex;
  gap: 10px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.7);
}

.camera-actions {
  display: flex;
  gap: 5px;
}

.action-btn {
  width: 24px;
  height: 24px;
  background: rgba(255, 255, 255, 0.1);
  border: none;
  border-radius: 4px;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
}

.action-btn:hover {
  background: rgba(0, 212, 170, 0.3);
  color: #00d4aa;
}

.action-btn.active {
  background: #ff4757;
  color: white;
}

/* 控制栏 */
.control-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 12px;
  padding: 15px 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.control-section {
  display: flex;
  gap: 10px;
}

.control-button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  color: white;
  cursor: pointer;
  transition: all 0.3s ease;
  font-size: 14px;
}

.control-button:hover {
  background: rgba(0, 212, 170, 0.2);
  border-color: #00d4aa;
}

.control-button.primary {
  background: linear-gradient(135deg, #00d4aa, #00bcd4);
  border-color: #00d4aa;
}

.control-button.primary:hover {
  background: linear-gradient(135deg, #00bcd4, #00d4aa);
}

/* 响应式设计 */
@media (max-width: 1200px) {
  .camera-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 900px) {
  .camera-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .header-content {
    flex-direction: column;
    gap: 15px;
  }
  
  .control-bar {
    flex-direction: column;
    gap: 15px;
  }
}

@media (max-width: 600px) {
  .camera-grid {
    grid-template-columns: 1fr;
  }
  
  .control-section {
    flex-wrap: wrap;
    justify-content: center;
  }
}
</style>
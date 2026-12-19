<template>
  <div class="camera-detection">

    <!-- 检测参数 -->
    <div class="config-section">
      <h4>yolo检测</h4>

      <div class="controls">
        <button @click="startCamera" :disabled="isStreaming" class="btn-primary">
          开启摄像头
        </button>
        <button @click="startRealtime" :disabled="!isStreaming || isRealtime" class="btn-success">
          开始实时检测
        </button>
        <button @click="stopRealtime" :disabled="!isRealtime" class="btn-warning">
          停止实时检测
        </button>
        <button @click="captureImage" :disabled="!isStreaming" class="btn-info">
          拍照检测
        </button>
        <button @click="stopCamera" :disabled="!isStreaming" class="btn-secondary">
          关闭摄像头
        </button>
      </div>
      <div class="config-controls">
        <div class="config-item">
          <label>置信度阈值:</label>
          <input type="range" min="0.1" max="1" step="0.1" v-model="confThreshold" @change="updateConfig" />
          <span>{{ confThreshold }}</span>
        </div>
        <div class="config-item">
          <label>检测频率:</label>
          <select v-model="detectionInterval" @change="updateConfig">
            <option value="240">24 FPS</option>
            <option value="120">12 FPS</option>
            <option value="50">5 FPS</option>
            <option value="20">2 FPS</option>
          </select>
        </div>
        <div class="config-item">
          <label>模型选择:</label>
          <div class="config-item">
            <select v-model="selectedModel" @change="switchModel" :disabled="isRealtime" class="model-select">
              <option v-for="(model, key) in availableModels" :key="key" :value="key">
                {{ model.name }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <div class="content">
      <!-- 视频显示区域 -->
      <div class="video-container">
        <div class="video-wrapper">
          <!-- 原始摄像头画面 -->
          <video ref="videoElement" v-show="showOriginal && isStreaming" autoplay muted playsinline class="video-stream"
            @loadedmetadata="onVideoLoaded"></video> <!-- 检测框绘制层 -->
          <canvas ref="detectionCanvas" v-show="showOriginal && isStreaming && detections.length > 0"
            class="detection-overlay-canvas"></canvas>

          <!-- 入侵区域绘制画布 -->
          <canvas ref="zoneCanvas" v-show="intrusionEnabled && isStreaming" class="zone-drawing-canvas"
            @click="onCanvasClick" @mousemove="onCanvasMouseMove"></canvas>

          <!-- 实时检测结果 -->
          <img v-show="!showOriginal && (realtimeFrame || capturedImage)" :src="realtimeFrame || capturedImage"
            :key="`frame-${frameUpdateKey}`" alt="检测结果" class="detection-stream" @load="onFrameLoaded"
            @error="onFrameError" />

          <!-- 状态覆盖层 -->
          <div v-if="!isStreaming" class="status-overlay">
            <div class="status-message">
              <i class="status-icon">📷</i>
              <p>点击"开启摄像头"开始</p>
            </div>
          </div> <!-- 实时检测状态指示器 -->
          <div v-if="isRealtime" class="realtime-indicator">
            <div class="indicator-dot"></div>
            <span>{{ currentModelName }} - 实时检测中</span>
          </div>

          <!-- 绘制状态指示器 -->
          <div v-if="isDrawingZone" class="drawing-indicator">
            <div class="drawing-icon">✏️</div>
            <span>点击绘制检测区域 ({{ currentDrawingPoints.length }}/4 点)</span>
          </div>

          <canvas ref="canvasElement" style="display: none;"></canvas>
        </div>

        <div class="view-controls">
          <label>
            <input type="radio" :value="true" v-model="showOriginal" :disabled="!isStreaming" />
            原始视频
          </label>
          <label>
            <input type="radio" :value="false" v-model="showOriginal" :disabled="!isStreaming" />
            检测结果
          </label>
        </div>

        <!-- 性能统计 -->
        <div class="performance-stats">
          <div class="stat">处理FPS: {{ processingFps.toFixed(1) }}</div>
          <div class="stat">延迟: {{ latency }}ms</div>
          <div class="stat">已处理: {{ processedFrames }}</div>
          <div class="stat">当前模型: {{ currentModelName }}</div>
        </div>

        <!-- 区域入侵检测控制面板 -->
        <div class="intrusion-section" v-if="showIntrusionPanel">
          <h4>区域入侵检测</h4>

          <div class="intrusion-controls">
            <div class="intrusion-toggle">
              <label class="switch">
                <input type="checkbox" v-model="intrusionEnabled" @change="toggleIntrusionDetection">
                <span class="slider"></span>
              </label>
              <span class="switch-label">启用入侵检测</span>
            </div>

            <div class="scenario-selector" v-if="intrusionEnabled">
              <label>检测场景:</label>
              <select v-model="selectedScenario" @change="updateScenario">
                <option value="">自定义</option>
                <option v-for="(scenario, key) in detectionScenarios" :key="key" :value="key">
                  {{ scenario.name }}
                </option>
              </select>
            </div>

            <div class="zone-controls" v-if="intrusionEnabled">
              <button @click="startDrawingZone" :disabled="isDrawingZone" class="btn-primary">
                {{ isDrawingZone ? '点击绘制区域' : '添加检测区域' }}
              </button>
              <button @click="clearAllZones" class="btn-warning" v-if="Object.keys(intrusionZones).length > 0">
                清除所有区域
              </button>
            </div>
          </div>

          <!-- 区域列表 -->
          <div class="zones-list" v-if="intrusionEnabled && Object.keys(intrusionZones).length > 0">
            <h5>检测区域列表</h5>
            <div class="zone-items">
              <div v-for="zone in intrusionZones" :key="zone.id" class="zone-item"
                :class="{ 'zone-alarming': zone.is_alarming }">
                <div class="zone-info">
                  <div class="zone-name">{{ zone.name }}</div>
                  <div class="zone-stats">
                    <span class="zone-count">检测到: {{ zone.current_count }}/{{ zone.alert_threshold }}</span>
                    <span class="zone-objects">目标: {{ zone.target_objects.join(', ') }}</span>
                  </div>
                </div>
                <div class="zone-actions">
                  <button @click="toggleZone(zone.id)" class="btn-toggle" :class="{ active: zone.enabled }">
                    {{ zone.enabled ? '启用' : '禁用' }}
                  </button>
                  <button @click="removeZone(zone.id)" class="btn-remove">删除</button>
                </div>
              </div>
            </div>
          </div>

          <!-- 警报历史 -->
          <div class="alert-history" v-if="intrusionEnabled && alertHistory.length > 0">
            <div class="alert-header">
              <h5>入侵警报 ({{ alertHistory.length }})</h5>
              <button @click="clearAlertHistory" class="btn-clear">清空</button>
            </div>
            <div class="alert-items">
              <div v-for="alert in alertHistory.slice(0, 5)" :key="alert.timestamp" class="alert-item">
                <div class="alert-time">{{ formatTime(alert.timestamp) }}</div>
                <div class="alert-zone">{{ alert.zone_name }}</div>
                <div class="alert-count">{{ alert.intruder_count }}个目标</div>
              </div>
            </div>
          </div>
        </div>

      </div>

      <!-- 检测信息面板 -->
      <div class="info-panel">
        <!-- 当前模型信息 -->
        <div class="model-info-panel">
          <h3>当前模型</h3>
          <div class="current-model-info">
            <div class="model-name">{{ currentModelName }}</div>
            <div class="model-classes">
              <span class="class-label">检测类别:</span>
              <div class="class-tags">
                <span v-for="cls in currentModelClasses" :key="cls" class="class-tag">
                  {{ cls }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div class="detection-stats">
          <h3>检测统计</h3>
          <div class="stats-grid">
            <div class="stat-item">
              <span class="stat-label">检测对象数量:</span>
              <span class="stat-value">{{ detectionCount }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">状态:</span>
              <span class="stat-value" :class="statusClass">{{ status }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">连接状态:</span>
              <span class="stat-value" :class="connectionClass">{{ connectionStatus }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">检测模式:</span>
              <span class="stat-value">{{ detectionMode || '无' }}</span>
            </div>
          </div>
        </div>

        <!-- 检测结果列表 -->
        <div v-if="detections.length > 0" class="detections-list">
          <h3>检测到的对象 ({{ detectionMode }})</h3>
          <div class="detection-items">
            <div v-for="(detection, index) in detections" :key="index" class="detection-item"
              :class="{ 'realtime-item': detectionMode === '实时检测' }">
              <div class="detection-info">
                <span class="class-name">{{ detection.class }}</span>
                <span class="confidence">{{ (detection.confidence * 100).toFixed(1) }}%</span>
              </div>
              <div class="bbox-info">
                坐标: ({{ Math.round(detection.bbox[0]) }}, {{ Math.round(detection.bbox[1]) }})
                到 ({{ Math.round(detection.bbox[2]) }}, {{ Math.round(detection.bbox[3]) }})
              </div>
            </div>
          </div>
        </div>

        <!-- 操作日志 -->
        <div class="operation-log">
          <h3>操作日志</h3>
          <div class="log-items">
            <div v-for="(log, index) in operationLogs" :key="index" class="log-item" :class="log.type">
              <span class="log-time">{{ log.time }}</span>
              <span class="log-message">{{ log.message }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import socketService from './socketService'

export default {
  name: 'CameraDetection',
  data() {
    return {
      // 连接状态
      connectionStatus: '未连接',

      // 摄像头状态
      isStreaming: false,
      isRealtime: false,
      mediaStream: null,

      // 模型管理
      availableModels: {},
      selectedModel: 'general',
      currentModelName: '通用目标检测',
      currentModelClasses: [],

      // 显示控制
      showOriginal: true,
      realtimeFrame: null,
      capturedImage: null,
      frameUpdateKey: 0,

      // 检测结果
      detections: [],
      detectionCount: 0,
      detectionMode: '',

      // 配置参数
      confThreshold: 0.5,
      detectionInterval: 240,

      // 状态信息
      status: '就绪',
      processedFrames: 0,

      // 性能统计
      processingFps: 0,
      latency: 0,
      lastProcessTime: 0,
      processTimeHistory: [],

      // 实时检测控制
      realtimeTimer: null,      // 日志
      operationLogs: [],

      // 入侵检测相关数据
      showIntrusionPanel: true,
      intrusionEnabled: false,
      detectionScenarios: {},
      selectedScenario: '',
      isDrawingZone: false,
      currentDrawingPoints: [],
      intrusionZones: {}, alertHistory: [],

      // 绘制相关
      mousePosition: { x: 0, y: 0 },
      newZoneName: '',
      selectedTargetObjects: [],
      alertThreshold: 1,

      // 可用对象列表
      availableObjects: ['person', 'car', 'motorcycle', 'bicycle', 'bus', 'truck', 'cat', 'dog'],

      // 区域配置对话框
      showZoneConfigDialog: false
    }
  },
  computed: {
    statusClass() {
      return {
        'status-ready': this.status === '就绪',
        'status-streaming': this.status.includes('检测中'),
        'status-error': this.status.includes('错误')
      }
    },
    connectionClass() {
      return {
        'connection-connected': this.connectionStatus === '已连接',
        'connection-disconnected': this.connectionStatus === '未连接',
        'connection-connecting': this.connectionStatus === '连接中'
      }
    }
  },
  mounted() {
    this.initSocket()
    // 组件挂载后，确保区域canvas与视频同步
    this.$nextTick(() => {
      this.refreshZoneCanvas()
    })
  },
  watch: {
    showOriginal(newVal) {
      this.$nextTick(() => {
        if (newVal && this.detections.length > 0) {
          this.drawDetectionBoxes()
        }
      })
    },
    detections() {
      this.$nextTick(() => {
        if (this.showOriginal) {
          if (this.detections.length > 0) {
            this.drawDetectionBoxes()
          } else {
            this.clearDetectionBoxes()
          }
        }
      })
    },
    intrusionZones: {
      handler() {
        // 区域数据变化时刷新canvas
        this.$nextTick(() => {
          this.refreshZoneCanvas()
        })
      },
      deep: true
    },
    isStreaming(val) {
      if (val) {
        this.$nextTick(() => {
          this.refreshZoneCanvas()
        })
      }
    }
  },
  beforeDestroy() {
    this.cleanup()
  },
  methods: {    // Socket连接管理
    initSocket() {
      socketService.initSocket({
        onStatusChange: (status) => {
          this.connectionStatus = status
        },
        onLog: (message, type) => {
          this.addLog(message, type)
        },
        onRealtimeDetection: (data) => {
          this.handleRealtimeDetection(data)
        },
        onDetectionError: (data) => {
          this.status = `错误: ${data.error}`
        },
        onAvailableModels: (models) => {
          this.handleAvailableModels(models)
        },
        onModelSwitched: (data) => {
          this.handleModelSwitched(data)
        },
        // 入侵检测相关回调
        onIntrusionAlert: (data) => {
          this.handleIntrusionAlert(data)
        },
        onIntrusionStatus: (data) => {
          this.intrusionEnabled = data.enabled
          if (data.zones) {
            this.intrusionZones = data.zones
          }
          if (data.scenarios) {
            this.detectionScenarios = data.scenarios
          }
        },
        onIntrusionZones: (zones) => {
          this.intrusionZones = zones
        },
        onDetectionScenarios: (scenarios) => {
          this.detectionScenarios = scenarios
        }
      })
    },

    // 处理可用模型列表
    handleAvailableModels(models) {
      this.availableModels = models
      this.addLog(`已获取 ${Object.keys(models).length} 个可用模型`, 'info')

      // 更新当前模型信息
      if (models[this.selectedModel]) {
        this.updateCurrentModelInfo(this.selectedModel)
      }
    },

    // 处理模型切换结果
    handleModelSwitched(data) {
      if (data.success) {
        this.selectedModel = data.current_model
        this.updateCurrentModelInfo(data.current_model)
        this.addLog(data.message, 'success')
        this.status = `模型已切换: ${data.model_info?.name}`
      } else {
        this.addLog(data.message, 'error')
        this.status = `模型切换失败: ${data.message}`
      }
    },

    // 更新当前模型信息
    updateCurrentModelInfo(modelKey) {
      const modelInfo = this.availableModels[modelKey]
      if (modelInfo) {
        this.currentModelName = modelInfo.name
        this.currentModelClasses = modelInfo.classes || []
      }
    },

    // 切换模型
    switchModel() {
      if (this.isRealtime) {
        this.addLog('请先停止实时检测再切换模型', 'warning')
        return
      }

      this.status = '正在切换模型...'
      socketService.switchModel(this.selectedModel)
    },


    // 摄像头管理
    async startCamera() {
      try {
        this.status = '启动摄像头中...'
        this.addLog('正在启动摄像头...', 'info')

        this.mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 }
          }
        })

        this.$refs.videoElement.srcObject = this.mediaStream
        this.isStreaming = true
        this.status = '摄像头已启动'
        this.addLog('摄像头启动成功', 'success')

      } catch (error) {
        console.error('摄像头启动失败:', error)
        this.status = '错误: 无法访问摄像头'
        this.addLog(`摄像头启动失败: ${error.message}`, 'error')
      }
    },

    onVideoLoaded() {
      this.addLog(`摄像头分辨率: ${this.$refs.videoElement.videoWidth}x${this.$refs.videoElement.videoHeight}`, 'info')

      this.$nextTick(() => {
        if (this.showOriginal && this.detections.length > 0) {
          this.drawDetectionBoxes()
        }
      })
    },

    stopCamera() {
      if (this.isRealtime) {
        this.stopRealtime()
      }

      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach(track => track.stop())
        this.mediaStream = null
      }

      this.isStreaming = false
      this.status = '摄像头已关闭'
      this.addLog('摄像头已关闭', 'info')
      this.resetDetectionData()
    },

    // 实时检测管理
    startRealtime() {
      if (!socketService.isConnected() || !this.isStreaming) return

      socketService.startRealtime({
        conf_threshold: this.confThreshold
      })

      this.isRealtime = true
      this.status = '实时检测中'
      this.detectionMode = '实时检测'
      this.showOriginal = true
      this.addLog(`开始实时检测 - 使用模型: ${this.currentModelName}`, 'success')

      // 重置统计数据
      this.processedFrames = 0
      this.lastProcessTime = Date.now()
      this.processTimeHistory = []

      // 启动定时发送帧数据
      this.startFrameCapture()
    },

    stopRealtime() {
      socketService.stopRealtime()

      this.isRealtime = false
      this.status = '实时检测已停止'
      this.addLog('实时检测已停止', 'info')
      this.realtimeFrame = null

      // 清除所有检测相关数据
      this.detections = []
      this.detectionCount = 0
      this.detectionMode = ''

      // 清除检测框
      this.clearDetectionBoxes()

      // 停止定时器
      if (this.realtimeTimer) {
        clearInterval(this.realtimeTimer)
        this.realtimeTimer = null
      }
    },

    // 帧捕获和发送
    startFrameCapture() {
      if (this.realtimeTimer) {
        clearInterval(this.realtimeTimer)
      }

      this.realtimeTimer = setInterval(() => {
        if (this.isRealtime && !socketService.getProcessing()) {
          this.captureAndSendFrame()
        }
      }, this.detectionInterval)
    },

    captureAndSendFrame() {
      if (!this.isRealtime || socketService.getProcessing() || !this.$refs.videoElement) {
        return
      }

      try {
        const video = this.$refs.videoElement
        const canvas = this.$refs.canvasElement
        const ctx = canvas.getContext('2d')

        // 设置canvas尺寸
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight

        // 绘制当前帧
        ctx.drawImage(video, 0, 0)

        // 转换为base64
        const frameData = canvas.toDataURL('image/jpeg', 0.8)

        // 发送到后端进行检测
        socketService.sendFrameData({
          frame: frameData,
          conf_threshold: this.confThreshold,
          frame_number: this.processedFrames + 1
        })

      } catch (error) {
        console.error('帧捕获失败:', error)
        this.addLog(`帧捕获失败: ${error.message}`, 'error')
        socketService.setProcessing(false)
      }
    },

    // 处理实时检测结果
    handleRealtimeDetection(data) {
      this.$nextTick(() => {
        this.realtimeFrame = data.frame
        this.detections = [...data.detections]
        this.detectionCount = data.count
        this.processedFrames = data.frame_number
        this.frameUpdateKey = Date.now()

        // 更新模型信息
        if (data.model_name) {
          this.currentModelName = data.model_name
        }

        // 如果是显示原始视频且有检测结果，绘制检测框
        if (this.showOriginal && this.detections.length > 0) {
          this.drawDetectionBoxes()
        }
      })

      // 计算性能统计
      const currentTime = Date.now()
      if (this.lastProcessTime > 0) {
        const processTime = currentTime - this.lastProcessTime
        this.processTimeHistory.push(processTime)

        if (this.processTimeHistory.length > 10) {
          this.processTimeHistory.shift()
        }

        const avgProcessTime = this.processTimeHistory.reduce((a, b) => a + b, 0) / this.processTimeHistory.length
        this.processingFps = 1000 / avgProcessTime
        this.latency = Math.round(currentTime - (data.timestamp * 1000))
      }

      this.lastProcessTime = currentTime
      socketService.setProcessing(false)
    },

    // 截图检测
    async captureImage() {
      if (!this.isStreaming || !this.$refs.videoElement) return

      try {
        const video = this.$refs.videoElement
        const canvas = this.$refs.canvasElement
        const ctx = canvas.getContext('2d')

        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        ctx.drawImage(video, 0, 0)

        const imageData = canvas.toDataURL('image/jpeg', 0.8)

        this.status = '截图检测中...'
        this.addLog(`正在进行截图检测 - 使用模型: ${this.currentModelName}`, 'info')

        const result = await socketService.detectImage({
          image: imageData,
          conf_threshold: this.confThreshold
        })

        if (result.success) {
          this.capturedImage = result.image
          this.detections = result.detections
          this.detectionCount = result.count
          this.detectionMode = '截图检测'
          this.status = `截图检测完成 - 发现 ${result.count} 个对象`
          this.showOriginal = false
          this.addLog(`截图检测完成，发现 ${result.count} 个对象`, 'success')
        } else {
          throw new Error(result.error)
        }

      } catch (error) {
        console.error('截图检测失败:', error)
        this.status = '错误: 检测失败'
        this.addLog(`截图检测失败: ${error.message}`, 'error')
      }
    },

    // 配置更新
    updateConfig() {
      if (socketService.isConnected()) {
        socketService.emit('update_config', {
          conf_threshold: this.confThreshold
        })
        this.addLog(`置信度阈值更新为 ${this.confThreshold}`, 'info')
      }

      // 更新检测频率
      if (this.isRealtime) {
        this.startFrameCapture()
        this.addLog(`检测频率更新为 ${1000 / this.detectionInterval} FPS`, 'info')
      }
    },

    // 绘制检测框
    drawDetectionBoxes() {
      const canvas = this.$refs.detectionCanvas
      const video = this.$refs.videoElement

      if (!canvas || !video || !this.detections.length) {
        // 也要刷新区域canvas，防止区域消失
        this.refreshZoneCanvas()
        return
      }

      const ctx = canvas.getContext('2d')
      // 设置canvas尺寸与视频相同
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      // 清除之前的绘制
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      // 绘制每个检测框
      this.detections.forEach((detection, index) => {
        const [x1, y1, x2, y2] = detection.bbox
        const width = x2 - x1
        const height = y2 - y1

        // 根据类别设置不同颜色
        const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff']
        const color = colors[index % colors.length]

        // 绘制检测框
        ctx.strokeStyle = color
        ctx.lineWidth = 3
        ctx.strokeRect(x1, y1, width, height)

        // 绘制标签背景
        const label = `${detection.class} ${(detection.confidence * 100).toFixed(1)}%`
        ctx.font = '16px Arial'
        const textMetrics = ctx.measureText(label)
        const textWidth = textMetrics.width
        const textHeight = 20

        // 标签背景
        ctx.fillStyle = color
        ctx.fillRect(x1, y1 - textHeight - 5, textWidth + 10, textHeight + 5)

        // 标签文字
        ctx.fillStyle = '#ffffff'
        ctx.fillText(label, x1 + 5, y1 - 8)

        // 绘制中心点
        const centerX = x1 + width / 2
        const centerY = y1 + height / 2
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(centerX, centerY, 4, 0, 2 * Math.PI)
        ctx.fill()
      })
      // 绘制区域（确保区域始终显示在检测框上层）
      this.refreshZoneCanvas()
    },

    // 刷新区域canvas，始终显示所有区域
    refreshZoneCanvas() {
      const canvas = this.$refs.zoneCanvas
      const video = this.$refs.videoElement
      if (!canvas || !video) return
      canvas.width = video.videoWidth || video.clientWidth
      canvas.height = video.videoHeight || video.clientHeight
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      this.drawExistingZones(ctx)
    },

    // 工具方法
    resetDetectionData() {
      this.detections = []
      this.detectionCount = 0
      this.realtimeFrame = null
      this.capturedImage = null
      this.detectionMode = ''
      this.processedFrames = 0
      this.processingFps = 0
      this.latency = 0

      // 清除检测框
      this.clearDetectionBoxes()
    },

    addLog(message, type = 'info') {
      const now = new Date()
      const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`

      this.operationLogs.unshift({
        time,
        message,
        type
      })

      // 保留最近50条日志
      if (this.operationLogs.length > 50) {
        this.operationLogs = this.operationLogs.slice(0, 50)
      }
    },

    cleanup() {
      this.stopCamera()
      if (this.realtimeTimer) {
        clearInterval(this.realtimeTimer)
        this.realtimeTimer = null
      }
      socketService.cleanup()
    },

    // 清除检测框
    clearDetectionBoxes() {
      const canvas = this.$refs.detectionCanvas
      if (canvas) {
        const ctx = canvas.getContext('2d')
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
    },    // ========== 入侵检测相关方法 ==========

    // 切换入侵检测开关
    toggleIntrusionDetection() {
      try {
        socketService.enableIntrusionDetection(this.intrusionEnabled)
        this.addLog(`入侵检测已${this.intrusionEnabled ? '启用' : '禁用'}`, 'info')
      } catch (error) {
        this.addLog(`切换入侵检测失败: ${error.message}`, 'error')
      }
    },

    // 更新检测场景
    updateScenario() {
      if (this.selectedScenario && this.detectionScenarios[this.selectedScenario]) {
        const scenario = this.detectionScenarios[this.selectedScenario]
        this.selectedTargetObjects = [...scenario.target_objects]
        this.addLog(`已选择场景: ${scenario.name}`, 'info')
      }
    },

    // 开始绘制区域
    startDrawingZone() {
      if (!this.isStreaming) {
        this.addLog('请先开启摄像头', 'error')
        return
      }

      this.isDrawingZone = true
      this.currentDrawingPoints = []
      this.addLog('开始绘制检测区域，请在视频上点击4个点', 'info')

      // 初始化绘制画布
      this.initZoneCanvas()
    },

    // 初始化区域绘制画布
    initZoneCanvas() {
      this.$nextTick(() => {
        const canvas = this.$refs.zoneCanvas
        const video = this.$refs.videoElement

        if (canvas && video) {
          canvas.width = video.videoWidth || video.clientWidth
          canvas.height = video.videoHeight || video.clientHeight

          // 设置画布样式
          canvas.style.position = 'absolute'
          canvas.style.top = '0'
          canvas.style.left = '0'
          canvas.style.pointerEvents = 'auto'
          canvas.style.zIndex = '10'
        }
      })
    },

    // 画布点击事件
    onCanvasClick(event) {
      if (!this.isDrawingZone || this.currentDrawingPoints.length >= 4) {
        return
      }

      const canvas = this.$refs.zoneCanvas
      const rect = canvas.getBoundingClientRect()

      const point = {
        x: Math.round((event.clientX - rect.left) * (canvas.width / rect.width)),
        y: Math.round((event.clientY - rect.top) * (canvas.height / rect.height))
      }

      this.currentDrawingPoints.push(point)
      this.drawCurrentZone()

      if (this.currentDrawingPoints.length === 4) {
        this.finishDrawingZone()
      }
    },

    // 画布鼠标移动事件
    onCanvasMouseMove(event) {
      if (!this.isDrawingZone) return

      const canvas = this.$refs.zoneCanvas
      const rect = canvas.getBoundingClientRect()

      this.mousePosition = {
        x: Math.round((event.clientX - rect.left) * (canvas.width / rect.width)),
        y: Math.round((event.clientY - rect.top) * (canvas.height / rect.height))
      }

      this.drawCurrentZone()
    },

    // 绘制当前区域
    drawCurrentZone() {
      const canvas = this.$refs.zoneCanvas
      if (!canvas) return

      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // 绘制已有区域
      this.drawExistingZones(ctx)

      // 绘制当前正在绘制的区域
      if (this.currentDrawingPoints.length > 0) {
        ctx.strokeStyle = '#ff4757'
        ctx.fillStyle = 'rgba(255, 71, 87, 0.3)'
        ctx.lineWidth = 2

        ctx.beginPath()
        ctx.moveTo(this.currentDrawingPoints[0].x, this.currentDrawingPoints[0].y)

        for (let i = 1; i < this.currentDrawingPoints.length; i++) {
          ctx.lineTo(this.currentDrawingPoints[i].x, this.currentDrawingPoints[i].y)
        }

        if (this.isDrawingZone && this.currentDrawingPoints.length < 4) {
          ctx.lineTo(this.mousePosition.x, this.mousePosition.y)
        }

        if (this.currentDrawingPoints.length === 4) {
          ctx.closePath()
          ctx.fill()
        }

        ctx.stroke()

        // 绘制点
        this.currentDrawingPoints.forEach((point, index) => {
          ctx.beginPath()
          ctx.arc(point.x, point.y, 5, 0, 2 * Math.PI)
          ctx.fillStyle = '#ff4757'
          ctx.fill()
          ctx.strokeStyle = '#ffffff'
          ctx.lineWidth = 2
          ctx.stroke()

          // 点编号
          ctx.fillStyle = '#ffffff'
          ctx.font = '12px Arial'
          ctx.fillText(index + 1, point.x - 4, point.y + 4)
        })
      }
    },

    // 绘制已存在的区域
    drawExistingZones(ctx) {
      Object.values(this.intrusionZones).forEach(zone => {
        if (!zone.enabled) return
        // 只绘制边框，不填充
        const color = zone.is_alarming ? '#ff4757' : (zone.current_count > 0 ? '#ffa502' : '#2ed573')
        ctx.strokeStyle = color
        ctx.lineWidth = 3
        if (zone.points && zone.points.length >= 3) {
          ctx.beginPath()
          ctx.moveTo(zone.points[0][0], zone.points[0][1])
          for (let i = 1; i < zone.points.length; i++) {
            ctx.lineTo(zone.points[i][0], zone.points[i][1])
          }
          ctx.closePath()
          ctx.stroke()
          // 区域标签
          const centerX = zone.points.reduce((sum, p) => sum + p[0], 0) / zone.points.length
          const centerY = zone.points.reduce((sum, p) => sum + p[1], 0) / zone.points.length
          ctx.fillStyle = '#ffffff'
          ctx.font = '14px Arial'
          ctx.fillText(zone.name, centerX - 20, centerY)
        }
      })
    },

    // 完成区域绘制
    finishDrawingZone() {
      this.showZoneDialog()
    },

    // 显示区域配置对话框
    showZoneDialog() {
      const zoneName = prompt('请输入区域名称:', `区域${Object.keys(this.intrusionZones).length + 1}`)
      if (!zoneName) {
        this.cancelDrawing()
        return
      }

      // 获取目标对象列表
      const targetObjects = this.selectedTargetObjects.length > 0
        ? this.selectedTargetObjects
        : ['person']

      const threshold = prompt('请输入警报阈值（检测到多少个目标时触发警报）:', '1')
      const alertThreshold = parseInt(threshold) || 1

      this.addZone(zoneName, targetObjects, alertThreshold)
    },

    // 添加检测区域
    addZone(name, targetObjects, alertThreshold) {
      if (this.currentDrawingPoints.length !== 4) {
        this.addLog('区域必须包含4个点', 'error')
        return
      }

      try {
        const zoneData = {
          name: name,
          points: this.currentDrawingPoints.map(p => [p.x, p.y]),
          target_objects: targetObjects,
          alert_threshold: alertThreshold,
          scenario: this.selectedScenario || null
        }

        socketService.addIntrusionZone(zoneData)
        this.addLog(`正在添加检测区域: ${name}`, 'info')

        this.cancelDrawing()
      } catch (error) {
        this.addLog(`添加区域失败: ${error.message}`, 'error')
      }
    },

    // 取消绘制
    cancelDrawing() {
      this.isDrawingZone = false
      this.currentDrawingPoints = []
      this.clearZoneCanvas()
    },

    // 清除区域画布
    clearZoneCanvas() {
      const canvas = this.$refs.zoneCanvas
      if (canvas) {
        const ctx = canvas.getContext('2d')
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        this.drawExistingZones(ctx)
      }
    },

    // 切换区域启用状态
    toggleZone(zoneId) {
      try {
        const zone = this.intrusionZones[zoneId]
        socketService.updateIntrusionZone(zoneId, { enabled: !zone.enabled })
        this.addLog(`${zone.enabled ? '禁用' : '启用'}区域: ${zone.name}`, 'info')
      } catch (error) {
        this.addLog(`切换区域状态失败: ${error.message}`, 'error')
      }
    },

    // 移除区域
    removeZone(zoneId) {
      if (confirm('确定要删除这个检测区域吗？')) {
        try {
          socketService.removeIntrusionZone(zoneId)
          this.addLog(`正在删除区域`, 'info')
        } catch (error) {
          this.addLog(`删除区域失败: ${error.message}`, 'error')
        }
      }
    },

    // 清除所有区域
    clearAllZones() {
      if (confirm('确定要清除所有检测区域吗？')) {
        Object.keys(this.intrusionZones).forEach(zoneId => {
          try {
            socketService.removeIntrusionZone(zoneId)
          } catch (error) {
            this.addLog(`删除区域失败: ${error.message}`, 'error')
          }
        })
        this.addLog('正在清除所有区域', 'info')
      }
    },

    // 处理入侵警报
    handleIntrusionAlert(alertData) {
      this.alertHistory.unshift(alertData)
      if (this.alertHistory.length > 50) {
        this.alertHistory = this.alertHistory.slice(0, 50)
      }
      this.addLog(`🚨 入侵警报! 区域: ${alertData.zone_name}, 检测到 ${alertData.intruder_count} 个目标`, 'error')
      this.playAlertSound()
      // 触发区域高亮刷新
      if (this.intrusionZones[alertData.zone_id]) {
        this.intrusionZones[alertData.zone_id].is_alarming = true
      }
      this.refreshZoneCanvas()
    },

    // 播放警报声音
    playAlertSound() {
      try {
        const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBzar3PSdZhgCWq7n7qFLD1Tk8+uu5O3RhpPF5qxqJQuHuv/FpEEdFrn1+JpjHgFUm9n+/cIJEcC6//vJhgDo/j2jfh6AhZSF4DU7/7OmFE6LklkEI5KEUlAfL3Dn9M9Xc8A/nAOLCrxqGo5YDU/hNQFhgFgHZrL2ePj3H5FAIFAUDl8gAIGFixVfOC7vCzOHl+7khIdZIWF/7eFQ/F5nI/rIEk5YHQmCnklVEisCUNwD7j5+OEGGhpKQ+mJcKJuPahT9b5QLixW9dht9JWPF+JJFKI5NEEhfuIoWVMBAhPO/vpOLg/DuCUJA+EbGk+A6bBuFhPgDpCZaDf3eBIj0hJsHFi2bglCJ6GBs9v1i1fP36W+SjqNUhsE8JfqWHa1mGxMOsGCNdlV7JGP5+o7U1FQJVm8E2HGt7YEwFGK4ywRDO7V7Fqf3/5oDEb4hGJhCYJTkJmb7jHuZ9+Sv+8TvO3jF1kKqWJWo4EtSjEcBdJCX2YkPO+4tLH77B4OEV9pJHhIEhJ9wMJ6y6xgAiW5GF/dP')
        audio.volume = 0.3
        audio.play().catch(() => {
          // 忽略播放失败
        })
      } catch (error) {
        // 忽略音频播放错误
      }
    },

    // 清空警报历史
    clearAlertHistory() {
      if (confirm('确定要清空警报历史吗？')) {
        try {
          socketService.clearAlertHistory()
          this.alertHistory = []
          // 清除所有区域高亮
          Object.values(this.intrusionZones).forEach(zone => {
            zone.is_alarming = false
          })
          this.refreshZoneCanvas()
          this.addLog('警报历史已清空', 'info')
        } catch (error) {
          this.addLog(`清空警报历史失败: ${error.message}`, 'error')
        }
      }
    },

    // 格式化时间
    formatTime(timestamp) {
      const date = new Date(timestamp)
      return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`
    }
  }
}
</script>

<style scoped>
.config-section {
  justify-content: space-between;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.config-section h4 {
  margin: 0;
  color: #2c3e50;
  font-size: 16px;
  border-bottom: 1px solid #dee2e6;
  padding-bottom: 5px;
}

.model-selector {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.model-select {
  padding: 8px 12px;
  border: 1px solid #ced4da;
  border-radius: 6px;
  font-size: 14px;
  background: white;
  cursor: pointer;
}

.model-select:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  background: #f8f9fa;
}

.model-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #e9ecef;
}

.model-description {
  color: #6c757d;
  font-size: 14px;
  flex: 1;
}

.model-status {
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
  background: #ffc107;
  color: #212529;
}

.model-status.loaded {
  background: #28a745;
  color: white;
}

.config-controls {
  display: flex;
  gap: 20px;
  align-items: center;
  flex-wrap: wrap;
}

.model-info-panel {
  margin-bottom: 20px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 8px;
  border-left: 4px solid #007bff;
}

.model-info-panel h3 {
  margin-top: 0;
  color: #2c3e50;
  font-size: 16px;
}

.current-model-info {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.model-name {
  font-weight: 600;
  color: #007bff;
  font-size: 16px;
}

.model-classes {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.class-label {
  font-size: 14px;
  color: #6c757d;
  font-weight: 500;
}

.class-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.class-tag {
  padding: 2px 8px;
  background: #e9ecef;
  border-radius: 12px;
  font-size: 12px;
  color: #495057;
  border: 1px solid #ced4da;
}

@media (max-width: 768px) {
  .config-controls {
    flex-direction: column;
    align-items: stretch;
  }

  .model-info {
    flex-direction: column;
    gap: 10px;
    align-items: stretch;
  }

  .class-tags {
    justify-content: center;
  }
}


.config-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.config-section h4 {
  margin: 0;
  color: #2c3e50;
  font-size: 16px;
  border-bottom: 1px solid #dee2e6;
  padding-bottom: 5px;
}

.model-selector {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.model-select {
  padding: 8px 12px;
  border: 1px solid #ced4da;
  border-radius: 6px;
  font-size: 14px;
  background: white;
  cursor: pointer;
}

.model-select:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  background: #f8f9fa;
}

.model-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #e9ecef;
}

.model-description {
  color: #6c757d;
  font-size: 14px;
  flex: 1;
}

.model-status {
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
  background: #ffc107;
  color: #212529;
}

.model-status.loaded {
  background: #28a745;
  color: white;
}

.config-controls {
  display: flex;
  gap: 20px;
  align-items: center;
  flex-wrap: wrap;
}

.model-info-panel {
  margin-bottom: 20px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 8px;
  border-left: 4px solid #007bff;
}

.model-info-panel h3 {
  margin-top: 0;
  color: #2c3e50;
  font-size: 16px;
}

.current-model-info {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.model-name {
  font-weight: 600;
  color: #007bff;
  font-size: 16px;
}

.model-classes {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.class-label {
  font-size: 14px;
  color: #6c757d;
  font-weight: 500;
}

.class-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.class-tag {
  padding: 2px 8px;
  background: #e9ecef;
  border-radius: 12px;
  font-size: 12px;
  color: #495057;
  border: 1px solid #ced4da;
}

@media (max-width: 768px) {
  .config-controls {
    flex-direction: column;
    align-items: stretch;
  }

  .model-info {
    flex-direction: column;
    gap: 10px;
    align-items: stretch;
  }

  .class-tags {
    justify-content: center;
  }
}

.camera-detection {
  /* max-width: 1400px; */
  margin: 0 auto;
  padding: 20px;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 15px;
  border-bottom: 2px solid #eee;
}

.header h2 {
  color: #2c3e50;
  margin: 0;
}

.controls {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.btn-primary,
.btn-secondary,
.btn-success,
.btn-warning,
.btn-info {
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
  font-size: 14px;
  transition: all 0.3s ease;
}

.btn-primary {
  background: #007bff;
  color: white;
}

.btn-secondary {
  background: #6c757d;
  color: white;
}

.btn-success {
  background: #28a745;
  color: white;
}

.btn-warning {
  background: #ffc107;
  color: #212529;
}

.btn-info {
  background: #17a2b8;
  color: white;
}

.btn-primary:hover {
  background: #0056b3;
}

.btn-secondary:hover {
  background: #545b62;
}

.btn-success:hover {
  background: #1e7e34;
}

.btn-warning:hover {
  background: #e0a800;
}

.btn-info:hover {
  background: #138496;
}

.btn-primary:disabled,
.btn-secondary:disabled,
.btn-success:disabled,
.btn-warning:disabled,
.btn-info:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.config-panel {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 8px;
  align-items: center;
}

.config-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 500;
  color: #495057;
}


.config-item input[type="range"] {
  width: 120px;
}

.config-item input[type="number"] {
  width: 80px;
  padding: 4px 8px;
  border: 1px solid #ced4da;
  border-radius: 4px;
}

.content {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 20px;
}

.video-container {
  background: #ffffff;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.video-wrapper {
  position: relative;
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  border-radius: 8px;
  overflow: hidden;
  background: #000;
}

.video-stream,
.detection-stream {
  width: 100%;
  height: auto;
  display: block;
}

.detection-overlay-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 2;
}

.status-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.8);
  color: white;
}

.status-message {
  text-align: center;
}

.status-icon {
  font-size: 48px;
  display: block;
  margin-bottom: 10px;
}

.realtime-indicator {
  position: absolute;
  top: 10px;
  right: 10px;
  background: rgba(220, 53, 69, 0.9);
  color: white;
  padding: 5px 10px;
  border-radius: 15px;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 5px;
}

.indicator-dot {
  width: 8px;
  height: 8px;
  background: white;
  border-radius: 50%;
  animation: pulse 1s infinite;
}

@keyframes pulse {

  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.5;
  }
}

.view-controls {
  margin-top: 15px;
  text-align: center;
  display: flex;
  justify-content: center;
  gap: 20px;
}

.view-controls label {
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
}

.performance-stats {
  display: flex;
  justify-content: space-around;
  margin-top: 15px;
  padding: 10px;
  background: #f8f9fa;
  border-radius: 6px;
}

.performance-stats .stat {
  font-size: 14px;
  font-weight: 500;
  color: #495057;
}

.info-panel {
  background: white;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  height: fit-content;
}

.detection-stats h3 {
  margin-top: 0;
  color: #2c3e50;
  border-bottom: 2px solid #eee;
  padding-bottom: 10px;
}

.stats-grid {
  display: grid;
  gap: 10px;
  margin-bottom: 20px;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #f1f3f4;
}

.stat-label {
  font-weight: 500;
  color: #666;
}

.stat-value {
  color: #333;
  font-weight: 600;
}

.status-ready {
  color: #28a745;
}

.status-streaming {
  color: #007bff;
}

.status-error {
  color: #dc3545;
}

.connection-connected {
  color: #28a745;
}

.connection-disconnected {
  color: #dc3545;
}

.connection-connecting {
  color: #ffc107;
}

.detections-list {
  margin-bottom: 20px;
}

.detections-list h3 {
  color: #2c3e50;
  border-bottom: 2px solid #eee;
  padding-bottom: 10px;
}

.detection-items {
  max-height: 200px;
  overflow-y: auto;
}

.detection-item {
  background: #f8f9fa;
  border-radius: 6px;
  padding: 10px;
  margin-bottom: 8px;
  border-left: 4px solid #007bff;
}

.detection-item.realtime-item {
  border-left-color: #28a745;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.detection-info {
  display: flex;
  justify-content: space-between;
  margin-bottom: 5px;
}

.class-name {
  font-weight: 600;
  color: #007bff;
}

.confidence {
  color: #28a745;
  font-weight: 600;
}

.bbox-info {
  font-size: 12px;
  color: #666;
}

.operation-log h3 {
  color: #2c3e50;
  border-bottom: 2px solid #eee;
  padding-bottom: 10px;
}

.log-items {
  max-height: 200px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  gap: 10px;
  padding: 5px 0;
  font-size: 12px;
  border-bottom: 1px solid #f1f3f4;
}

.log-time {
  color: #6c757d;
  font-weight: 500;
  min-width: 60px;
}

.log-message {
  flex: 1;
}

.log-item.success .log-message {
  color: #28a745;
}

.log-item.error .log-message {
  color: #dc3545;
}

.log-item.info .log-message {
  color: #17a2b8;
}

/* 入侵检测样式 */
.intrusion-section {
  margin-bottom: 20px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 8px;
  border-left: 4px solid #dc3545;
}

.intrusion-section h4 {
  margin-top: 0;
  color: #dc3545;
  font-size: 16px;
}

.intrusion-controls {
  display: flex;
  gap: 20px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 15px;
}

.intrusion-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
}

.switch {
  position: relative;
  display: inline-block;
  width: 50px;
  height: 24px;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ccc;
  transition: .4s;
  border-radius: 24px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: .4s;
  border-radius: 50%;
}

input:checked+.slider {
  background-color: #28a745;
}

input:checked+.slider:before {
  transform: translateX(26px);
}

.switch-label {
  font-weight: 500;
  color: #495057;
}

.scenario-selector {
  display: flex;
  align-items: center;
  gap: 10px;
}

.scenario-selector select {
  padding: 6px 12px;
  border: 1px solid #ced4da;
  border-radius: 4px;
  background: white;
}

.zone-controls {
  display: flex;
  gap: 10px;
}

.zones-list {
  margin-bottom: 20px;
}

.zones-list h5 {
  margin: 0 0 10px 0;
  color: #495057;
  font-size: 14px;
}

.zone-items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.zone-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #e9ecef;
  transition: all 0.3s ease;
}

.zone-item.zone-alarming {
  border-color: #dc3545;
  background: #fff5f5;
  animation: pulse-red 1s infinite;
}

@keyframes pulse-red {

  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(220, 53, 69, 0.4);
  }

  50% {
    box-shadow: 0 0 0 10px rgba(220, 53, 69, 0);
  }
}

.zone-info {
  flex: 1;
}

.zone-name {
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 5px;
}

.zone-stats {
  display: flex;
  gap: 15px;
  font-size: 12px;
}

.zone-count {
  color: #007bff;
  font-weight: 500;
}

.zone-objects {
  color: #6c757d;
}

.zone-actions {
  display: flex;
  gap: 8px;
}

.btn-toggle {
  padding: 4px 12px;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  background: #6c757d;
  color: white;
  transition: all 0.3s ease;
}

.btn-toggle.active {
  background: #28a745;
}

.btn-remove {
  padding: 4px 12px;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  background: #dc3545;
  color: white;
  transition: all 0.3s ease;
}

.btn-remove:hover {
  background: #c82333;
}

.alert-history {
  margin-top: 20px;
}

.alert-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.alert-header h5 {
  margin: 0;
  color: #dc3545;
  font-size: 14px;
}

.btn-clear {
  padding: 4px 8px;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  background: #6c757d;
  color: white;
}

.alert-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 150px;
  overflow-y: auto;
}

.alert-item {
  display: flex;
  gap: 10px;
  padding: 8px;
  background: #fff5f5;
  border-radius: 4px;
  border-left: 3px solid #dc3545;
  animation: fadeIn 0.3s ease;
}

.alert-time {
  color: #6c757d;
  font-weight: 500;
  min-width: 80px;
  font-size: 12px;
}

.alert-zone {
  color: #007bff;
  font-weight: 600;
  font-size: 12px;
}

.alert-count {
  color: #28a745;
  font-weight: 600;
  font-size: 12px;
}

/* 绘制相关样式 */
.zone-drawing-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: auto;
  z-index: 10;
  cursor: crosshair;
}

.drawing-indicator {
  position: absolute;
  top: 50px;
  right: 10px;
  background: rgba(255, 71, 87, 0.9);
  color: white;
  padding: 8px 12px;
  border-radius: 15px;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 11;
}

.drawing-icon {
  font-size: 16px;
}

@media (max-width: 768px) {
  .intrusion-controls {
    flex-direction: column;
    align-items: stretch;
  }

  .zone-item {
    flex-direction: column;
    gap: 10px;
    align-items: stretch;
  }

  .zone-actions {
    justify-content: center;
  }
}
</style>
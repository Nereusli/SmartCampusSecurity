import io from 'socket.io-client'

/**
 * Socket连接服务类
 * 负责管理与后端的WebSocket连接和数据传输
 */
class SocketService {
  constructor(apiBaseUrl = 'http://localhost:5000') {
    this.apiBaseUrl = apiBaseUrl
    this.socket = null
    this.connectionStatus = '未连接'
    this.eventHandlers = new Map()
    this.isProcessing = false
  }

  /**
   * 初始化Socket连接
   * @param {Object} callbacks - 回调函数集合
   */
  initSocket(callbacks = {}) {
    const {
      onStatusChange,
      onLog,
      onRealtimeDetection,
      onDetectionError,
      onAvailableModels,
      onModelSwitched,
      // 入侵检测相关回调
      onIntrusionAlert,
      onIntrusionStatus,
      onIntrusionZones,
      onDetectionScenarios
    } = callbacks

    this.connectionStatus = '连接中'
    onStatusChange?.('连接中')
    onLog?.('正在连接到服务器...', 'info')
    
    this.socket = io(this.apiBaseUrl, {
      transports: ['websocket', 'polling'],
      timeout: 10000,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    })
    
    // 连接成功事件
    this.socket.on('connect', () => {
      this.connectionStatus = '已连接'
      onStatusChange?.('已连接')
      onLog?.('服务器连接成功', 'success')
    })
    
    // 连接断开事件
    this.socket.on('disconnect', (reason) => {
      this.connectionStatus = '未连接'
      onStatusChange?.('未连接')
      onLog?.(`服务器连接断开: ${reason}`, 'error')
    })

    // 重连尝试事件
    this.socket.on('reconnect_attempt', (attemptNumber) => {
      onLog?.(`尝试重连第 ${attemptNumber} 次...`, 'info')
    })

    // 重连成功事件
    this.socket.on('reconnect', (attemptNumber) => {
      onLog?.(`重连成功 (尝试 ${attemptNumber} 次)`, 'success')
    })

    // 重连失败事件
    this.socket.on('reconnect_failed', () => {
      onLog?.('重连失败，请检查网络连接', 'error')
    })
    
    // 实时检测结果事件
    this.socket.on('realtime_detection', (data) => {
      onRealtimeDetection?.(data)
    })
    
    // 实时检测状态事件
    this.socket.on('realtime_status', (data) => {
      onLog?.(data.message, data.status === 'started' ? 'success' : 'info')
    })
    
    // 检测错误事件
    this.socket.on('detection_error', (data) => {
      onLog?.(`检测错误: ${data.error}`, 'error')
      onDetectionError?.(data)
      this.isProcessing = false
    })

    // 可用模型列表事件
    this.socket.on('available_models', (data) => {
      onAvailableModels?.(data)
    })

    // 模型切换事件
    this.socket.on('model_switched', (data) => {
      onModelSwitched?.(data)
    })

    // 入侵检测相关事件
    this.socket.on('intrusion_alert', (data) => {
      onIntrusionAlert?.(data)
    })

    this.socket.on('intrusion_detection_toggled', (data) => {
      onIntrusionStatus?.(data)
      onLog?.(data.message, data.enabled ? 'success' : 'info')
    })

    this.socket.on('intrusion_zone_added', (data) => {
      onIntrusionZones?.(data.zones)
      onLog?.(data.message, data.success ? 'success' : 'error')
    })

    this.socket.on('intrusion_zone_removed', (data) => {
      onIntrusionZones?.(data.zones)
      onLog?.(data.message, data.success ? 'success' : 'error')
    })

    this.socket.on('intrusion_zone_updated', (data) => {
      onIntrusionZones?.(data.zones)
      onLog?.(data.message, data.success ? 'success' : 'error')
    })

    this.socket.on('intrusion_zones', (data) => {
      onIntrusionZones?.(data)
    })

    this.socket.on('intrusion_status', (data) => {
      onIntrusionStatus?.(data)
      onIntrusionZones?.(data.zones)
      onDetectionScenarios?.(data.scenarios)
    })

    this.socket.on('detection_scenarios', (data) => {
      onDetectionScenarios?.(data)
    })

    this.socket.on('alert_history', (data) => {
      // 可以添加警报历史回调
    })

    // 通用错误处理
    this.socket.on('error', (error) => {
      onLog?.(`Socket错误: ${error.message || error}`, 'error')
    })
  }

  /**
   * 切换模型
   * @param {String} modelKey - 模型键名
   */
  switchModel(modelKey) {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('switch_model', { model_key: modelKey })
  }

  /**
   * 获取可用模型列表
   */
  getModels() {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('get_models')
  }

  /**
   * 开始实时检测
   * @param {Object} config - 检测配置
   */
  startRealtime(config = {}) {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('start_realtime', {
      conf_threshold: config.conf_threshold || 0.5,
      ...config
    })
  }

  /**
   * 停止实时检测
   */
  stopRealtime() {
    if (!this.isConnected()) {
      return
    }
    
    this.socket.emit('stop_realtime')
    this.isProcessing = false
  }

  /**
   * 发送帧数据进行检测
   * @param {Object} frameData - 帧数据
   */
  sendFrameData(frameData) {
    if (!this.isConnected() || this.isProcessing) {
      return false
    }
    
    this.isProcessing = true
    this.socket.emit('frame_data', frameData)
    return true
  }

  /**
   * 发送单张图片进行检测
   * @param {Object} imageData - 图片数据
   */
  async detectImage(imageData) {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('检测超时'))
      }, 30000)

      // 发送HTTP请求而不是Socket事件
      fetch(`${this.apiBaseUrl}/api/detect_image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(imageData)
      })
      .then(response => response.json())
      .then(data => {
        clearTimeout(timeout)
        resolve(data)
      })
      .catch(error => {
        clearTimeout(timeout)
        reject(error)
      })
    })
  }

  /**
   * 检查连接状态
   */
  isConnected() {
    return this.socket && this.socket.connected
  }

  /**
   * 获取连接状态
   */
  getConnectionStatus() {
    return this.connectionStatus
  }

  /**
   * 设置处理状态
   */
  setProcessing(processing) {
    this.isProcessing = processing
  }

  /**
   * 获取处理状态
   */
  getProcessing() {
    return this.isProcessing
  }

  /**
   * 添加自定义事件监听器
   */
  on(event, handler) {
    if (this.socket) {
      this.socket.on(event, handler)
    }
  }

  /**
   * 移除事件监听器
   */
  off(event, handler) {
    if (this.socket) {
      this.socket.off(event, handler)
    }
  }

  /**
   * 发送自定义事件
   */
  emit(event, data) {
    if (this.isConnected()) {
      this.socket.emit(event, data)
    }
  }

  /**
   * 断开连接
   */
  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
    }
    this.connectionStatus = '未连接'
    this.isProcessing = false
  }

  /**
   * 重新连接
   */
  reconnect() {
    if (this.socket) {
      this.socket.connect()
    }
  }

  /**
   * 清理资源
   */
  cleanup() {
    this.stopRealtime()
    this.disconnect()
    this.eventHandlers.clear()
  }

  // ========== 入侵检测相关方法 ==========

  /**
   * 启用/禁用入侵检测
   * @param {boolean} enabled - 是否启用
   */
  enableIntrusionDetection(enabled) {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('enable_intrusion_detection', { enabled })
  }

  /**
   * 添加入侵检测区域
   * @param {object} zoneData - 区域数据
   */
  addIntrusionZone(zoneData) {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('add_intrusion_zone', zoneData)
  }

  /**
   * 移除入侵检测区域
   * @param {string} zoneId - 区域ID
   */
  removeIntrusionZone(zoneId) {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('remove_intrusion_zone', { zone_id: zoneId })
  }

  /**
   * 更新入侵检测区域
   * @param {string} zoneId - 区域ID
   * @param {object} updateData - 更新数据
   */
  updateIntrusionZone(zoneId, updateData) {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('update_intrusion_zone', { zone_id: zoneId, ...updateData })
  }

  /**
   * 获取入侵检测区域列表
   */
  getIntrusionZones() {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('get_intrusion_zones')
  }

  /**
   * 获取预定义检测场景
   */
  getDetectionScenarios() {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('get_detection_scenarios')
  }

  /**
   * 获取警报历史
   */
  getAlertHistory() {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('get_alert_history')
  }

  /**
   * 清空警报历史
   */
  clearAlertHistory() {
    if (!this.isConnected()) {
      throw new Error('Socket未连接')
    }
    
    this.socket.emit('clear_alert_history')
  }
}

// 创建单例实例
const socketService = new SocketService()

export default socketService
export { SocketService }
<template>
    <div id="enhanced-viewshed-analysis" class="enhanced-viewshed-analysis" v-draggable="{ handle: '.panel-header' }">
        <div class="panel-header drag-handle">
            <div class="drag-indicator">::::</div>
            <div class="panel-title">
                <i class="title-icon">👁️</i> 增强可视域分析
            </div>
            <button class="panel-close" @click="$emit('close')">×</button>
        </div>

        <div class="panel-content">
            <!-- 标签页导航 -->
            <div class="tab-navigation">
                <div :class="['tab-item', { active: activeTab === 'analysis' }]" @click="activeTab = 'analysis'">
                    <i class="el-icon-view"></i>
                    可视域分析
                </div>
                <div :class="['tab-item', { active: activeTab === 'area' }]" @click="activeTab = 'area'">
                    <i class="el-icon-cpu"></i>
                    面积计算
                </div>
            </div>

            <!-- 可视域分析标签页 -->
            <div v-show="activeTab === 'analysis'" class="tab-content">
                <div class="status-message" v-if="statusMessage">
                    {{ statusMessage }}
                </div>

                <div class="control-section">
                    <div class="control-group">
                        <label>分析模式:</label>
                        <div class="mode-selector">
                            <div :class="['mode-option', { active: analysisMode === 'click' }]"
                                @click="setAnalysisMode('click')">
                                <i class="mode-icon">👆</i>
                                <span>点击选点</span>
                            </div>
                            <div :class="['mode-option', { active: analysisMode === 'camera' }]"
                                @click="setAnalysisMode('camera')">
                                <i class="mode-icon">📹</i>
                                <span>当前相机</span>
                            </div>
                        </div>
                    </div>

                    <div class="control-group">
                        <label>视角范围:</label>
                        <div class="slider-container">
                            <input type="range" min="10" max="120" step="5" v-model.number="viewAngle"
                                :disabled="analysisActive">
                            <span class="slider-value">{{ viewAngle }}°</span>
                        </div>
                    </div>

                    <div class="control-group">
                        <label>可视距离:</label>
                        <div class="input-group">
                            <input type="number" v-model.number="viewDistance" min="100" max="10000" step="100"
                                :disabled="analysisActive">
                            <span class="unit">米</span>
                        </div>
                    </div>

                    <div class="control-group">
                        <label>分析精度:</label>
                        <div class="slider-container">
                            <input type="range" min="1" max="5" step="1" v-model.number="resolution"
                                :disabled="analysisActive">
                            <span class="slider-value">{{ resolution }}°</span>
                        </div>
                    </div>
                </div>

                <div class="action-buttons">
                    <button class="action-btn start-btn" @click="startAnalysis" :disabled="analysisActive || analyzing">
                        {{ analyzing ? '分析中...' : '开始分析' }}
                    </button>
                    <button class="action-btn clear-btn" @click="clearAnalysis" :disabled="analyzing">
                        清除分析
                    </button>
                </div>

                <!-- 分析结果 -->
                <div v-if="analysisResults" class="results-section">
                    <h4>分析结果</h4>
                    <div class="result-item">
                        <span class="result-label">可视区域面积:</span>
                        <span class="result-value">{{ formatArea(analysisResults.visibleArea) }}</span>
                    </div>
                    <div class="result-item">
                        <span class="result-label">可视角度:</span>
                        <span class="result-value">{{ analysisResults.visibleAngle }}°</span>
                    </div>
                    <div class="result-item">
                        <span class="result-label">可视覆盖率:</span>
                        <span class="result-value">{{ formatPercentage(analysisResults.coverage) }}</span>
                    </div>
                </div>
            </div>

            <!-- 面积计算标签页 -->
            <div v-show="activeTab === 'area'" class="tab-content">
                <ViewshedAreaCalculatorPanel :viewer="viewer" :camera="currentCameraData"
                    @results-updated="onAreaCalculationResults" />
            </div>
        </div>
    </div>
</template>

<script>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import * as Cesium from 'cesium'
import * as turf from '@turf/turf'
import ViewshedAreaCalculatorPanel from './ViewshedAreaCalculatorPanel.vue'

export default {
    name: 'EnhancedViewshedAnalysis',
    components: {
        ViewshedAreaCalculatorPanel
    },
    props: {
        viewer: {
            type: Object,
            required: true
        }
    },
    emits: ['close'],
    setup(props, { emit }) {
        // 响应式数据
        const activeTab = ref('analysis')
        const analysisMode = ref('click')
        const viewAngle = ref(90)
        const viewDistance = ref(2000)
        const resolution = ref(2)
        const analysisActive = ref(false)
        const analyzing = ref(false)
        const statusMessage = ref('')
        const analysisResults = ref(null)
        const currentCameraData = ref(null)

        // Cesium 相关变量
        let handler = null
        let viewPoint = null
        let viewDirection = null
        let viewshedEntities = []
        let viewshedLabel = null

        // 计算属性
        const canStartAnalysis = computed(() => {
            return !analysisActive.value && !analyzing.value
        })

        // 方法
        const setAnalysisMode = (mode) => {
            if (analysisActive.value) return

            analysisMode.value = mode
            clearAnalysis()

            if (mode === 'camera') {
                // 使用当前相机参数
                setupCameraMode()
            } else {
                // 使用点击选点模式
                setupClickMode()
            }
        }

        const setupCameraMode = () => {
            const camera = props.viewer.camera
            viewPoint = camera.position.clone()
            viewDirection = Cesium.Cartesian3.add(
                viewPoint,
                Cesium.Cartesian3.multiplyByScalar(camera.direction, 100, new Cesium.Cartesian3()),
                new Cesium.Cartesian3()
            )

            // 更新相机数据供面积计算使用
            currentCameraData.value = {
                position: viewPoint,
                direction: camera.direction,
                fov: camera.frustum.fov || Cesium.Math.toRadians(viewAngle.value),
                aspect: camera.frustum.aspectRatio || 1.0
            }

            statusMessage.value = '已使用当前相机参数，点击开始分析'
        }

        const setupClickMode = () => {
            if (handler) {
                handler.destroy()
            }

            handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas)

            // 点击事件
            handler.setInputAction((event) => {
                const cartesian = props.viewer.scene.pickPosition(event.position)
                if (!Cesium.defined(cartesian)) return

                if (!viewPoint) {
                    viewPoint = cartesian
                    createViewPoint(cartesian)
                    statusMessage.value = '请选择视线方向'
                } else if (!viewDirection) {
                    viewDirection = cartesian

                    // 计算相机参数
                    const direction = Cesium.Cartesian3.subtract(viewDirection, viewPoint, new Cesium.Cartesian3())
                    Cesium.Cartesian3.normalize(direction, direction)

                    currentCameraData.value = {
                        position: viewPoint,
                        direction: direction,
                        fov: Cesium.Math.toRadians(viewAngle.value),
                        aspect: 1.0
                    }

                    statusMessage.value = '点击开始分析或切换到面积计算标签页'
                    analysisActive.value = true
                    handler.destroy()
                    handler = null
                }
            }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

            statusMessage.value = '请点击选择观察点位置'
        }

        const createViewPoint = (position) => {
            const entity = props.viewer.entities.add({
                position: position,
                point: {
                    pixelSize: 10,
                    color: Cesium.Color.YELLOW,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 2,
                    heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
                }
            })
            viewshedEntities.push(entity)
        }

        const startAnalysis = async () => {
            if (!viewPoint || !viewDirection) {
                statusMessage.value = '请先设置观察点和视线方向'
                return
            }

            analyzing.value = true
            statusMessage.value = '正在计算可视域...'

            try {
                const result = await calculateViewshed()
                analysisResults.value = result
                statusMessage.value = '可视域分析完成'
            } catch (error) {
                console.error('可视域分析失败:', error)
                statusMessage.value = '分析失败，请重试'
            } finally {
                analyzing.value = false
            }
        }

        const calculateViewshed = async () => {
            // 基础可视域分析逻辑
            const sectors = Math.floor(viewAngle.value / resolution.value)
            const startAngle = -viewAngle.value / 2
            const angleStep = viewAngle.value / sectors

            let visibleArea = 0
            let visibleAngle = 0
            const visibleSectors = []

            for (let i = 0; i < sectors; i++) {
                const angle = startAngle + i * angleStep
                const endPosition = calculatePositionAtAngle(viewPoint, viewDirection, angle, viewDistance.value)

                if (await isVisible(viewPoint, endPosition)) {
                    visibleSectors.push(i)
                    visibleAngle += angleStep

                    // 简单的扇形面积计算
                    const sectorArea = (Math.PI * viewDistance.value * viewDistance.value * angleStep) / (2 * Math.PI)
                    visibleArea += sectorArea
                }
            }

            // 创建可视化
            createViewshedVisualization(visibleSectors, startAngle, angleStep)

            return {
                visibleArea,
                visibleAngle: Math.round(visibleAngle * 100) / 100,
                coverage: visibleAngle / viewAngle.value,
                totalSectors: sectors,
                visibleSectors: visibleSectors.length
            }
        }

        const calculatePositionAtAngle = (startPos, direction, angle, distance) => {
            // 创建旋转矩阵
            const rotationAxis = Cesium.Cartesian3.UNIT_Z
            const rotationMatrix = Cesium.Matrix3.fromAxisAngle(rotationAxis, Cesium.Math.toRadians(angle))

            // 旋转方向向量
            const rotatedDirection = Cesium.Matrix3.multiplyByVector(rotationMatrix, direction, new Cesium.Cartesian3())
            Cesium.Cartesian3.normalize(rotatedDirection, rotatedDirection)

            // 计算终点位置
            const offset = Cesium.Cartesian3.multiplyByScalar(rotatedDirection, distance, new Cesium.Cartesian3())
            return Cesium.Cartesian3.add(startPos, offset, new Cesium.Cartesian3())
        }

        const isVisible = async (start, end) => {
            // 简化的可见性检查 - 使用射线投射
            const direction = Cesium.Cartesian3.subtract(end, start, new Cesium.Cartesian3())
            Cesium.Cartesian3.normalize(direction, direction)

            const ray = new Cesium.Ray(start, direction)
            const intersection = props.viewer.scene.globe.pick(ray, props.viewer.scene)

            if (!intersection) return true

            const intersectionDistance = Cesium.Cartesian3.distance(start, intersection)
            const targetDistance = Cesium.Cartesian3.distance(start, end)

            return targetDistance <= intersectionDistance
        }

        const createViewshedVisualization = (visibleSectors, startAngle, angleStep) => {
            visibleSectors.forEach(sectorIndex => {
                const angle1 = startAngle + sectorIndex * angleStep
                const angle2 = startAngle + (sectorIndex + 1) * angleStep

                const pos1 = calculatePositionAtAngle(viewPoint, viewDirection, angle1, viewDistance.value)
                const pos2 = calculatePositionAtAngle(viewPoint, viewDirection, angle2, viewDistance.value)

                const entity = props.viewer.entities.add({
                    polygon: {
                        hierarchy: [viewPoint, pos1, pos2],
                        material: Cesium.Color.GREEN.withAlpha(0.3),
                        outline: true,
                        outlineColor: Cesium.Color.GREEN,
                        height: 0
                    }
                })

                viewshedEntities.push(entity)
            })
        }

        const clearAnalysis = () => {
            // 清除所有实体
            viewshedEntities.forEach(entity => {
                props.viewer.entities.remove(entity)
            })
            viewshedEntities = []

            if (viewshedLabel) {
                props.viewer.entities.remove(viewshedLabel)
                viewshedLabel = null
            }

            // 销毁事件处理器
            if (handler) {
                handler.destroy()
                handler = null
            }

            // 重置状态
            viewPoint = null
            viewDirection = null
            analysisActive.value = false
            analyzing.value = false
            analysisResults.value = null
            currentCameraData.value = null
            statusMessage.value = ''
        }

        const onAreaCalculationResults = (results) => {
            // 处理面积计算结果
            console.log('面积计算结果:', results)
        }

        // 格式化函数
        const formatArea = (area) => {
            if (!area) return 'N/A'
            if (area < 10000) {
                return `${area.toFixed(2)} m²`
            } else if (area < 1000000) {
                return `${(area / 10000).toFixed(2)} 公顷`
            } else {
                return `${(area / 1000000).toFixed(2)} km²`
            }
        }

        const formatPercentage = (value) => {
            if (value === null || value === undefined) return 'N/A'
            return `${(value * 100).toFixed(1)}%`
        }

        // 生命周期
        onMounted(() => {
            setupClickMode()
        })

        onBeforeUnmount(() => {
            clearAnalysis()
        })

        // 监听分析模式变化
        watch(analysisMode, (newMode) => {
            setAnalysisMode(newMode)
        })

        return {
            // 响应式数据
            activeTab,
            analysisMode,
            viewAngle,
            viewDistance,
            resolution,
            analysisActive,
            analyzing,
            statusMessage,
            analysisResults,
            currentCameraData,

            // 计算属性
            canStartAnalysis,

            // 方法
            setAnalysisMode,
            startAnalysis,
            clearAnalysis,
            onAreaCalculationResults,
            formatArea,
            formatPercentage
        }
    }
}
</script>

<style scoped>
.enhanced-viewshed-analysis {
    position: fixed;
    top: 80px;
    right: 20px;
    width: 350px;
    max-height: 80vh;
    background: linear-gradient(135deg,
            rgba(26, 32, 46, 0.95) 0%,
            rgba(37, 42, 52, 0.95) 50%,
            rgba(26, 32, 46, 0.95) 100%);
    border: 1px solid rgba(124, 255, 203, 0.3);
    border-radius: 12px;
    backdrop-filter: blur(10px);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    z-index: 1000;
    overflow: hidden;
}

.panel-header {
    background: linear-gradient(90deg,
            rgba(124, 255, 203, 0.2) 0%,
            rgba(124, 255, 203, 0.1) 100%);
    padding: 12px 16px;
    border-bottom: 1px solid rgba(124, 255, 203, 0.3);
    cursor: move;
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.drag-indicator {
    color: rgba(124, 255, 203, 0.6);
    font-size: 12px;
    letter-spacing: 2px;
    font-weight: bold;
}

.panel-title {
    color: rgba(124, 255, 203, 0.9);
    font-size: 16px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
}

.title-icon {
    font-size: 18px;
    font-style: normal;
}

.panel-close {
    background: none;
    border: none;
    color: rgba(255, 255, 255, 0.7);
    font-size: 20px;
    cursor: pointer;
    padding: 0;
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
    transition: all 0.2s;
}

.panel-close:hover {
    background-color: rgba(255, 0, 0, 0.2);
    color: #ff6b6b;
}

.panel-content {
    padding: 16px;
    overflow-y: auto;
    max-height: calc(80vh - 60px);
}

.tab-navigation {
    display: flex;
    margin-bottom: 16px;
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
    padding: 4px;
}

.tab-item {
    flex: 1;
    padding: 8px 12px;
    text-align: center;
    cursor: pointer;
    border-radius: 6px;
    color: rgba(255, 255, 255, 0.7);
    font-size: 14px;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
}

.tab-item:hover {
    background-color: rgba(124, 255, 203, 0.1);
    color: rgba(124, 255, 203, 0.8);
}

.tab-item.active {
    background-color: rgba(124, 255, 203, 0.2);
    color: rgba(124, 255, 203, 0.9);
    font-weight: 500;
}

.tab-content {
    animation: fadeIn 0.3s ease-in-out;
}

@keyframes fadeIn {
    from {
        opacity: 0;
        transform: translateY(10px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.status-message {
    background-color: rgba(124, 255, 203, 0.1);
    border: 1px solid rgba(124, 255, 203, 0.3);
    border-radius: 6px;
    padding: 10px;
    margin-bottom: 16px;
    color: rgba(124, 255, 203, 0.9);
    font-size: 13px;
    text-align: center;
}

.control-section {
    margin-bottom: 16px;
}

.control-group {
    margin-bottom: 12px;
}

.control-group label {
    display: block;
    color: rgba(255, 255, 255, 0.8);
    font-size: 13px;
    margin-bottom: 6px;
    font-weight: 500;
}

.mode-selector {
    display: flex;
    gap: 8px;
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
    font-size: 12px;
}

.mode-option:hover {
    background-color: rgba(255, 255, 255, 0.15);
}

.mode-option.active {
    background-color: rgba(124, 255, 203, 0.2);
    border-color: rgba(124, 255, 203, 0.5);
    color: rgba(124, 255, 203, 0.9);
}

.mode-icon {
    font-size: 16px;
    margin-bottom: 4px;
    font-style: normal;
}

.slider-container {
    display: flex;
    align-items: center;
    gap: 10px;
}

.slider-container input[type="range"] {
    flex: 1;
    height: 4px;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
    outline: none;
    -webkit-appearance: none;
}

.slider-container input[type="range"]::-webkit-slider-thumb {
    appearance: none;
    width: 16px;
    height: 16px;
    background: rgba(124, 255, 203, 0.8);
    border-radius: 50%;
    cursor: pointer;
    border: 2px solid rgba(26, 32, 46, 0.8);
}

.slider-value {
    color: rgba(124, 255, 203, 0.9);
    font-size: 12px;
    font-weight: 500;
    min-width: 40px;
    text-align: right;
}

.input-group {
    display: flex;
    align-items: center;
    gap: 8px;
}

.input-group input[type="number"] {
    flex: 1;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 4px;
    padding: 6px 8px;
    color: rgba(255, 255, 255, 0.9);
    font-size: 13px;
}

.input-group input[type="number"]:focus {
    outline: none;
    border-color: rgba(124, 255, 203, 0.5);
}

.unit {
    color: rgba(255, 255, 255, 0.6);
    font-size: 12px;
}

.action-buttons {
    display: flex;
    gap: 10px;
    margin-bottom: 16px;
}

.action-btn {
    flex: 1;
    padding: 10px 16px;
    border: none;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
}

.start-btn {
    background: linear-gradient(135deg, rgba(124, 255, 203, 0.8), rgba(124, 255, 203, 0.6));
    color: rgba(26, 32, 46, 0.9);
}

.start-btn:hover:not(:disabled) {
    background: linear-gradient(135deg, rgba(124, 255, 203, 0.9), rgba(124, 255, 203, 0.7));
    transform: translateY(-1px);
}

.clear-btn {
    background: rgba(255, 255, 255, 0.1);
    color: rgba(255, 255, 255, 0.8);
    border: 1px solid rgba(255, 255, 255, 0.2);
}

.clear-btn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.15);
}

.action-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.results-section {
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
    padding: 12px;
    border: 1px solid rgba(124, 255, 203, 0.2);
}

.results-section h4 {
    margin: 0 0 10px 0;
    color: rgba(124, 255, 203, 0.9);
    font-size: 14px;
}

.result-item {
    display: flex;
    justify-content: space-between;
    margin-bottom: 6px;
    font-size: 13px;
}

.result-label {
    color: rgba(255, 255, 255, 0.7);
}

.result-value {
    color: rgba(124, 255, 203, 0.9);
    font-weight: 500;
}
</style>

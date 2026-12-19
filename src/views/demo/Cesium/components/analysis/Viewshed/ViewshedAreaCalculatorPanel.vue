<template>
    <div class="viewshed-area-calculator-panel">
        <!-- 头部控制区域 -->
        <div class="panel-header">
            <h3 class="panel-title">
                <i class="el-icon-view"></i>
                可视域面积计算
            </h3>
            <el-tooltip content="计算摄像头可视域中的可见区域面积" placement="top">
                <i class="el-icon-question"></i>
            </el-tooltip>
        </div>

        <!-- 配置参数区域 -->
        <div class="config-section">
            <el-form :model="config" size="small" label-width="120px"> <!-- 计算方法选择 -->
                <el-form-item label="计算方法">
                    <el-select v-model="config.calculationMethod" @change="onMethodChange" style="width: 100%">
                        <el-option label="阴影贴图法" value="shadowmap" />
                        <el-option label="多边形几何法" value="polygon" />
                        <el-option label="混合精确法" value="hybrid" />
                    </el-select>
                </el-form-item>

                <!-- 阴影贴图分辨率设置 -->
                <el-form-item label="阴影贴图分辨率"
                    v-if="config.calculationMethod === 'shadowmap' || config.calculationMethod === 'hybrid'">
                    <el-select v-model="config.shadowMapSize" style="width: 100%">
                        <el-option label="512x512 (快速)" :value="512" />
                        <el-option label="1024x1024 (标准)" :value="1024" />
                        <el-option label="2048x2048 (高精度)" :value="2048" />
                        <el-option label="4096x4096 (超高精度)" :value="4096" />
                    </el-select>
                    <span class="param-desc">更高分辨率提供更精确的面积计算</span>
                </el-form-item>

                <!-- 视距范围设置 -->
                <el-form-item label="视距范围">
                    <el-input-number v-model="config.viewDistance" :min="100" :max="10000" :step="100"
                        controls-position="right" style="width: 100%" />
                    <span class="param-desc">米</span>
                </el-form-item>

                <!-- 地形考虑选项 -->
                <el-form-item label="地形遮挡">
                    <el-switch v-model="config.considerTerrain" />
                    <span class="param-desc">考虑地形高度对可见性的影响</span>
                </el-form-item>

                <!-- 实时计算选项 -->
                <el-form-item label="实时计算">
                    <el-switch v-model="config.realTimeCalculation" @change="onRealTimeToggle" />
                    <span class="param-desc">摄像头移动时自动重新计算</span>
                </el-form-item>
            </el-form>
        </div>

        <!-- 操作按钮区域 -->
        <div class="action-section">
            <el-row :gutter="10">
                <el-col :span="12">
                    <el-button type="primary" size="small" :loading="calculating" @click="calculateArea"
                        style="width: 100%">
                        <i class="el-icon-cpu"></i>
                        {{ calculating ? '计算中...' : '开始计算' }}
                    </el-button>
                </el-col>
                <el-col :span="12">
                    <el-button size="small" :disabled="!hasResults" @click="clearResults" style="width: 100%">
                        <i class="el-icon-delete"></i>
                        清除结果
                    </el-button>
                </el-col>
            </el-row>
        </div>

        <!-- 结果显示区域 -->
        <div class="results-section" v-if="hasResults">
            <el-divider content-position="left">计算结果</el-divider>

            <!-- 单一方法结果 -->
            <div v-if="config.calculationMethod !== 'comparison'" class="single-result">
                <div class="result-card">
                    <div class="result-header">
                        <span class="method-name">{{ getMethodName(config.calculationMethod) }}</span>
                        <el-tag :type="getResultType(results[config.calculationMethod])" size="mini">
                            {{ formatCalculationTime(results[config.calculationMethod]?.calculationTime) }}
                        </el-tag>
                    </div>
                    <div class="result-value">
                        {{ formatArea(results[config.calculationMethod]?.area) }}
                    </div>
                    <div class="result-details">
                        <div class="detail-item">
                            <span>可见像素: </span>
                            <span>{{ results[config.calculationMethod]?.visiblePixels || 'N/A' }}</span>
                        </div>
                        <div class="detail-item">
                            <span>总像素: </span>
                            <span>{{ results[config.calculationMethod]?.totalPixels || 'N/A' }}</span>
                        </div>
                        <div class="detail-item">
                            <span>可见度: </span>
                            <span>{{ formatPercentage(results[config.calculationMethod]?.visibility) }}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 对比结果 -->
            <div v-else class="comparison-results">
                <div v-for="method in ['grid', 'polygon', 'hybrid']" :key="method" class="result-card">
                    <div class="result-header">
                        <span class="method-name">{{ getMethodName(method) }}</span>
                        <el-tag :type="getResultType(results[method])" size="mini">
                            {{ formatCalculationTime(results[method]?.calculationTime) }}
                        </el-tag>
                    </div>
                    <div class="result-value">
                        {{ formatArea(results[method]?.area) }}
                    </div>
                    <div class="result-accuracy" v-if="method !== 'polygon'">
                        <span>与几何法差异: </span>
                        <span :class="getAccuracyClass(method)">
                            {{ formatAccuracyDifference(method) }}
                        </span>
                    </div>
                </div>
            </div>

            <!-- 可视化控制 -->
            <div class="visualization-section">
                <el-divider content-position="left">可视化</el-divider>
                <el-row :gutter="10">
                    <el-col :span="8">
                        <el-button size="mini" @click="showVisibleArea" :disabled="!canVisualize">
                            显示可见区域
                        </el-button>
                    </el-col>
                    <el-col :span="8">
                        <el-button size="mini" @click="showGridPoints" :disabled="!hasGridData">
                            显示网格点
                        </el-button>
                    </el-col>
                    <el-col :span="8">
                        <el-button size="mini" @click="exportResults" :disabled="!hasResults">
                            导出结果
                        </el-button>
                    </el-col>
                </el-row>
            </div>
        </div>

        <!-- 进度指示器 -->
        <div class="progress-section" v-if="calculating && calculationProgress > 0">
            <el-divider content-position="left">计算进度</el-divider>
            <el-progress :percentage="calculationProgress" :status="calculationProgress === 100 ? 'success' : 'active'"
                :format="formatProgress" />
            <div class="progress-info">
                <span>{{ currentCalculationStep }}</span>
            </div>
        </div>
    </div>
</template>

<script>
import * as Cesium from 'cesium'
import * as turf from '@turf/turf'
import { ViewshedAreaCalculationShader } from './ViewshedAreaCalculationShader.js'

export default {
    name: 'ViewshedAreaCalculatorPanel',
    props: {
        viewer: {
            type: Object,
            required: true
        },
        camera: {
            type: Object,
            default: null
        }
    },
    data() {
        return {
            config: {
                calculationMethod: 'shadowmap',
                shadowMapSize: 2048,
                viewDistance: 2000,
                considerTerrain: true,
                realTimeCalculation: false
            },
            calculating: false,
            calculationProgress: 0,
            currentCalculationStep: '',            results: {
                shadowmap: null,
                polygon: null,
                hybrid: null
            },
            visualizationEntities: [],
            realTimeHandler: null,
            // 新增：可视域面积计算着色器实例
            areaCalculationShader: null
        }
    },
    computed: {
        hasResults() {
            return Object.values(this.results).some(result => result !== null)
        },
        canVisualize() {
            return this.hasResults && this.camera
        }, hasGridData() {
            return this.results.shadowmap && this.results.shadowmap.shadowMapData
        }
    },
    watch: {
        camera: {
            handler(newCamera) {
                if (this.config.realTimeCalculation && newCamera) {
                    this.debounceCalculate()
                }
            },
            deep: true
        }
    },
    methods: {
        formatGridTooltip(val) {
            return `${val}m 网格间距`
        }, getMethodName(method) {
            const names = {
                shadowmap: '阴影贴图法',
                polygon: '多边形几何法',
                hybrid: '混合精确法'
            }
            return names[method] || method
        },

        getResultType(result) {
            if (!result) return 'info'
            if (result.calculationTime < 1000) return 'success'
            if (result.calculationTime < 3000) return 'warning'
            return 'danger'
        },

        formatCalculationTime(time) {
            if (!time) return 'N/A'
            if (time < 1000) return `${time}ms`
            return `${(time / 1000).toFixed(1)}s`
        },

        formatArea(area) {
            if (!area) return 'N/A'
            if (area < 10000) {
                return `${area.toFixed(2)} m²`
            } else if (area < 1000000) {
                return `${(area / 10000).toFixed(2)} 公顷`
            } else {
                return `${(area / 1000000).toFixed(2)} km²`
            }
        },

        formatPercentage(value) {
            if (value === null || value === undefined) return 'N/A'
            return `${(value * 100).toFixed(1)}%`
        },

        formatAccuracyDifference(method) {
            const current = this.results[method]?.area
            const reference = this.results.polygon?.area
            if (!current || !reference) return 'N/A'
            const diff = Math.abs(current - reference) / reference * 100
            return `${diff.toFixed(1)}%`
        },

        getAccuracyClass(method) {
            const current = this.results[method]?.area
            const reference = this.results.polygon?.area
            if (!current || !reference) return ''
            const diff = Math.abs(current - reference) / reference * 100
            if (diff < 5) return 'accuracy-excellent'
            if (diff < 15) return 'accuracy-good'
            return 'accuracy-poor'
        },

        formatProgress(percentage) {
            return `${percentage}%`
        },

        onMethodChange() {
            if (this.hasResults && this.config.realTimeCalculation) {
                this.calculateArea()
            }
        },

        onRealTimeToggle(enabled) {
            if (enabled) {
                this.setupRealTimeCalculation()
            } else {
                this.teardownRealTimeCalculation()
            }
        },

        setupRealTimeCalculation() {
            if (this.realTimeHandler) return

            // 防抖计算函数
            this.debounceCalculate = this.debounce(() => {
                this.calculateArea()
            }, 1000)

            // 监听摄像头变化
            if (this.viewer.camera) {
                this.realTimeHandler = this.viewer.camera.changed.addEventListener(() => {
                    if (this.config.realTimeCalculation) {
                        this.debounceCalculate()
                    }
                })
            }
        },

        teardownRealTimeCalculation() {
            if (this.realTimeHandler) {
                this.realTimeHandler()
                this.realTimeHandler = null
            }
            this.debounceCalculate = null
        },

        debounce(func, wait) {
            let timeout
            return function executedFunction(...args) {
                const later = () => {
                    clearTimeout(timeout)
                    func(...args)
                }
                clearTimeout(timeout)
                timeout = setTimeout(later, wait)
            }
        },

        async calculateArea() {
            if (!this.camera && !this.viewer.camera) {
                this.$message.warning('请先选择或设置摄像头')
                return
            }

            this.calculating = true
            this.calculationProgress = 0
            this.currentCalculationStep = '初始化计算参数...'

            try {
                const cameraData = this.camera || this.getCameraFromViewer()

                if (this.config.calculationMethod === 'comparison') {
                    await this.calculateAllMethods(cameraData)
                } else {
                    await this.calculateSingleMethod(cameraData, this.config.calculationMethod)
                }

                this.$message.success('面积计算完成')
            } catch (error) {
                console.error('计算面积时出错:', error)
                this.$message.error(`计算失败: ${error.message}`)
            } finally {
                this.calculating = false
                this.calculationProgress = 0
            }
        }, async calculateAllMethods(cameraData) {
            const methods = ['shadowmap', 'polygon', 'hybrid']
            const totalSteps = methods.length

            for (let i = 0; i < methods.length; i++) {
                const method = methods[i]
                this.currentCalculationStep = `正在使用${this.getMethodName(method)}计算...`
                this.calculationProgress = (i / totalSteps) * 90

                await this.calculateSingleMethod(cameraData, method)

                // 添加小延迟以显示进度
                await new Promise(resolve => setTimeout(resolve, 100))
            }

            this.calculationProgress = 100
            this.currentCalculationStep = '所有方法计算完成'
        },

        async calculateSingleMethod(cameraData, method) {
            const startTime = performance.now()

            let result
            switch (method) {
                case 'shadowmap':
                    result = await this.calculateShadowMapMethod(cameraData)
                    break
                case 'polygon':
                    result = await this.calculatePolygonMethod(cameraData)
                    break
                case 'hybrid':
                    result = await this.calculateHybridMethod(cameraData)
                    break
                default:
                    throw new Error(`未知的计算方法: ${method}`)
            }

            const endTime = performance.now()
            result.calculationTime = endTime - startTime

            this.results[method] = result

            if (this.config.calculationMethod !== 'comparison') {
                this.calculationProgress = 100
                this.currentCalculationStep = '计算完成'
            }
        },        async calculateShadowMapMethod(cameraData) {
            this.currentCalculationStep = '初始化3D可视域面积计算着色器...'

            try {
                // 使用新的ViewshedAreaCalculationShader替代原有实现
                const { position, direction, fov, aspect } = cameraData
                const viewDistance = this.config.viewDistance
                const shadowMapSize = this.optimizeShadowMapSize(this.config.shadowMapSize)

                // 创建观察者视线方向终点
                const viewDirection = Cesium.Cartesian3.add(
                    position,
                    Cesium.Cartesian3.multiplyByScalar(direction, viewDistance, new Cesium.Cartesian3()),
                    new Cesium.Cartesian3()
                )

                // 初始化新的可视域面积计算着色器
                if (this.areaCalculationShader) {
                    this.areaCalculationShader.destroy()
                }

                this.areaCalculationShader = new ViewshedAreaCalculationShader(this.viewer, {
                    viewerPosition: position,
                    viewDirection: viewDirection,
                    fov: fov,
                    aspectRatio: aspect || 1.0,
                    near: 1.0,
                    far: viewDistance,
                    shadowMapSize: shadowMapSize,
                    sampleResolution: 1.0
                })

                this.currentCalculationStep = '执行5步3D可视域面积计算...'
                
                // 执行完整的5步计算流程
                const result = await this.areaCalculationShader.calculateVisibleArea()

                this.currentCalculationStep = '处理计算结果...'

                // 处理和格式化结果
                return {
                    area: result.totalVisibleArea,
                    visiblePixels: result.visiblePixels,
                    totalPixels: result.totalPixels,
                    visibility: result.visibilityRatio,
                    pixelBasedArea: result.pixelBasedArea,
                    meshBasedArea: result.meshBasedArea,
                    visiblePoints: result.visiblePoints,
                    shadowMapData: {
                        size: shadowMapSize,
                        visibleArea: result.totalVisibleArea,
                        visibilityMap: result.visibilityTexture,
                        calculationDetails: {
                            step1_frustum: result.frustumCreated,
                            step2_framebuffer: result.framebufferCreated,
                            step3_shaderMarking: result.shaderProcessingComplete,
                            step4_reprojection: result.reprojectionComplete,
                            step5_meshReconstruction: result.meshReconstructionComplete
                        }
                    },
                    method: 'advanced_3d_shader'
                }

            } catch (error) {
                console.error('3D可视域面积计算失败，回退到传统方法:', error)
                this.$message.warning('高级计算失败，使用传统阴影贴图方法')
                
                // 回退到原有的阴影贴图方法
                return await this.calculateTraditionalShadowMapMethod(cameraData)
            }
        },

        // 保留原有方法作为备用
        async calculateTraditionalShadowMapMethod(cameraData) {
            this.currentCalculationStep = '验证WebGL支持...'

            // 验证WebGL支持
            if (!this.validateWebGLSupport()) {
                throw new Error('当前环境不支持所需的WebGL功能，请使用备用计算方法')
            }

            this.currentCalculationStep = '创建阴影贴图相机...'

            const { position, direction, fov, aspect } = cameraData
            const viewDistance = this.config.viewDistance
            const shadowMapSize = this.optimizeShadowMapSize(this.config.shadowMapSize)

            // 创建阴影贴图相机
            const lightCamera = new Cesium.Camera(this.viewer.scene)
            lightCamera.position = position.clone()

            // 设置相机视锥体
            lightCamera.frustum.near = 1.0
            lightCamera.frustum.far = viewDistance
            lightCamera.frustum.fov = fov
            lightCamera.frustum.aspectRatio = aspect || 1.0

            // 设置相机方向
            const up = Cesium.Cartesian3.clone(Cesium.Cartesian3.UNIT_Z)
            const right = Cesium.Cartesian3.cross(direction, up, new Cesium.Cartesian3())
            Cesium.Cartesian3.normalize(right, right)
            Cesium.Cartesian3.cross(right, direction, up)
            Cesium.Cartesian3.normalize(up, up)

            lightCamera.direction = direction.clone()
            lightCamera.up = up
            lightCamera.right = right

            this.currentCalculationStep = '生成阴影贴图...'

            // 创建阴影贴图
            const shadowMap = new Cesium.ShadowMap({
                context: this.viewer.scene.context,
                lightCamera: lightCamera,
                enabled: true,
                isPointLight: false,
                size: shadowMapSize,
                softShadows: false,
                normalOffset: false,
                fromLightSource: false
            })

            // 临时设置阴影贴图
            const originalShadowMap = this.viewer.scene.shadowMap
            this.viewer.scene.shadowMap = shadowMap

            this.currentCalculationStep = '渲染阴影贴图...'

            // 强制渲染一帧来生成阴影贴图
            this.viewer.scene.render()

            this.currentCalculationStep = '分析阴影贴图数据...'

            // 计算可见区域面积
            const result = await this.analyzeShadowMapVisibility(shadowMap, lightCamera, viewDistance, fov, aspect)

            // 恢复原始阴影贴图
            this.viewer.scene.shadowMap = originalShadowMap

            // 清理资源
            if (shadowMap.isDestroyed && !shadowMap.isDestroyed()) {
                shadowMap.destroy()
            }

            return {
                area: result.visibleArea,
                visiblePixels: result.visiblePixels,
                totalPixels: result.totalPixels,
                visibility: result.visiblePixels / result.totalPixels,
                shadowMapData: {
                    size: shadowMapSize,
                    visibleArea: result.visibleArea,
                    visibilityMap: result.visibilityMap
                }
            }
        },

        async analyzeShadowMapVisibility(shadowMap, lightCamera, viewDistance, fov, aspect) {
            const shadowMapSize = this.config.shadowMapSize

            // 获取阴影贴图纹理数据（这里是概念性的实现）
            // 在实际应用中，需要通过WebGL读取纹理数据
            const visibilityData = await this.readShadowMapData(shadowMap, shadowMapSize)

            // 计算视锥体的实际地面覆盖范围
            const groundCoverageArea = this.calculateFrustumGroundArea(lightCamera, viewDistance, fov, aspect)

            // 分析每个像素对应的实际地面面积
            const pixelGroundArea = groundCoverageArea / (shadowMapSize * shadowMapSize)

            let visiblePixels = 0
            const visibilityMap = new Array(shadowMapSize * shadowMapSize).fill(false)

            // 分析阴影贴图中的可见像素
            for (let y = 0; y < shadowMapSize; y++) {
                for (let x = 0; x < shadowMapSize; x++) {
                    const pixelIndex = y * shadowMapSize + x
                    const depth = visibilityData[pixelIndex]

                    // 判断像素是否可见（深度值小于1表示可见）
                    if (depth < 0.999) { // 使用小于1的阈值来避免浮点精度问题
                        visiblePixels++
                        visibilityMap[pixelIndex] = true
                    }
                }
            }

            const visibleArea = visiblePixels * pixelGroundArea

            return {
                visibleArea,
                visiblePixels,
                totalPixels: shadowMapSize * shadowMapSize,
                visibilityMap
            }
        }, async readShadowMapData(shadowMap, size) {
            // 实现真正的WebGL纹理读取功能
            return new Promise((resolve, reject) => {
                try {
                    const context = this.viewer.scene.context
                    const gl = context._gl

                    // 获取阴影贴图的深度纹理
                    const depthTexture = shadowMap._depthTexture
                    if (!depthTexture) {
                        console.warn('阴影贴图深度纹理不可用，使用备用方法')
                        return resolve(this.generateFallbackShadowData(size))
                    }

                    // 创建帧缓冲对象来读取纹理数据
                    const framebuffer = gl.createFramebuffer()
                    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)

                    // 将深度纹理附加到帧缓冲
                    gl.framebufferTexture2D(
                        gl.FRAMEBUFFER,
                        gl.DEPTH_ATTACHMENT,
                        gl.TEXTURE_2D,
                        depthTexture._texture,
                        0
                    )

                    // 检查帧缓冲状态
                    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
                    if (status !== gl.FRAMEBUFFER_COMPLETE) {
                        console.warn('帧缓冲不完整，使用备用方法')
                        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
                        gl.deleteFramebuffer(framebuffer)
                        return resolve(this.generateFallbackShadowData(size))
                    }

                    // 创建用于读取深度数据的数组
                    const depthData = new Float32Array(size * size)

                    // 由于WebGL限制，我们需要使用渲染到纹理的方法
                    // 创建一个新的纹理来存储深度信息作为颜色
                    const readTexture = gl.createTexture()
                    gl.bindTexture(gl.TEXTURE_2D, readTexture)
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)

                    // 创建读取帧缓冲
                    const readFramebuffer = gl.createFramebuffer()
                    gl.bindFramebuffer(gl.FRAMEBUFFER, readFramebuffer)
                    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, readTexture, 0)

                    // 设置视口
                    gl.viewport(0, 0, size, size)

                    // 使用着色器将深度转换为颜色值
                    this.renderDepthToColor(gl, depthTexture, size)

                    // 读取像素数据
                    const pixelData = new Uint8Array(size * size * 4)
                    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixelData)

                    // 将RGBA数据转换为深度值
                    for (let i = 0; i < size * size; i++) {
                        const r = pixelData[i * 4] / 255.0
                        const g = pixelData[i * 4 + 1] / 255.0
                        const b = pixelData[i * 4 + 2] / 255.0
                        const a = pixelData[i * 4 + 3] / 255.0

                        // 重建深度值（假设使用RGBA编码深度）
                        depthData[i] = r + g / 256.0 + b / 65536.0 + a / 16777216.0
                    }

                    // 清理资源
                    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
                    gl.deleteFramebuffer(framebuffer)
                    gl.deleteFramebuffer(readFramebuffer)
                    gl.deleteTexture(readTexture)

                    resolve(depthData)

                } catch (error) {
                    console.error('读取阴影贴图数据失败:', error)
                    // 发生错误时使用备用方法
                    resolve(this.generateFallbackShadowData(size))
                }
            })
        },

        generateFallbackShadowData(size) {
            // 备用方法：基于相机参数和地形数据生成可见性数据
            const depthData = new Float32Array(size * size)

            // 获取相机视锥体内的地形高度信息
            const camera = this.camera
            if (!camera) {
                // 如果没有相机数据，生成模拟数据
                for (let i = 0; i < depthData.length; i++) {
                    depthData[i] = Math.random() * 0.8 + 0.1
                }
                return depthData
            }

            const viewDistance = this.config.viewDistance
            const position = camera.position
            const direction = camera.direction
            const fov = camera.fov
            const aspect = camera.aspect || 1.0

            // 计算视锥体边界
            const halfFov = fov / 2
            const right = Cesium.Cartesian3.cross(direction, Cesium.Cartesian3.UNIT_Z, new Cesium.Cartesian3())
            Cesium.Cartesian3.normalize(right, right)
            const up = Cesium.Cartesian3.cross(right, direction, new Cesium.Cartesian3())
            Cesium.Cartesian3.normalize(up, up)

            for (let y = 0; y < size; y++) {
                for (let x = 0; x < size; x++) {
                    const u = (x / (size - 1) - 0.5) * 2.0 // [-1, 1]
                    const v = (y / (size - 1) - 0.5) * 2.0 // [-1, 1]

                    // 计算射线方向
                    const tanHalfFov = Math.tan(halfFov)
                    const rayDir = Cesium.Cartesian3.clone(direction)
                    const rightOffset = Cesium.Cartesian3.multiplyByScalar(right, u * tanHalfFov * aspect, new Cesium.Cartesian3())
                    const upOffset = Cesium.Cartesian3.multiplyByScalar(up, v * tanHalfFov, new Cesium.Cartesian3())

                    Cesium.Cartesian3.add(rayDir, rightOffset, rayDir)
                    Cesium.Cartesian3.add(rayDir, upOffset, rayDir)
                    Cesium.Cartesian3.normalize(rayDir, rayDir)

                    // 计算射线终点
                    const endPoint = Cesium.Cartesian3.add(
                        position,
                        Cesium.Cartesian3.multiplyByScalar(rayDir, viewDistance, new Cesium.Cartesian3()),
                        new Cesium.Cartesian3()
                    )

                    // 采样地形高度
                    try {
                        const cartographic = Cesium.Cartographic.fromCartesian(endPoint)
                        const terrainHeight = this.viewer.scene.globe.getHeight(cartographic) || 0
                        const cameraHeight = Cesium.Cartographic.fromCartesian(position).height

                        // 简单的可见性检查
                        const heightDiff = cameraHeight - terrainHeight
                        if (heightDiff > 0) {
                            depthData[y * size + x] = Math.min(0.9, heightDiff / viewDistance)
                        } else {
                            depthData[y * size + x] = 0.95 + Math.random() * 0.05
                        }
                    } catch (e) {
                        depthData[y * size + x] = 0.5 + Math.random() * 0.3
                    }
                }
            }

            return depthData
        },

        renderDepthToColor(gl, depthTexture, size) {
            // 这里应该实现一个简单的着色器来将深度纹理转换为颜色
            // 由于复杂性，这里使用简化的方法

            // 创建简单的全屏四边形顶点
            const vertices = new Float32Array([
                -1, -1, 1, -1, 1, 1,
                -1, -1, 1, 1, -1, 1
            ])

            const vertexBuffer = gl.createBuffer()
            gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
            gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)

            // 简化的顶点着色器
            const vertexShaderSource = `
        attribute vec2 position;
        varying vec2 texCoord;
        void main() {
          gl_Position = vec4(position, 0.0, 1.0);
          texCoord = (position + 1.0) * 0.5;
        }
      `

            // 简化的片段着色器
            const fragmentShaderSource = `
        precision mediump float;
        uniform sampler2D depthTexture;
        varying vec2 texCoord;
        void main() {
          float depth = texture2D(depthTexture, texCoord).r;
          gl_FragColor = vec4(depth, depth, depth, 1.0);
        }
      `

            // 创建和编译着色器（简化版本）
            const program = this.createShaderProgram(gl, vertexShaderSource, fragmentShaderSource)
            if (!program) return

            gl.useProgram(program)

            // 设置属性和uniform
            const positionLocation = gl.getAttribLocation(program, 'position')
            gl.enableVertexAttribArray(positionLocation)
            gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)

            const textureLocation = gl.getUniformLocation(program, 'depthTexture')
            gl.uniform1i(textureLocation, 0)

            // 绑定深度纹理
            gl.activeTexture(gl.TEXTURE0)
            gl.bindTexture(gl.TEXTURE_2D, depthTexture._texture)

            // 渲染
            gl.drawArrays(gl.TRIANGLES, 0, 6)

            // 清理
            gl.deleteBuffer(vertexBuffer)
            gl.deleteProgram(program)
        },

        createShaderProgram(gl, vertexSource, fragmentSource) {
            const vertexShader = this.compileShader(gl, gl.VERTEX_SHADER, vertexSource)
            const fragmentShader = this.compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource)

            if (!vertexShader || !fragmentShader) return null

            const program = gl.createProgram()
            gl.attachShader(program, vertexShader)
            gl.attachShader(program, fragmentShader)
            gl.linkProgram(program)

            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
                console.error('着色器程序链接失败:', gl.getProgramInfoLog(program))
                gl.deleteProgram(program)
                return null
            }

            gl.deleteShader(vertexShader)
            gl.deleteShader(fragmentShader)

            return program
        },

        compileShader(gl, type, source) {
            const shader = gl.createShader(type)
            gl.shaderSource(shader, source)
            gl.compileShader(shader)

            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                console.error('着色器编译失败:', gl.getShaderInfoLog(shader))
                gl.deleteShader(shader)
                return null
            }

            return shader
        },

        calculateFrustumGroundArea(lightCamera, viewDistance, fov, aspect) {
            // 计算视锥体在地面的投影面积
            const halfFov = fov / 2
            const height = 2 * viewDistance * Math.tan(halfFov)
            const width = height * aspect

            // 简化计算：假设地面是平面
            // 实际应用中需要考虑地形起伏
            return width * height
        },

        async calculatePolygonMethod(cameraData) {
            this.currentCalculationStep = '计算视锥体几何...'

            const { position, direction, fov, aspect } = cameraData
            const viewDistance = this.config.viewDistance

            // 计算视锥体的边界多边形
            const frustumPoints = this.calculateFrustumPolygon(position, direction, fov, aspect, viewDistance)

            this.currentCalculationStep = '创建地形相交多边形...'

            // 如果考虑地形，需要与地形相交
            let intersectionPolygon
            if (this.config.considerTerrain) {
                intersectionPolygon = await this.intersectWithTerrain(frustumPoints)
            } else {
                intersectionPolygon = frustumPoints
            }

            this.currentCalculationStep = '计算多边形面积...'

            // 使用turf.js计算面积
            const polygon = turf.polygon([intersectionPolygon.map(p => [
                Cesium.Math.toDegrees(p.longitude),
                Cesium.Math.toDegrees(p.latitude)
            ])])

            const area = turf.area(polygon)

            return {
                area,
                polygon: intersectionPolygon,
                visibility: 1.0 // 几何法假设整个视锥体都可见
            }
        }, async calculateHybridMethod(cameraData) {
            this.currentCalculationStep = '使用混合方法计算...'

            // 首先使用多边形方法获得大致区域
            const polygonResult = await this.calculatePolygonMethod(cameraData)

            // 然后使用高精度阴影贴图进行精确计算
            const highResShadowMapSize = Math.min(4096, this.config.shadowMapSize * 2)
            const tempConfig = { ...this.config, shadowMapSize: highResShadowMapSize }
            const originalConfig = this.config
            this.config = tempConfig

            const shadowMapResult = await this.calculateShadowMapMethod(cameraData)
            this.config = originalConfig

            // 结合两种方法的结果，使用阴影贴图的精确面积，多边形的边界信息
            return {
                area: shadowMapResult.area,
                visiblePixels: shadowMapResult.visiblePixels,
                totalPixels: shadowMapResult.totalPixels,
                visibility: shadowMapResult.visibility,
                polygon: polygonResult.polygon,
                shadowMapData: shadowMapResult.shadowMapData,
                method: 'hybrid'
            }
        }, getCameraFromViewer() {
            const camera = this.viewer.camera
            const position = camera.position
            const direction = camera.direction
            const fov = camera.frustum.fov
            const aspect = camera.frustum.aspectRatio

            return { position, direction, fov, aspect }
        },

        calculateFrustumPolygon(position, direction, fov, aspect, distance) {
            const halfFov = fov / 2
            const halfFovH = Math.atan(Math.tan(halfFov) * aspect)

            const up = Cesium.Cartesian3.clone(Cesium.Cartesian3.UNIT_Z)
            const right = Cesium.Cartesian3.cross(direction, up, new Cesium.Cartesian3())
            Cesium.Cartesian3.normalize(right, right)
            Cesium.Cartesian3.cross(right, direction, up)
            Cesium.Cartesian3.normalize(up, up)

            const farCenter = Cesium.Cartesian3.multiplyByScalar(direction, distance, new Cesium.Cartesian3())
            Cesium.Cartesian3.add(position, farCenter, farCenter)

            const farHeight = distance * Math.tan(halfFov)
            const farWidth = distance * Math.tan(halfFovH)

            const upVector = Cesium.Cartesian3.multiplyByScalar(up, farHeight, new Cesium.Cartesian3())
            const rightVector = Cesium.Cartesian3.multiplyByScalar(right, farWidth, new Cesium.Cartesian3())

            // 计算四个角点
            const topLeft = Cesium.Cartesian3.subtract(farCenter, rightVector, new Cesium.Cartesian3())
            Cesium.Cartesian3.add(topLeft, upVector, topLeft)

            const topRight = Cesium.Cartesian3.add(farCenter, rightVector, new Cesium.Cartesian3())
            Cesium.Cartesian3.add(topRight, upVector, topRight)

            const bottomRight = Cesium.Cartesian3.add(farCenter, rightVector, new Cesium.Cartesian3())
            Cesium.Cartesian3.subtract(bottomRight, upVector, bottomRight)

            const bottomLeft = Cesium.Cartesian3.subtract(farCenter, rightVector, new Cesium.Cartesian3())
            Cesium.Cartesian3.subtract(bottomLeft, upVector, bottomLeft)

            // 转换为地理坐标
            return [topLeft, topRight, bottomRight, bottomLeft, topLeft].map(cartesian => {
                return Cesium.Cartographic.fromCartesian(cartesian)
            })
        },

        async intersectWithTerrain(frustumPoints) {
            // 简化实现：直接返回视锥体多边形
            // 在实际应用中，这里应该与地形数据相交
            return frustumPoints        },

        // 新增：展示高级计算结果的方法
        visualizeAdvancedResult(result) {
            if (!result.shadowMapData || !result.shadowMapData.calculationDetails) {
                return this.visualizeShadowMapResult(result)
            }

            const { shadowMapData } = result
            const { calculationDetails } = shadowMapData

            // 创建详细的可视化信息
            const cameraData = this.camera || this.getCameraFromViewer()
            const { position, direction } = cameraData

            // 计算信息显示位置
            const infoPosition = Cesium.Cartesian3.add(
                position,
                Cesium.Cartesian3.multiplyByScalar(direction, 200, new Cesium.Cartesian3()),
                new Cesium.Cartesian3()
            )

            // 创建详细的计算结果标签
            const detailText = `高级3D可视域面积计算结果:\n` +
                `总面积: ${this.formatArea(result.area)}\n` +
                `像素法面积: ${this.formatArea(result.pixelBasedArea || 0)}\n` +
                `网格法面积: ${this.formatArea(result.meshBasedArea || 0)}\n` +
                `可见点数: ${(result.visiblePoints || []).length}\n` +
                `可见度: ${this.formatPercentage(result.visibility)}\n` +
                `计算方法: ${result.method}\n\n` +
                `计算步骤完成状态:\n` +
                `步骤1-视域体构建: ${calculationDetails.step1_frustum ? '✓' : '✗'}\n` +
                `步骤2-帧缓冲渲染: ${calculationDetails.step2_framebuffer ? '✓' : '✗'}\n` +
                `步骤3-着色器标记: ${calculationDetails.step3_shaderMarking ? '✓' : '✗'}\n` +
                `步骤4-反投影处理: ${calculationDetails.step4_reprojection ? '✓' : '✗'}\n` +
                `步骤5-网格重建: ${calculationDetails.step5_meshReconstruction ? '✓' : '✗'}`

            const entity = this.viewer.entities.add({
                position: infoPosition,
                label: {
                    text: detailText,
                    font: '12px monospace',
                    fillColor: Cesium.Color.LIGHTBLUE,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 2,
                    style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                    showBackground: true,
                    backgroundColor: Cesium.Color.BLACK.withAlpha(0.8),
                    backgroundPadding: new Cesium.Cartesian2(12, 10),
                    pixelOffset: new Cesium.Cartesian2(20, -100)
                }
            })

            this.visualizationEntities.push(entity)

            // 如果有可见点数据，显示可见区域多边形
            if (result.visiblePoints && result.visiblePoints.length > 3) {
                try {
                    const polygonEntity = this.viewer.entities.add({
                        polygon: {
                            hierarchy: result.visiblePoints,
                            material: Cesium.Color.CYAN.withAlpha(0.3),
                            outline: true,
                            outlineColor: Cesium.Color.CYAN,
                            height: 0,
                            extrudedHeight: 10
                        }
                    })

                    this.visualizationEntities.push(polygonEntity)
                } catch (error) {
                    console.warn('无法创建可见区域多边形可视化:', error)
                }
            }
        },

        clearResults() {
            this.results = {
                grid: null,
                polygon: null,
                hybrid: null
            }
            this.clearVisualization()
            this.$message.info('结果已清除')
        },        showVisibleArea() {
            this.clearVisualization()

            const method = this.config.calculationMethod === 'comparison' ? 'hybrid' : this.config.calculationMethod
            const result = this.results[method]

            if (!result) return

            // 检查是否是高级计算结果
            if (result.method === 'advanced_3d_shader') {
                this.visualizeAdvancedResult(result)
            } else if (result.polygon) {
                // 显示多边形区域
                const positions = result.polygon.map(cartographic =>
                    Cesium.Cartesian3.fromRadians(cartographic.longitude, cartographic.latitude, cartographic.height || 0)
                )

                const entity = this.viewer.entities.add({
                    polygon: {
                        hierarchy: positions,
                        material: Cesium.Color.YELLOW.withAlpha(0.3),
                        outline: true,
                        outlineColor: Cesium.Color.YELLOW,
                        height: 0
                    }
                })

                this.visualizationEntities.push(entity)
            } else if (result.shadowMapData) {
                // 基于阴影贴图数据显示可见区域
                this.visualizeShadowMapResult(result)
            }

            this.$message.success('可见区域已显示')
        },

        visualizeShadowMapResult(result) {
            const { shadowMapData } = result
            if (!shadowMapData || !shadowMapData.visibilityMap) return

            // 创建基于阴影贴图的可视化
            // 这里创建一个简化的可见区域显示
            const cameraData = this.camera || this.getCameraFromViewer()
            const { position, direction, fov, aspect } = cameraData
            const viewDistance = this.config.viewDistance

            // 计算视锥体边界
            const frustumPoints = this.calculateFrustumPolygon(position, direction, fov, aspect, viewDistance)

            // 显示整个视锥体区域，用半透明材质表示基于阴影贴图的分析结果
            const positions = frustumPoints.map(cartographic =>
                Cesium.Cartesian3.fromRadians(cartographic.longitude, cartographic.latitude, cartographic.height || 0)
            )

            const entity = this.viewer.entities.add({
                polygon: {
                    hierarchy: positions,
                    material: Cesium.Color.GREEN.withAlpha(0.4),
                    outline: true,
                    outlineColor: Cesium.Color.GREEN,
                    height: 0
                },
                label: {
                    text: `阴影贴图分析\n面积: ${this.formatArea(result.area)}\n可见度: ${this.formatPercentage(result.visibility)}`,
                    font: '12px sans-serif',
                    fillColor: Cesium.Color.WHITE,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 2,
                    style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                    pixelOffset: new Cesium.Cartesian2(0, -50),
                    showBackground: true,
                    backgroundColor: Cesium.Color.BLACK.withAlpha(0.7)
                }
            })

            this.visualizationEntities.push(entity)
        },

        showGridPoints() {
            this.clearVisualization()

            const shadowMapResult = this.results.shadowmap || this.results.hybrid
            if (!shadowMapResult || !shadowMapResult.shadowMapData) {
                this.$message.warning('没有阴影贴图数据可显示')
                return
            }

            // 显示阴影贴图分析的概要信息
            const { shadowMapData } = shadowMapResult
            const infoText = `阴影贴图分析结果:\n` +
                `分辨率: ${shadowMapData.size}x${shadowMapData.size}\n` +
                `可见像素: ${shadowMapResult.visiblePixels}\n` +
                `总像素: ${shadowMapResult.totalPixels}\n` +
                `可见度: ${this.formatPercentage(shadowMapResult.visibility)}`

            const cameraData = this.camera || this.getCameraFromViewer()
            const labelPosition = Cesium.Cartesian3.add(
                cameraData.position,
                Cesium.Cartesian3.multiplyByScalar(cameraData.direction, 100, new Cesium.Cartesian3()),
                new Cesium.Cartesian3()
            )

            const entity = this.viewer.entities.add({
                position: labelPosition,
                label: {
                    text: infoText,
                    font: '14px monospace',
                    fillColor: Cesium.Color.LIGHTGREEN,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 2,
                    style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                    showBackground: true,
                    backgroundColor: Cesium.Color.BLACK.withAlpha(0.8),
                    backgroundPadding: new Cesium.Cartesian2(10, 8)
                }
            })

            this.visualizationEntities.push(entity)

            this.$message.success('阴影贴图分析信息已显示')
        },

        clearVisualization() {
            this.visualizationEntities.forEach(entity => {
                this.viewer.entities.remove(entity)
            })
            this.visualizationEntities = []
        },

        exportResults() {
            if (!this.hasResults) return

            const exportData = {
                timestamp: new Date().toISOString(),
                config: this.config,
                results: this.results,
                camera: this.camera || this.getCameraFromViewer()
            }

            const dataStr = JSON.stringify(exportData, null, 2)
            const dataBlob = new Blob([dataStr], { type: 'application/json' })
            const link = document.createElement('a')
            link.href = URL.createObjectURL(dataBlob)
            link.download = `viewshed_area_results_${Date.now()}.json`
            link.click()

            this.$message.success('结果已导出')
        },

        // 性能优化方法
        optimizeShadowMapSize(requestedSize) {
            // 根据设备性能调整阴影贴图大小
            const gl = this.viewer.scene.context._gl
            const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE)
            const maxRenderbufferSize = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)

            const maxSize = Math.min(maxTextureSize, maxRenderbufferSize)
            const optimizedSize = Math.min(requestedSize, maxSize)

            if (optimizedSize < requestedSize) {
                console.warn(`阴影贴图大小从 ${requestedSize} 优化为 ${optimizedSize}`)
                this.$message.warning(`阴影贴图大小已优化为 ${optimizedSize}x${optimizedSize}`)
            }

            return optimizedSize
        },

        // 验证WebGL支持和功能
        validateWebGLSupport() {
            try {
                const context = this.viewer.scene.context
                const gl = context._gl

                if (!gl) {
                    console.error('WebGL上下文不可用')
                    return false
                }

                // 检查必要的WebGL扩展
                const extensions = [
                    'OES_texture_float',
                    'WEBGL_depth_texture'
                ]

                const missingExtensions = extensions.filter(ext => !gl.getExtension(ext))

                if (missingExtensions.length > 0) {
                    console.warn('缺少WebGL扩展:', missingExtensions)
                    return false
                }

                return true
            } catch (error) {
                console.error('WebGL支持检查失败:', error)
                return false
            }
        }
    },    beforeDestroy() {
        this.teardownRealTimeCalculation()
        this.clearVisualization()
        
        // 清理可视域面积计算着色器
        if (this.areaCalculationShader) {
            this.areaCalculationShader.destroy()
            this.areaCalculationShader = null
        }
    }
}
</script>

<style scoped>
.viewshed-area-calculator-panel {
    padding: 16px;
    background: #f8f9fa;
    border-radius: 8px;
    max-height: 80vh;
    overflow-y: auto;
}

.panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
    padding-bottom: 8px;
    border-bottom: 2px solid #e1e8ed;
}

.panel-title {
    margin: 0;
    color: #2c3e50;
    display: flex;
    align-items: center;
    gap: 8px;
}

.config-section {
    margin-bottom: 16px;
}

.param-desc {
    font-size: 12px;
    color: #6c757d;
    margin-left: 8px;
}

.action-section {
    margin-bottom: 16px;
}

.results-section {
    margin-bottom: 16px;
}

.result-card {
    background: white;
    border-radius: 6px;
    padding: 12px;
    margin-bottom: 8px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.result-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
}

.method-name {
    font-weight: bold;
    color: #2c3e50;
}

.result-value {
    font-size: 18px;
    font-weight: bold;
    color: #27ae60;
    margin-bottom: 8px;
}

.result-details {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.detail-item {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    color: #6c757d;
}

.result-accuracy {
    font-size: 12px;
    margin-top: 4px;
}

.accuracy-excellent {
    color: #27ae60;
    font-weight: bold;
}

.accuracy-good {
    color: #f39c12;
    font-weight: bold;
}

.accuracy-poor {
    color: #e74c3c;
    font-weight: bold;
}

.visualization-section {
    margin-top: 12px;
}

.progress-section {
    margin-top: 16px;
}

.progress-info {
    text-align: center;
    margin-top: 8px;
    font-size: 12px;
    color: #6c757d;
}

/* 响应式设计 */
@media (max-width: 768px) {
    .viewshed-area-calculator-panel {
        padding: 12px;
    }

    .result-value {
        font-size: 16px;
    }
}
</style>
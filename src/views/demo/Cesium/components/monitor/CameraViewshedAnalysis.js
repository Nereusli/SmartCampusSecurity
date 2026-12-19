import * as Cesium from 'cesium'
import glsl from './cameraGlsl.js'

/**
 * 摄像头可视域分析类
 * 基于阴影贴图技术实现的摄像头可视域分析
 */
class CameraViewshedAnalysis {
    constructor(viewer, options) {
        // 添加验证，确保viewPosition不为空
        if (!options || !options.viewPosition) {
            throw new Error("视点位置不能为空");
        }
        
        this.viewer = viewer
        this.viewPosition = options.viewPosition // 开始坐标（摄像头位置）
        this.viewDistance = options.viewDistance || 500.0 // 观测距离（米）
        this.viewHeading = options.heading || 0.0 // 水平角度
        this.viewPitch = options.pitch || 0.0 // 俯仰角度
        this.horizontalViewAngle = Cesium.Math.clamp(options.horizontalViewAngle || 90.0, 1.0, 360); // 限制在 (0, 180) 度
        this.verticalViewAngle = Cesium.Math.clamp(options.verticalViewAngle || 60.0, 1.0, 180); // 限制在 (0, 180) 度
        this.visibleAreaColor = options.visibleAreaColor || Cesium.Color.GREEN.withAlpha(0.5) // 可见区域颜色
        this.invisibleAreaColor = options.invisibleAreaColor || Cesium.Color.RED.withAlpha(0.3) // 不可见区域颜色
        this.enabled = typeof options.enabled === 'boolean' ? options.enabled : true
        this.softShadows = typeof options.softShadows === 'boolean' ? options.softShadows : true
        this.size = options.size || 2048
        this.id = options.id || new Date().getTime().toString()
    }

    /**
     * 添加可视域分析
     */
    add() {
        try {
            this.createLightCamera()
            this.createShadowMap()
            this.drawFrustumOutline() // 视锥线
            this.drawSketch() // 视域轮廓
            this.createPostStage() // 可视域着色效果
            return true;
        } catch (error) {
            console.error("摄像头可视域分析初始化失败:", error);
            return false;
        }
    }

    /**
     * 更新可视域分析
     */
    update(options) {
        // 更新属性
        if (options) {
            if (options.viewPosition) this.viewPosition = options.viewPosition;
            if (options.viewDistance !== undefined) this.viewDistance = options.viewDistance;
            if (options.heading !== undefined) this.viewHeading = options.heading;
            if (options.pitch !== undefined) this.viewPitch = options.pitch;
            
            // 更新并验证角度
            if (options.horizontalViewAngle !== undefined) {
                this.horizontalViewAngle = Cesium.Math.clamp(options.horizontalViewAngle, 1.0, 179.0);
            }
            if (options.verticalViewAngle !== undefined) {
                this.verticalViewAngle = Cesium.Math.clamp(options.verticalViewAngle, 1.0, 179.0);
            }
            
            if (options.visibleAreaColor) this.visibleAreaColor = options.visibleAreaColor;
            if (options.invisibleAreaColor) this.invisibleAreaColor = options.invisibleAreaColor;
        }
        
        // 清除现有的可视域并重新添加
        this.clear()
        this.add()
    }

    /**
     * 清除可视域分析
     */
    clear() {
        if (this.sketch) {
            this.viewer.entities.remove(this.sketch)
            this.sketch = null
        }
        
        // 清除视锥线
        if (this.frustumOutline && !this.frustumOutline.isDestroyed()) {
            if (this.viewer.scene.primitives.contains(this.frustumOutline)) {
                this.viewer.scene.primitives.remove(this.frustumOutline);
            }
            this.frustumOutline = null;
        }
        
        // 清除后期处理阶段
        if (this.postStage) {
            this.viewer.scene.postProcessStages.remove(this.postStage)
            this.postStage = null
        }
    }

    /**
     * 创建光源相机（用于计算阴影）
     */
    createLightCamera() {
        this.lightCamera = new Cesium.Camera(this.viewer.scene);
        this.lightCamera.position = this.viewPosition;
        
        // 确保视距至少为1米，防止near/far设置错误
        this.viewDistance = Math.max(this.viewDistance, 1.0);
        
        // 设置近远平面比例
        const nearFarRatio = 0.0001; // 近平面为远平面的1/10000
        this.lightCamera.frustum.near = this.viewDistance * nearFarRatio;
        this.lightCamera.frustum.far = this.viewDistance;
        
        // 安全检查
        if (this.lightCamera.frustum.near >= this.lightCamera.frustum.far) {
            console.warn("相机near值必须小于far值，自动调整设置");
            // 调整 near 值，确保它小于 far
            this.lightCamera.frustum.near = this.lightCamera.frustum.far * 0.5; 
            // 如果 far 也很小，确保 near > 0
            if (this.lightCamera.frustum.near <= 0) {
                 this.lightCamera.frustum.near = 0.01; // 设置一个很小的正数
                 this.lightCamera.frustum.far = Math.max(this.lightCamera.frustum.near * 2, 0.02); // 确保 far > near
            }
        }
        
        // 再次验证并限制角度范围，确保它们在 (0, PI) 弧度范围内
        const validatedHorizontalAngle = Cesium.Math.clamp(this.horizontalViewAngle, 1.0, 179.0);
        const validatedVerticalAngle = Cesium.Math.clamp(this.verticalViewAngle, 1.0, 179.0);
        
        const hr = Cesium.Math.toRadians(validatedHorizontalAngle);
        const vr = Cesium.Math.toRadians(validatedVerticalAngle);
        
        // 计算视锥体的纵横比
        // 避免 tan(PI/2) 导致的问题
        const tanHr = Math.tan(hr / 2);
        const tanVr = Math.tan(vr / 2);
        if (tanVr === 0) {
             console.warn("垂直视角过小，可能导致纵横比计算错误");
             this.lightCamera.frustum.aspectRatio = 1.0; // 设置默认值
        } else {
             const aspectRatio = (this.viewDistance * tanHr * 2) / (this.viewDistance * tanVr * 2);
             this.lightCamera.frustum.aspectRatio = aspectRatio;
        }

        // 设置视场角 - 确保 fov < PI
        if (hr > vr) {
            this.lightCamera.frustum.fov = hr;
        } else {
            this.lightCamera.frustum.fov = vr;
        }
        
        // 设置相机视角
        this.lightCamera.setView({
            destination: this.viewPosition,
            orientation: {
                heading: Cesium.Math.toRadians(this.viewHeading || 0),
                pitch: Cesium.Math.toRadians(this.viewPitch || 0),
                roll: 0
            }
        });
    }

    /**
     * 创建阴影贴图
     */
    createShadowMap() {
        this.shadowMap = new Cesium.ShadowMap({
            context: this.viewer.scene.context,
            lightCamera: this.lightCamera,
            enabled: this.enabled,
            isPointLight: true,
            pointLightRadius: this.viewDistance,
            cascadesEnabled: false,
            size: this.size,
            softShadows: this.softShadows,
            normalOffset: false,
            fromLightSource: false
        })
        this.viewer.scene.shadowMap = this.shadowMap
    }

    /**
     * 创建视锥线
     */
    drawFrustumOutline() {
        try {
            // 确保对象正确初始化
            const scratchRight = new Cesium.Cartesian3()
            const scratchRotation = new Cesium.Matrix3()
            Cesium.Matrix3.clone(Cesium.Matrix3.IDENTITY, scratchRotation);
            const scratchOrientation = new Cesium.Quaternion()
            
            // 检查相机属性
            if (!this.lightCamera || !this.lightCamera.positionWC || !this.lightCamera.directionWC || 
                !this.lightCamera.upWC || !this.lightCamera.rightWC) {
                console.error("相机属性未正确初始化");
                return;
            }
            
            // 获取相机属性
            const position = this.lightCamera.positionWC
            const direction = this.lightCamera.directionWC
            const up = this.lightCamera.upWC
            let right = this.lightCamera.rightWC
            
            // 确保right不为undefined
            if (!right) {
                console.error("相机右向量未定义，使用默认右向量");
                right = new Cesium.Cartesian3(1, 0, 0);
            } else {
                right = Cesium.Cartesian3.negate(right, scratchRight)
            }
            
            // 创建旋转矩阵
            let rotation = new Cesium.Matrix3();
            Cesium.Matrix3.clone(Cesium.Matrix3.IDENTITY, rotation);
            
            Cesium.Matrix3.setColumn(rotation, 0, right, rotation)
            Cesium.Matrix3.setColumn(rotation, 1, up, rotation)
            Cesium.Matrix3.setColumn(rotation, 2, direction, rotation)
            let orientation = Cesium.Quaternion.fromRotationMatrix(rotation, scratchOrientation)

            // 创建几何实例
            let instance = new Cesium.GeometryInstance({
                geometry: new Cesium.FrustumOutlineGeometry({
                    frustum: this.lightCamera.frustum,
                    origin: this.viewPosition,
                    orientation: orientation
                }),
                id: `camera-frustum-${this.id}`,
                attributes: {
                    color: Cesium.ColorGeometryInstanceAttribute.fromColor(Cesium.Color.YELLOW),
                    show: new Cesium.ShowGeometryInstanceAttribute(false)
                }
            })

            // 添加到场景
            this.frustumOutline = this.viewer.scene.primitives.add(
                new Cesium.Primitive({
                    geometryInstances: [instance],
                    appearance: new Cesium.PerInstanceColorAppearance({
                        flat: true,
                        translucent: false
                    })
                })
            )
        } catch (error) {
            console.error("创建摄像头视锥线失败:", error);
            // 跳过视锥线，不中断其他功能
        }
    }
    
    /**
     * 创建视网（椭球体表示视域范围）
     */
    drawSketch() {
        // 计算偏移角度，修正方向差90°的问题
        const headingOffset = -90; // 添加90度偏移，使椭球体与阴影贴图方向一致
        
        this.sketch = this.viewer.entities.add({
            name: `camera-sketch-${this.id}`,
            position: this.viewPosition,
            orientation: new Cesium.CallbackProperty(() => {
                const offsetAngle = this.horizontalViewAngle === 90 ? this.horizontalViewAngle : 90;
                return Cesium.Transforms.headingPitchRollQuaternion(
                    this.viewPosition,
                    Cesium.HeadingPitchRoll.fromDegrees(this.viewHeading - offsetAngle, this.viewPitch, 0.5)
                )
                // return Cesium.Transforms.headingPitchRollQuaternion(
                //     this.viewPosition,
                //     Cesium.HeadingPitchRoll.fromDegrees(this.viewHeading + headingOffset, this.viewPitch, 0)
                // )
            }, false),
            ellipsoid: {
                // 椭球的半径
                radii: new Cesium.CallbackProperty(() => {
                    return new Cesium.Cartesian3(
                        this.viewDistance,
                        this.viewDistance,
                        this.viewDistance
                    )
                }, false),
                innerRadii: new Cesium.Cartesian3(2.0, 2.0, 2.0), // 椭球内部的半径
                minimumClock: Cesium.Math.toRadians(-this.horizontalViewAngle / 2), // 椭圆形的最小时钟角度
                maximumClock: Cesium.Math.toRadians(this.horizontalViewAngle / 2), // 椭球的最大时钟角度
                minimumCone: Cesium.Math.toRadians(90-this.verticalViewAngle/2), //椭圆形的最小圆锥角
                maximumCone: Cesium.Math.toRadians(90+this.verticalViewAngle/2), //椭球的最大圆锥角
                fill: false, // 椭圆是否填充所提供的的材料
                outline: true, // 是否勾勒出椭圆形
                subdivisions: 128, // 每个轮廓环的样本数,确定曲率的粒度
                stackPartitions: 32, // 堆栈数的属性
                slicePartitions: 32, // 径向切片数量的属性
                outlineColor: Cesium.Color.YELLOW // 轮廓的颜色
            }
        })
    }

    /**
     * 创建后期处理阶段（用于可视域着色）
     */
    createPostStage() {
        const postStage = new Cesium.PostProcessStage({
            fragmentShader: glsl,
            uniforms: {
                shadowMap_textureCube: () => {
                    this.shadowMap.update(Reflect.get(this.viewer.scene, '_frameState'))
                    return Reflect.get(this.shadowMap, '_shadowMapTexture')
                },
                shadowMap_matrix: () => {
                    this.shadowMap.update(Reflect.get(this.viewer.scene, '_frameState'))
                    return Reflect.get(this.shadowMap, '_shadowMapMatrix')
                },
                shadowMap_lightPositionEC: () => {
                    this.shadowMap.update(Reflect.get(this.viewer.scene, '_frameState'))
                    return Reflect.get(this.shadowMap, '_lightPositionEC')
                },
                shadowMap_normalOffsetScaleDistanceMaxDistanceAndDarkness: () => {
                    this.shadowMap.update(Reflect.get(this.viewer.scene, '_frameState'))
                    const bias = this.shadowMap._pointBias
                    return Cesium.Cartesian4.fromElements(
                        bias.normalOffsetScale,
                        this.shadowMap._distance,
                        this.shadowMap.maximumDistance,
                        0.0,
                        new Cesium.Cartesian4()
                    )
                },
                shadowMap_texelSizeDepthBiasAndNormalShadingSmooth: () => {
                    this.shadowMap.update(Reflect.get(this.viewer.scene, '_frameState'))
                    const bias = this.shadowMap._pointBias
                    const scratchTexelStepSize = new Cesium.Cartesian2()
                    const texelStepSize = scratchTexelStepSize
                    texelStepSize.x = 1.0 / this.shadowMap._textureSize.x
                    texelStepSize.y = 1.0 / this.shadowMap._textureSize.y

                    return Cesium.Cartesian4.fromElements(
                        texelStepSize.x,
                        texelStepSize.y,
                        bias.depthBias,
                        bias.normalShadingSmooth,
                        new Cesium.Cartesian4()
                    )
                },
                camera_projection_matrix: this.lightCamera.frustum.projectionMatrix,
                camera_view_matrix: this.lightCamera.viewMatrix,
                helsing_viewDistance: () => {
                    return this.viewDistance
                },
                // 可见区域保持绿色
                helsing_visibleAreaColor: this.visibleAreaColor,
                // 不可见区域改为白色
                helsing_invisibleAreaColor: Cesium.Color.WHITE.withAlpha(0.5),
                // 当前摄像机索引
                camera_index: 0, // 默认值，实际应该从CameraManagement获取
                // 摄像机总数
                camera_total: 1 // 默认值，实际应该从CameraManagement获取
            }
        })
        this.postStage = this.viewer.scene.postProcessStages.add(postStage)
    }
}

export default CameraViewshedAnalysis
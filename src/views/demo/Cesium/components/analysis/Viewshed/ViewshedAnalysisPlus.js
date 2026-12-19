import * as Cesium from 'cesium'
import glsl from './glsl.js'  // 已经是导出字符串，不需要?raw后缀

/**
 * @param {Cesium.Viewer} viewer Cesium三维视窗。
 * @param {Object} options 选项。
 * @param {Cesium.Cartesian3} options.viewPosition 观测点位置。
 * @param {Cesium.Cartesian3} options.viewPositionEnd 最远观测点位置（如果设置了观测距离，这个属性可以不设置）。
 * @param {Number} options.viewDistance 观测距离（单位`米`，默认值100）。
 * @param {Number} options.viewHeading 航向角（单位`度`，默认值0）。
 * @param {Number} options.viewPitch 俯仰角（单位`度`，默认值0）。
 * @param {Number} options.horizontalViewAngle 可视域水平夹角（单位`度`，默认值90）。
 * @param {Number} options.verticalViewAngle 可视域垂直夹角（单位`度`，默认值60）。
 * @param {Cesium.Color} options.visibleAreaColor 可视区域颜色（默认值`绿色`）。
 * @param {Cesium.Color} options.invisibleAreaColor 不可视区域颜色（默认值`红色`）。
 * @param {Boolean} options.enabled 阴影贴图是否可用。
 * @param {Boolean} options.softShadows 是否启用柔和阴影。
 * @param {Boolean} options.size 每个阴影贴图的大小。
 */
class ViewshedAnalysis {
    constructor(viewer, options) {
        // 添加验证，确保viewPosition不为空
        if (!options || !options.viewPosition) {
            throw new Error("视点位置不能为空");
        }
        
        this.viewer = viewer
        this.viewPosition = options.viewPosition //开始坐标
        this.viewPositionEnd = options.viewPositionEnd //结束坐标
        this.viewDistance = this.viewPositionEnd
            ? Cesium.Cartesian3.distance(this.viewPosition, this.viewPositionEnd)
            : options.viewDistance || 100.0 //观测距离
        this.viewHeading = this.viewPositionEnd
            ? this.getHeading(this.viewPosition, this.viewPositionEnd)
            : options.viewHeading || 0.0
        this.viewPitch = this.viewPositionEnd
            ? this.getPitch(this.viewPosition, this.viewPositionEnd)
            : options.viewPitch || 0.0
        this.horizontalViewAngle = options.horizontalViewAngle || 90.0 //可视域的水平夹角
        this.verticalViewAngle = options.verticalViewAngle || 60.0 //可视域的垂直夹角
        this.visibleAreaColor = options.visibleAreaColor || Cesium.Color.GREEN // 可见区域保持绿色
        this.invisibleAreaColor = options.invisibleAreaColor || Cesium.Color.WHITE.withAlpha(0.5) // 不可见区域改为白色
        this.enabled = typeof options.enabled === 'boolean' ? options.enabled : true
        this.softShadows = typeof options.softShadows === 'boolean' ? options.softShadows : true
        this.size = options.size || 2048
        
        // 添加日志检查参数
        console.log("ViewshedAnalysis 初始化参数:", {
            viewPosition: this.viewPosition,
            viewPositionEnd: this.viewPositionEnd,
            viewDistance: this.viewDistance,
            viewHeading: this.viewHeading,
            viewPitch: this.viewPitch
        });
    }

    add() {
        try {
            this.createLightCamera()
            this.createShadowMap()
            this.drawFrustumOutline() //视锥线
            this.drawSketch()
            this.createPostStage()
        } catch (error) {
            console.error("可视域分析初始化失败:", error);
            throw error;
        }
    }

    update() {
        this.clear()
        this.add()
    }

    /**
     * @method 更新终点坐标，从而实时更新绘制的实体的方向和半径
     */
    updatePosition(viewPositionEnd) {
        this.viewPositionEnd = viewPositionEnd
        this.viewDistance = Cesium.Cartesian3.distance(this.viewPosition, this.viewPositionEnd) //观测距离
        this.viewHeading = this.getHeading(this.viewPosition, this.viewPositionEnd)
        this.viewPitch = this.getPitch(this.viewPosition, this.viewPositionEnd)
    }

    clear() {
        if (this.sketch) {
            this.viewer.entities.remove(this.sketch)
            this.sketch = null
        }
        // 修正：取消注释并使用 remove 方法移除 Primitive
        if (this.frustumOutline && !this.frustumOutline.isDestroyed()) {
          // 检查 PrimitiveCollection 是否存在且包含该 Primitive
          if (this.viewer.scene.primitives.contains(this.frustumOutline)) {
             this.viewer.scene.primitives.remove(this.frustumOutline);
          }
          // Primitive 本身没有 destroy 方法，移除后置空即可
          this.frustumOutline = null;
        }
        if (this.postStage) {
            this.viewer.scene.postProcessStages.remove(this.postStage)
            this.postStage = null
        }
    }

    /**
     * @method 创建相机
     */
    createLightCamera() {
        this.lightCamera = new Cesium.Camera(this.viewer.scene);
        this.lightCamera.position = this.viewPosition;
        
        // 确保视距至少为1米，以防止near/far设置错误
        this.viewDistance = Math.max(this.viewDistance, 1.0);
        
        // 确保near值小于far值，使用固定的比例关系
        const nearFarRatio = 0.0001; // 近平面为远平面的1/10000
        this.lightCamera.frustum.near = this.viewDistance * nearFarRatio;
        this.lightCamera.frustum.far = this.viewDistance;
        
        // 添加安全检查，确保near < far
        if (this.lightCamera.frustum.near >= this.lightCamera.frustum.far) {
            console.warn("相机near值必须小于far值，自动调整设置");
            this.lightCamera.frustum.near = this.lightCamera.frustum.far * 0.5;
        }
        
        const hr = Cesium.Math.toRadians(this.horizontalViewAngle);
        const vr = Cesium.Math.toRadians(this.verticalViewAngle);
        const aspectRatio =
            (this.viewDistance * Math.tan(hr / 2) * 2) / (this.viewDistance * Math.tan(vr / 2) * 2);
        this.lightCamera.frustum.aspectRatio = aspectRatio;
        
        if (hr > vr) {
            this.lightCamera.frustum.fov = hr;
        } else {
            this.lightCamera.frustum.fov = vr;
        }
        
        this.lightCamera.setView({
            destination: this.viewPosition,
            orientation: {
                heading: Cesium.Math.toRadians(this.viewHeading || 0),
                pitch: Cesium.Math.toRadians(this.viewPitch || 0),
                roll: 0
            }
        });
        
        // 添加日志检查相机参数
        console.log("相机参数：", {
            position: this.lightCamera.position,
            direction: this.lightCamera.directionWC,
            up: this.lightCamera.upWC,
            right: this.lightCamera.rightWC,
            near: this.lightCamera.frustum.near,
            far: this.lightCamera.frustum.far
        });
    }

    /**
     * @method 创建阴影贴图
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
     * @method 创建PostStage
     * 导入的glsl是做片元着色的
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
                helsing_visibleAreaColor: this.visibleAreaColor,
                helsing_invisibleAreaColor: this.invisibleAreaColor
            }
        })
        this.postStage = this.viewer.scene.postProcessStages.add(postStage)
    }

    /**
     * @method 创建视锥线
     */
    drawFrustumOutline() {
        try {
            // 确保这些对象都正确初始化
            const scratchRight = new Cesium.Cartesian3()
            const scratchRotation = new Cesium.Matrix3()
            Cesium.Matrix3.clone(Cesium.Matrix3.IDENTITY, scratchRotation); // 确保初始化矩阵
            const scratchOrientation = new Cesium.Quaternion()
            
            // 检查相机属性是否已正确初始化
            if (!this.lightCamera || !this.lightCamera.positionWC || !this.lightCamera.directionWC || 
                !this.lightCamera.upWC || !this.lightCamera.rightWC) {
                console.error("相机属性未正确初始化");
                return;
            }
            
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
            
            // 显式创建新矩阵
            let rotation = new Cesium.Matrix3();
            Cesium.Matrix3.clone(Cesium.Matrix3.IDENTITY, rotation);
            
            Cesium.Matrix3.setColumn(rotation, 0, right, rotation)
            Cesium.Matrix3.setColumn(rotation, 1, up, rotation)
            Cesium.Matrix3.setColumn(rotation, 2, direction, rotation)
            let orientation = Cesium.Quaternion.fromRotationMatrix(rotation, scratchOrientation)

            let instance = new Cesium.GeometryInstance({
                geometry: new Cesium.FrustumOutlineGeometry({
                    frustum: this.lightCamera.frustum,
                    origin: this.viewPosition,
                    orientation: orientation
                }),
                id: Math.random().toString(36).substr(2),
                attributes: {
                    color: Cesium.ColorGeometryInstanceAttribute.fromColor(Cesium.Color.YELLOWGREEN),
                    show: new Cesium.ShowGeometryInstanceAttribute(true)
                }
            })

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
            console.error("创建视锥线失败:", error);
            // 跳过视锥线，但不中断其他功能
        }
    }
    
    /**
     * @method 创建视网
     * 在实时绘制椭球实体时，其实不是一直创建entity，而是改变实体的方向(orientation)和改变椭球的半径(radii)
     */
    drawSketch() {
        this.sketch = this.viewer.entities.add({
            name: 'sketch',
            position: this.viewPosition,
            orientation: new Cesium.CallbackProperty(() => {
                return Cesium.Transforms.headingPitchRollQuaternion(
                    this.viewPosition,
                    Cesium.HeadingPitchRoll.fromDegrees(this.viewHeading - this.horizontalViewAngle, this.viewPitch, 0.5)
                )
            }, false),
            ellipsoid: {
                //椭球的半径
                radii: new Cesium.CallbackProperty(() => {
                    return new Cesium.Cartesian3(this.viewDistance,
                             this.viewDistance,
                            this.viewDistance)
                }, false),
                innerRadii: new Cesium.Cartesian3(2.0, 2.0, 2.0), //椭球内部的半径
                minimumClock: Cesium.Math.toRadians(-this.horizontalViewAngle / 2), //椭圆形的最小时钟角度
                maximumClock: Cesium.Math.toRadians(this.horizontalViewAngle / 2), //椭球的最大时钟角度
                minimumCone: Cesium.Math.toRadians(90-this.verticalViewAngle/2), //椭圆形的最小圆锥角
                maximumCone: Cesium.Math.toRadians(90+this.verticalViewAngle/2), //椭球的最大圆锥角
                fill: false, //椭圆是否填充所提供的的材料
                outline: true, //是否勾勒出椭圆形
                subdivisions: 256, //每个轮廓环的样本数,确定曲率的粒度
                stackPartitions: 64, //堆栈数的属性
                slicePartitions: 64, //径向切片数量的属性
                outlineColor: Cesium.Color.YELLOWGREEN //轮廓的颜色
            }
        })
    }

    /**
     * @method 获取偏航角
     */
    getHeading(fromPosition, toPosition) {
        let finalPosition = new Cesium.Cartesian3()
        let matrix4 = Cesium.Transforms.eastNorthUpToFixedFrame(fromPosition)
        Cesium.Matrix4.inverse(matrix4, matrix4)
        Cesium.Matrix4.multiplyByPoint(matrix4, toPosition, finalPosition)
        Cesium.Cartesian3.normalize(finalPosition, finalPosition)
        return Cesium.Math.toDegrees(Math.atan2(finalPosition.x, finalPosition.y))
    }

    /**
     * @method 获取俯仰角
     */
    getPitch(fromPosition, toPosition) {
        let finalPosition = new Cesium.Cartesian3()
        let matrix4 = Cesium.Transforms.eastNorthUpToFixedFrame(fromPosition)
        Cesium.Matrix4.inverse(matrix4, matrix4)
        Cesium.Matrix4.multiplyByPoint(matrix4, toPosition, finalPosition)
        Cesium.Cartesian3.normalize(finalPosition, finalPosition)
        return Cesium.Math.toDegrees(Math.asin(finalPosition.z))
    }
}

export default ViewshedAnalysis

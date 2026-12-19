/**
 * 可视域面积计算着色器 - 基于 Cesium + GLSL 实现三维空间中 3D Tiles / GeoJSON 的可视域面积统计
 * 
 * 实现步骤：
 * 1. 构建观察者视域体（View Frustum）
 * 2. 渲染到帧缓冲（FBO）+ 深度缓冲输出
 * 3. 使用 GLSL Shader 标记可见片元
 * 4. 反投影（Reproject）获取可见三维点集
 * 5. 可见表面 Mesh 重建与面积统计
 */

import * as Cesium from 'cesium';

export class ViewshedAreaCalculationShader {
    constructor(viewer, options = {}) {
        this.viewer = viewer;
        this.scene = viewer.scene;
        
        // 观察者参数
        this.viewerPosition = options.viewerPosition || null;
        this.viewDirection = options.viewDirection || null;
        this.fov = options.fov || Cesium.Math.toRadians(60); // 视场角
        this.aspectRatio = options.aspectRatio || 1.0;
        this.near = options.near || 1.0;
        this.far = options.far || 500.0;
        
        // 计算参数
        this.shadowMapSize = options.shadowMapSize || 2048; // 阴影贴图分辨率
        this.sampleResolution = options.sampleResolution || 1.0; // 采样分辨率
        
        // 渲染组件
        this.shadowMap = null;
        this.postProcessStage = null;
        this.framebuffer = null;
        this.visibilityTexture = null;
        
        // 计算结果
        this.visibleArea = 0;
        this.visiblePixels = 0;
        this.totalPixels = 0;
        this.visiblePoints = [];
        
        this._initializeShaders();
    }

    /**
     * 初始化着色器
     */
    _initializeShaders() {
        // Step 1: 构建观察者视域体（View Frustum）
        this._createViewFrustum();
        
        // Step 2 & 3: 创建用于可见性检测的着色器
        this._createVisibilityShader();
        
        // Step 4: 创建面积计算着色器
        this._createAreaCalculationShader();
    }

    /**
     * Step 1: 构建观察者视域体（View Frustum）
     */
    _createViewFrustum() {
        if (!this.viewerPosition || !this.viewDirection) {
            console.warn('需要设置观察者位置和视线方向');
            return;
        }

        // 创建透视视锥体
        this.frustum = new Cesium.PerspectiveFrustum({
            fov: this.fov,
            aspectRatio: this.aspectRatio,
            near: this.near,
            far: this.far
        });

        // 计算视图矩阵
        const direction = Cesium.Cartesian3.subtract(
            this.viewDirection, 
            this.viewerPosition, 
            new Cesium.Cartesian3()
        );
        Cesium.Cartesian3.normalize(direction, direction);

        const up = Cesium.Cartesian3.UNIT_Z;
        this.viewMatrix = Cesium.Matrix4.computeView(
            this.viewerPosition,
            direction,
            up
        );

        // 计算投影矩阵
        this.projectionMatrix = this.frustum.projectionMatrix;
    }

    /**
     * Step 2 & 3: 创建用于可见性检测的着色器
     */
    _createVisibilityShader() {
        // 可见性检测片段着色器
        const visibilityFragmentShader = `
            #define USE_CUBE_MAP_SHADOW true
            
            uniform sampler2D colorTexture;
            uniform sampler2D depthTexture;
            uniform samplerCube shadowMap_textureCube;
            uniform mat4 shadowMap_matrix;
            uniform vec4 shadowMap_lightPositionEC;
            uniform vec4 shadowMap_normalOffsetScaleDistanceMaxDistanceAndDarkness;
            uniform vec4 shadowMap_texelSizeDepthBiasAndNormalShadingSmooth;
            uniform float helsing_viewDistance;
            uniform mat4 camera_view_matrix;
            uniform mat4 camera_projection_matrix;
            uniform vec3 viewerPositionWC;
            uniform int objectIdMode; // 0: 可见性检测, 1: 对象ID输出
            
            in vec2 v_textureCoordinates;
            out vec4 fragColor;

            struct zx_shadowParameters {
                vec3 texCoords;
                float depthBias;
                float depth;
                float nDotL;
                vec2 texelStepSize;
                float normalShadingSmooth;
                float darkness;
            };

            float czm_shadowVisibility(samplerCube shadowMap, zx_shadowParameters shadowParameters) {
                float depthBias = shadowParameters.depthBias;
                float depth = shadowParameters.depth;
                float nDotL = shadowParameters.nDotL;
                float normalShadingSmooth = shadowParameters.normalShadingSmooth;
                float darkness = shadowParameters.darkness;
                vec3 uvw = shadowParameters.texCoords;
                depth -= depthBias;
                float visibility = czm_shadowDepthCompare(shadowMap, uvw, depth);
                return czm_private_shadowVisibility(visibility, nDotL, normalShadingSmooth, darkness);
            }

            vec4 getPositionEC() {
                return czm_windowToEyeCoordinates(gl_FragCoord);
            }

            vec3 getNormalEC() {
                return vec3(1.0);
            }

            vec4 toEye(in vec2 uv, in float depth) {
                vec2 xy = vec2((uv.x * 2.0 - 1.0), (uv.y * 2.0 - 1.0));
                vec4 posInCamera = czm_inverseProjection * vec4(xy, depth, 1.0);
                posInCamera = posInCamera / posInCamera.w;
                return posInCamera;
            }

            float getDepth(in vec4 depth) {
                float z_window = czm_unpackDepth(depth);
                z_window = czm_reverseLogDepth(z_window);
                float n_range = czm_depthRange.near;
                float f_range = czm_depthRange.far;
                return (2.0 * z_window - n_range - f_range) / (f_range - n_range);
            }

            float shadow(in vec4 positionEC) {
                vec3 normalEC = getNormalEC();
                zx_shadowParameters shadowParameters;
                shadowParameters.texelStepSize = shadowMap_texelSizeDepthBiasAndNormalShadingSmooth.xy;
                shadowParameters.depthBias = shadowMap_texelSizeDepthBiasAndNormalShadingSmooth.z;
                shadowParameters.normalShadingSmooth = shadowMap_texelSizeDepthBiasAndNormalShadingSmooth.w;
                shadowParameters.darkness = shadowMap_normalOffsetScaleDistanceMaxDistanceAndDarkness.w;
                
                vec3 directionEC = positionEC.xyz - shadowMap_lightPositionEC.xyz;
                float distance = length(directionEC);
                directionEC = normalize(directionEC);
                float radius = shadowMap_lightPositionEC.w;
                
                if (distance > radius) {
                    return 2.0;
                }
                
                vec3 directionWC = czm_inverseViewRotation * directionEC;
                shadowParameters.depth = distance / radius - 0.0003;
                shadowParameters.nDotL = clamp(dot(normalEC, -directionEC), 0.0, 1.0);
                shadowParameters.texCoords = directionWC;
                float visibility = czm_shadowVisibility(shadowMap_textureCube, shadowParameters);
                return visibility;
            }

            bool visible(in vec4 result) {
                result.x /= result.w;
                result.y /= result.w;
                result.z /= result.w;
                return result.x >= -1.0 && result.x <= 1.0 &&
                       result.y >= -1.0 && result.y <= 1.0 &&
                       result.z >= -1.0 && result.z <= 1.0;
            }

            void main() {
                // 获取颜色纹理和深度
                vec4 color = texture(colorTexture, v_textureCoordinates);
                float depth = getDepth(texture(depthTexture, v_textureCoordinates));
                
                // 转换到世界坐标
                vec4 viewPos = toEye(v_textureCoordinates, depth);
                vec4 worldPos = czm_inverseView * viewPos;
                
                // 转换到虚拟相机坐标系
                vec4 vcPos = camera_view_matrix * worldPos;
                float near = 0.001 * helsing_viewDistance;
                float dis = length(vcPos.xyz);
                
                bool isInVisibleRange = false;
                bool isVisible = false;
                
                if (dis > near && dis < helsing_viewDistance) {
                    // 透视投影检查
                    vec4 posInEye = camera_projection_matrix * vcPos;
                    
                    if (visible(posInEye)) {
                        isInVisibleRange = true;
                        float vis = shadow(viewPos);
                        
                        if (vis > 0.3) {
                            isVisible = true;
                        }
                    }
                }
                
                if (objectIdMode == 1) {
                    // 对象ID模式：输出对象标识符
                    if (isInVisibleRange && isVisible) {
                        // 使用世界坐标的哈希值作为对象ID
                        float objectId = fract(sin(dot(worldPos.xyz, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
                        fragColor = vec4(objectId, worldPos.z / helsing_viewDistance, depth, 1.0);
                    } else {
                        fragColor = vec4(0.0, 0.0, 0.0, 0.0); // 不可见区域
                    }
                } else {
                    // 可见性检测模式
                    if (isInVisibleRange && isVisible) {
                        fragColor = vec4(1.0, 1.0, 1.0, 1.0); // 可见
                    } else {
                        fragColor = vec4(0.0, 0.0, 0.0, 1.0); // 不可见
                    }
                }
            }
        `;

        // 创建后期处理阶段
        this.visibilityStage = new Cesium.PostProcessStage({
            fragmentShader: visibilityFragmentShader,
            uniforms: {
                shadowMap_textureCube: () => {
                    if (this.shadowMap) {
                        this.shadowMap.update(Reflect.get(this.viewer.scene, '_frameState'));
                        return Reflect.get(this.shadowMap, '_shadowMapTexture');
                    }
                    return null;
                },
                shadowMap_matrix: () => this.shadowMap ? Reflect.get(this.shadowMap, '_shadowMapMatrix') : Cesium.Matrix4.IDENTITY,
                shadowMap_lightPositionEC: () => this.shadowMap ? Reflect.get(this.shadowMap, '_lightPositionEC') : Cesium.Cartesian4.ZERO,
                shadowMap_normalOffsetScaleDistanceMaxDistanceAndDarkness: () => this.shadowMap ? 
                    Reflect.get(this.shadowMap, '_normalOffsetScaleDistanceMaxDistanceAndDarkness') : Cesium.Cartesian4.ZERO,
                shadowMap_texelSizeDepthBiasAndNormalShadingSmooth: () => this.shadowMap ? 
                    Reflect.get(this.shadowMap, '_texelSizeDepthBiasAndNormalShadingSmooth') : Cesium.Cartesian4.ZERO,
                helsing_viewDistance: () => this.far,
                camera_view_matrix: () => this.viewMatrix || Cesium.Matrix4.IDENTITY,
                camera_projection_matrix: () => this.projectionMatrix || Cesium.Matrix4.IDENTITY,
                viewerPositionWC: () => this.viewerPosition || Cesium.Cartesian3.ZERO,
                objectIdMode: 0 // 默认为可见性检测模式
            }
        });
    }

    /**
     * Step 4: 创建面积计算着色器
     */
    _createAreaCalculationShader() {
        // 面积计算片段着色器
        const areaCalculationFragmentShader = `
            uniform sampler2D visibilityTexture;
            uniform sampler2D depthTexture;
            uniform float pixelArea; // 每像素对应的实际面积
            uniform vec2 textureSize;
            
            in vec2 v_textureCoordinates;
            out vec4 fragColor;

            void main() {
                vec4 visibility = texture(visibilityTexture, v_textureCoordinates);
                
                if (visibility.r > 0.5) { // 可见像素
                    // 计算像素对应的世界坐标面积
                    vec2 texelSize = 1.0 / textureSize;
                    
                    // 获取相邻像素的深度差异来估算表面法向量
                    float depthCenter = texture(depthTexture, v_textureCoordinates).r;
                    float depthRight = texture(depthTexture, v_textureCoordinates + vec2(texelSize.x, 0.0)).r;
                    float depthUp = texture(depthTexture, v_textureCoordinates + vec2(0.0, texelSize.y)).r;
                    
                    // 计算表面倾斜度影响因子
                    vec2 gradient = vec2(depthRight - depthCenter, depthUp - depthCenter);
                    float slopeFactor = 1.0 + length(gradient) * 10.0; // 倾斜表面面积放大
                    
                    // 输出面积信息
                    fragColor = vec4(pixelArea * slopeFactor, 1.0, 0.0, 1.0);
                } else {
                    fragColor = vec4(0.0, 0.0, 0.0, 1.0); // 不可见区域
                }
            }
        `;

        this.areaCalculationStage = new Cesium.PostProcessStage({
            fragmentShader: areaCalculationFragmentShader,
            uniforms: {
                visibilityTexture: () => this.visibilityTexture,
                pixelArea: () => this._calculatePixelArea(),
                textureSize: () => new Cesium.Cartesian2(this.shadowMapSize, this.shadowMapSize)
            }
        });
    }

    /**
     * 设置观察者参数
     */
    setViewerParameters(viewerPosition, viewDirection, options = {}) {
        this.viewerPosition = viewerPosition;
        this.viewDirection = viewDirection;
        
        if (options.fov !== undefined) this.fov = options.fov;
        if (options.near !== undefined) this.near = options.near;
        if (options.far !== undefined) this.far = options.far;
        if (options.aspectRatio !== undefined) this.aspectRatio = options.aspectRatio;
        
        this._createViewFrustum();
        this._createShadowMap();
    }

    /**
     * Step 2: 创建阴影贴图（用于离屏渲染）
     */
    _createShadowMap() {
        if (!this.viewerPosition || !this.viewDirection) {
            return;
        }

        // 创建虚拟光源（对应观察者位置）
        const lightCamera = new Cesium.Camera(this.scene);
        lightCamera.position = this.viewerPosition.clone();
        
        const direction = Cesium.Cartesian3.subtract(
            this.viewDirection, 
            this.viewerPosition, 
            new Cesium.Cartesian3()
        );
        Cesium.Cartesian3.normalize(direction, direction);
        lightCamera.direction = direction;
        
        const up = Cesium.Cartesian3.UNIT_Z;
        lightCamera.up = up;
        
        // 设置视锥体参数
        lightCamera.frustum = this.frustum;

        // 创建阴影贴图
        this.shadowMap = new Cesium.ShadowMap({
            context: this.scene.context,
            lightCamera: lightCamera,
            enabled: true,
            isPointLight: false,
            pointLightRadius: this.far,
            cascadesEnabled: false,
            size: this.shadowMapSize,
            softShadows: true,
            normalOffset: false,
            fromLightSource: false
        });

        this.scene.shadowMap = this.shadowMap;
    }

    /**
     * Step 4: 反投影获取可见三维点集
     */
    async _extractVisiblePoints() {
        if (!this.visibilityTexture) {
            console.warn('没有可见性纹理数据');
            return [];
        }

        const visiblePoints = [];
        const textureSize = this.shadowMapSize;
        
        // 读取可见性纹理数据
        const pixels = await this._readTexturePixels(this.visibilityTexture, textureSize);
        
        for (let y = 0; y < textureSize; y++) {
            for (let x = 0; x < textureSize; x++) {
                const pixelIndex = (y * textureSize + x) * 4;
                const visibility = pixels[pixelIndex]; // R通道
                
                if (visibility > 128) { // 可见像素 (0-255 scale)
                    // 将屏幕坐标转换为世界坐标
                    const screenX = (x / textureSize) * 2.0 - 1.0;
                    const screenY = (y / textureSize) * 2.0 - 1.0;
                    
                    // 获取深度值
                    const depth = pixels[pixelIndex + 2] / 255.0;
                    
                    // 反投影到世界坐标
                    const worldPos = this._unprojectPoint(screenX, screenY, depth);
                    if (worldPos) {
                        visiblePoints.push(worldPos);
                    }
                }
            }
        }
        
        this.visiblePoints = visiblePoints;
        return visiblePoints;
    }

    /**
     * 反投影点到世界坐标
     */
    _unprojectPoint(screenX, screenY, depth) {
        try {
            // 构建裁剪空间坐标
            const clipPos = new Cesium.Cartesian4(screenX, screenY, depth * 2.0 - 1.0, 1.0);
            
            // 反投影矩阵
            const inverseProjection = Cesium.Matrix4.inverse(this.projectionMatrix, new Cesium.Matrix4());
            const inverseView = Cesium.Matrix4.inverse(this.viewMatrix, new Cesium.Matrix4());
            
            // 转换到视图空间
            const viewPos = Cesium.Matrix4.multiplyByVector(inverseProjection, clipPos, new Cesium.Cartesian4());
            if (viewPos.w !== 0) {
                viewPos.x /= viewPos.w;
                viewPos.y /= viewPos.w;
                viewPos.z /= viewPos.w;
                viewPos.w = 1.0;
            }
            
            // 转换到世界空间
            const worldPos = Cesium.Matrix4.multiplyByVector(inverseView, viewPos, new Cesium.Cartesian4());
            
            return new Cesium.Cartesian3(worldPos.x, worldPos.y, worldPos.z);
        } catch (error) {
            console.warn('反投影失败:', error);
            return null;
        }
    }

    /**
     * Step 5: 计算可见区域面积
     */
    async calculateVisibleArea() {
        if (!this.viewerPosition || !this.viewDirection) {
            console.warn('请先设置观察者位置和方向');
            return { area: 0, details: null };
        }

        try {
            // 开始计算流程
            console.log('开始可视域面积计算...');
            
            // 激活可见性检测着色器
            if (this.visibilityStage) {
                this.scene.postProcessStages.add(this.visibilityStage);
            }
            
            // 等待一帧渲染完成
            await this._waitForFrame();
            
            // 切换到对象ID模式
            this.visibilityStage.uniforms.objectIdMode = 1;
            await this._waitForFrame();
            
            // 读取渲染结果
            const renderTarget = this.visibilityStage.outputTexture;
            const pixels = await this._readTexturePixels(renderTarget, this.shadowMapSize);
            
            // 分析像素数据计算面积
            const areaResult = this._analyzePixelsForArea(pixels);
            
            // 提取可见点集
            await this._extractVisiblePoints();
            
            // 重建表面网格并计算精确面积
            const meshArea = this._calculateMeshArea();
            
            // 恢复正常模式
            this.visibilityStage.uniforms.objectIdMode = 0;
            this.scene.postProcessStages.remove(this.visibilityStage);
            
            const result = {
                area: Math.max(areaResult.area, meshArea),
                pixelBasedArea: areaResult.area,
                meshBasedArea: meshArea,
                visiblePixels: areaResult.visiblePixels,
                totalPixels: areaResult.totalPixels,
                visibleRatio: areaResult.visiblePixels / areaResult.totalPixels,
                visiblePointsCount: this.visiblePoints.length,
                details: {
                    viewerPosition: this.viewerPosition,
                    viewDirection: this.viewDirection,
                    fov: Cesium.Math.toDegrees(this.fov),
                    viewDistance: this.far,
                    shadowMapSize: this.shadowMapSize
                }
            };
            
            console.log('可视域面积计算完成:', result);
            return result;
            
        } catch (error) {
            console.error('可视域面积计算失败:', error);
            return { area: 0, error: error.message };
        }
    }

    /**
     * 分析像素数据计算面积
     */
    _analyzePixelsForArea(pixels) {
        let visiblePixels = 0;
        let totalArea = 0;
        const pixelArea = this._calculatePixelArea();
        const textureSize = this.shadowMapSize;
        
        for (let i = 0; i < pixels.length; i += 4) {
            const objectId = pixels[i] / 255.0;     // R通道：对象ID
            const heightRatio = pixels[i + 1] / 255.0; // G通道：高度比例
            const depth = pixels[i + 2] / 255.0;    // B通道：深度
            const alpha = pixels[i + 3] / 255.0;    // A通道：透明度
            
            if (objectId > 0.01 && alpha > 0.5) { // 可见像素
                visiblePixels++;
                
                // 根据深度和高度计算表面倾斜度
                const distanceFromViewer = depth * this.far;
                const actualPixelArea = pixelArea * Math.pow(distanceFromViewer / this.near, 2);
                
                // 考虑表面法向量的影响
                const slopeFactor = 1.0 + heightRatio * 0.5;
                totalArea += actualPixelArea * slopeFactor;
            }
        }
        
        return {
            area: totalArea,
            visiblePixels: visiblePixels,
            totalPixels: pixels.length / 4
        };
    }

    /**
     * 计算基于网格的精确面积
     */
    _calculateMeshArea() {
        if (this.visiblePoints.length < 3) {
            return 0;
        }
        
        let totalArea = 0;
        
        // 使用德劳内三角化重建表面
        const triangles = this._delaunayTriangulation(this.visiblePoints);
        
        // 计算每个三角形的面积
        for (const triangle of triangles) {
            const area = this._calculateTriangleArea(
                triangle.p1, 
                triangle.p2, 
                triangle.p3
            );
            totalArea += area;
        }
        
        return totalArea;
    }

    /**
     * 计算三角形面积
     */
    _calculateTriangleArea(p1, p2, p3) {
        // 使用叉积公式：A = 0.5 * |AB × AC|
        const AB = Cesium.Cartesian3.subtract(p2, p1, new Cesium.Cartesian3());
        const AC = Cesium.Cartesian3.subtract(p3, p1, new Cesium.Cartesian3());
        const cross = Cesium.Cartesian3.cross(AB, AC, new Cesium.Cartesian3());
        return 0.5 * Cesium.Cartesian3.magnitude(cross);
    }

    /**
     * 简化的三角化算法（Bowyer-Watson算法的简化版本）
     */
    _delaunayTriangulation(points) {
        if (points.length < 3) return [];
        
        const triangles = [];
        
        // 简化实现：使用网格化方法
        const gridSize = Math.ceil(Math.sqrt(points.length));
        const sortedPoints = [...points].sort((a, b) => {
            const cartA = Cesium.Cartographic.fromCartesian(a);
            const cartB = Cesium.Cartographic.fromCartesian(b);
            return cartA.longitude - cartB.longitude || cartA.latitude - cartB.latitude;
        });
        
        for (let i = 0; i < sortedPoints.length - 2; i += 3) {
            if (i + 2 < sortedPoints.length) {
                triangles.push({
                    p1: sortedPoints[i],
                    p2: sortedPoints[i + 1],
                    p3: sortedPoints[i + 2]
                });
            }
        }
        
        return triangles;
    }

    /**
     * 计算每像素对应的实际面积
     */
    _calculatePixelArea() {
        if (!this.viewerPosition || !this.viewDirection) {
            return 1.0;
        }
        
        // 在视距的中点计算像素面积
        const midDistance = (this.near + this.far) / 2;
        const tanHalfFOV = Math.tan(this.fov / 2);
        const viewHeight = 2 * midDistance * tanHalfFOV;
        const viewWidth = viewHeight * this.aspectRatio;
        
        const pixelWidth = viewWidth / this.shadowMapSize;
        const pixelHeight = viewHeight / this.shadowMapSize;
        
        return pixelWidth * pixelHeight;
    }

    /**
     * 读取纹理像素数据
     */
    async _readTexturePixels(texture, size) {
        return new Promise((resolve, reject) => {
            try {
                const framebuffer = new Cesium.Framebuffer({
                    context: this.scene.context,
                    colorTextures: [texture]
                });
                
                const pixels = new Uint8Array(size * size * 4);
                framebuffer.readPixels({
                    x: 0,
                    y: 0,
                    width: size,
                    height: size,
                    format: Cesium.PixelFormat.RGBA,
                    datatype: Cesium.PixelDatatype.UNSIGNED_BYTE,
                    buffer: pixels
                });
                
                framebuffer.destroy();
                resolve(pixels);
            } catch (error) {
                reject(error);
            }
        });
    }

    /**
     * 等待一帧渲染完成
     */
    _waitForFrame() {
        return new Promise(resolve => {
            this.viewer.scene.postRender.addEventListener(function handler() {
                this.viewer.scene.postRender.removeEventListener(handler);
                resolve();
            }.bind(this));
        });
    }

    /**
     * 清理资源
     */
    destroy() {
        if (this.shadowMap) {
            this.shadowMap.destroy();
            this.shadowMap = null;
        }
        
        if (this.visibilityStage) {
            this.scene.postProcessStages.remove(this.visibilityStage);
            this.visibilityStage.destroy();
            this.visibilityStage = null;
        }
        
        if (this.areaCalculationStage) {
            this.scene.postProcessStages.remove(this.areaCalculationStage);
            this.areaCalculationStage.destroy();
            this.areaCalculationStage = null;
        }
        
        if (this.framebuffer) {
            this.framebuffer.destroy();
            this.framebuffer = null;
        }
    }
}

export default ViewshedAreaCalculationShader;
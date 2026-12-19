# 摄像头监控功能模块说明文档

## 目录

1. [功能概述](#功能概述)
2. [文件结构](#文件结构)
3. [核心功能实现](#核心功能实现)
4. [使用方法](#使用方法)
5. [参数详解](#参数详解)
6. [常见问题](#常见问题)

## 功能概述

摄像头监控模块是一个基于Cesium的3D可视化功能，允许用户在三维场景中添加、编辑和管理摄像头，并可视化其监控范围（可视域）。主要功能包括：

- 在3D场景中添加、编辑、删除摄像头
- 调整摄像头参数（位置、朝向、视角等）
- 实时显示摄像头可视域范围
- 一键切换所有摄像头的可见性
- 定位到特定摄像头
- 导入/导出摄像头数据
- 支持快速导航功能，方便在多个摄像头间切换管理

该模块采用模块化设计，将UI组件、核心逻辑、数据处理分离，便于维护和扩展。整体采用响应式架构，数据变化会立即反映到界面和可视化效果中。

## 文件结构

```
demo/src/components/monitor/
├── CameraMonitor.vue          # 主面板组件
├── CameraItem.vue             # 单个摄像头信息组件
├── ParameterControl.vue       # 参数控制组件（滑块和输入框）
├── CameraManagement.js        # 摄像头和可视域管理核心类
├── cameraEntityCreator.js     # 摄像头实体创建模块
├── cameraViewshedCreator.js   # 可视域创建模块
├── CameraViewshedAnalysis.js  # 基于阴影贴图的可视域分析类
├── cameraGlsl.js              # 可视域着色器代码
├── cameraDataIO.js            # 数据导入导出工具
├── cameraUtils.js             # 通用工具函数
└── MonitorDeveloperDcoument.md # 本文档
```

### 文件功能和关系

- **UI组件（Vue）**：

  - `CameraMonitor.vue`: 主控面板，负责整体布局和状态管理，包含摄像头列表、添加/删除功能、全局控制，以及与CameraManagement类的交互
  - `CameraItem.vue`: 显示和编辑单个摄像头信息，包含展开/折叠功能、参数编辑、删除和定位功能，使用响应式设计实时更新视图
  - `ParameterControl.vue`: 可复用的参数输入组件，集成滑块和数字输入框，支持鼠标滚轮调整值、实时更新和边界检查

- **核心逻辑（JavaScript）**：

  - `CameraManagement.js`: 管理摄像头和可视域的生命周期，负责创建、更新、删除摄像头实体和可视域实体，是连接UI层和Cesium可视化层的桥梁
  - `CameraViewshedAnalysis.js`: 实现基于着色器的复杂可视域分析，使用Cesium的阴影贴图和后期处理技术，实现对可见区域和不可见区域的可视化

- **功能模块（JavaScript）**：
  - `cameraEntityCreator.js`: 创建摄像头的Cesium实体，负责生成3D场景中摄像头的标记、标签等可视元素
  - `cameraViewshedCreator.js`: 创建可视域效果，可根据配置选择创建简单的几何可视域或复杂的基于阴影贴图的可视域
  - `cameraGlsl.js`: 可视域着色器的GLSL代码，用于后处理阶段对场景进行着色，区分可见区域和不可见区域
  - `cameraDataIO.js`: 处理摄像头数据的导入导出，支持JSON格式的数据保存和加载，并进行必要的数据验证
  - `cameraUtils.js`: 提供各种工具函数，如坐标转换、实体数据提取、位置计算等

## 核心功能实现

### 1. 摄像头管理

摄像头管理由`CameraManagement`类负责，主要功能包括创建摄像头实体、管理可视域，以及处理摄像头的可见性切换等操作。

```javascript
// 摄像头管理的核心类
export class CameraManagement {
  constructor(viewer) {
    this.viewer = viewer;
    this.cameras = new Map(); // 存储摄像头ID和对应的实体
    this.viewsheds = new Map(); // 存储摄像头ID和可视域实例

    // 摄像头图标和颜色配置
    this.cameraConfig = {
      labelOffset: new Cesium.Cartesian2(0, -30),
      visibleColor: Cesium.Color.fromCssColorString("#4CAF50").withAlpha(0.5),
      invisibleColor: Cesium.Color.fromCssColorString("#F44336").withAlpha(0.3),
    };
  }

  // 添加摄像头
  addCamera(camera) {
    // 创建摄像头实体和可视域
    // 返回创建成功与否的状态
  }

  // 更新摄像头
  updateCamera(camera) {
    // 更新摄像头实体和可视域
    // 返回更新成功与否的状态
  }

  // 移除摄像头
  removeCamera(cameraId, removeFromMap = true) {
    // 移除摄像头实体和可视域
    // 可选择是否从内部Map中移除记录
    // 返回移除成功与否的状态
  }

  // 切换摄像头可见性
  toggleCamera(cameraId, visible) {
    // 切换摄像头的可视域显示/隐藏
    // 返回切换成功与否的状态
  }

  // 创建并存储可视域到Map
  createAndStoreViewshed(camera) {
    // 调用cameraViewshedCreator创建可视域
    // 并将结果存储到viewsheds Map中
  }

  // 移除可视域
  removeViewshed(cameraId) {
    // 移除指定ID的可视域
    // 处理不同类型的可视域清理
  }

  // 清理所有资源
  cleanup() {
    // 组件卸载时调用，清理所有资源
    // 避免内存泄漏
  }
}
```

在实现上，`CameraManagement`类使用ES6的Map数据结构来存储摄像头实体和可视域对象，以摄像头ID为键。这样可以高效地管理和检索摄像头及其相关资源。该类采用模块化设计，将实体创建和可视域生成的具体逻辑委托给专门的模块，自身只负责生命周期管理。

### 2. 可视域分析

可视域分析基于Cesium的阴影映射（Shadow Mapping）技术，由`CameraViewshedAnalysis`类实现。这是整个监控功能的核心技术部分，通过创建虚拟光源相机、阴影贴图和后期处理来实现可视域效果。

```javascript
class CameraViewshedAnalysis {
  constructor(viewer, options) {
    this.viewer = viewer;
    this.viewPosition = options.viewPosition; // 摄像头位置
    this.viewDistance = options.viewDistance || 500.0; // 观测距离（米）
    this.viewHeading = options.heading || 0.0; // 水平角度
    this.viewPitch = options.pitch || 0.0; // 俯仰角度
    this.horizontalViewAngle = options.horizontalViewAngle || 90.0; // 水平视角
    this.verticalViewAngle = options.verticalViewAngle || 60.0; // 垂直视角
    this.visibleAreaColor =
      options.visibleAreaColor || Cesium.Color.GREEN.withAlpha(0.5); // 可见区域颜色
    this.invisibleAreaColor =
      options.invisibleAreaColor || Cesium.Color.RED.withAlpha(0.3); // 不可见区域颜色
    // ...其他参数初始化
  }

  // 添加可视域分析
  add() {
    this.createLightCamera(); // 创建光源相机
    this.createShadowMap(); // 创建阴影贴图
    this.drawFrustumOutline(); // 绘制视锥线
    this.drawSketch(); // 绘制视域轮廓
    this.createPostStage(); // 创建后期处理
  }

  // 创建光源相机（用于计算阴影）
  createLightCamera() {
    // 初始化一个模拟摄像头视角的虚拟相机
    this.lightCamera = new Cesium.Camera(this.viewer.scene);
    this.lightCamera.position = this.viewPosition;

    // 设置相机参数，包括近远平面、视场角、纵横比等
    // 这些参数决定了可视域的形状和范围
  }

  // 创建阴影贴图
  createShadowMap() {
    // 创建阴影贴图，用于后续的可见性分析
    this.shadowMap = new Cesium.ShadowMap({
      context: this.viewer.scene.context,
      lightCamera: this.lightCamera,
      // ...其他配置
    });
  }

  // 创建视锥线
  drawFrustumOutline() {
    // 绘制视锥体的轮廓线，帮助用户理解可视域的范围
  }

  // 创建视网（椭球体表示视域范围）
  drawSketch() {
    // 使用椭球体表示摄像头的视域范围
    // 通过设置椭球体的参数来匹配摄像头的视角特性
  }

  // 创建后期处理阶段（用于可视域着色）
  createPostStage() {
    // 创建后期处理着色器，对可见区域和不可见区域进行着色
    const postStage = new Cesium.PostProcessStage({
      fragmentShader: glsl, // 来自cameraGlsl.js的着色器代码
      uniforms: {
        // 各种着色器所需的参数
      },
    });
    this.postStage = this.viewer.scene.postProcessStages.add(postStage);
  }

  // 更新可视域分析
  update(options) {
    // 更新可视域参数并重新计算
  }

  // 清除可视域分析
  clear() {
    // 清理所有创建的资源，避免内存泄漏
  }
}
```

实现原理：

1. **创建光源相机**：使用Cesium的Camera对象模拟摄像头，设置其位置、方向和视场角等参数
2. **创建阴影贴图**：利用Cesium的ShadowMap功能，以光源相机为视点计算场景中的阴影
3. **绘制视锥线和轮廓**：创建可视化元素，帮助用户理解摄像头的视野范围
4. **后期处理**：使用GLSL着色器对渲染后的画面进行处理，根据阴影计算结果对可见区域和不可见区域进行不同颜色的着色

这种实现方式的优势在于可以准确地考虑地形、建筑物等场景元素对视线的遮挡，从而生成更真实的可视域效果。

### 3. GLSL着色器实现

可视域分析的核心是一个GLSL着色器程序，它在`cameraGlsl.js`中定义：

```javascript
export default `
#define USE_CUBE_MAP_SHADOW true
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
// ...更多uniform变量声明

void main(){
    // 获取颜色纹理
    vec4 color = texture(colorTexture, v_textureCoordinates);
    
    // 获取深度和计算世界坐标
    float depth = getDepth(texture(depthTexture, v_textureCoordinates));
    vec4 viewPos = toEye(v_textureCoordinates, depth);
    vec4 wordPos = czm_inverseView * viewPos;
    
    // 计算在虚拟相机中的坐标
    vec4 vcPos = camera_view_matrix * wordPos;
    float near = .001 * helsing_viewDistance;
    float dis = length(vcPos.xyz);
    
    // 判断是否在视距范围内
    if(dis > near && dis < helsing_viewDistance){
        // 透视投影检查是否在视锥体内
        vec4 posInEye = camera_projection_matrix * vcPos;
        
        if(visible(posInEye)){
            // 计算阴影可见性
            float vis = shadow(viewPos);
            if(vis > 0.3){
                // 可见区域着色
                color = mix(color, helsing_visibleAreaColor, 0.5);
            } else{
                // 不可见区域着色
                color = mix(color, helsing_invisibleAreaColor, 0.5);
            }
        }
    }
    
    // 输出最终颜色
    fragColor = color;
}
`;
```

着色器的工作原理是：

1. 获取每个像素的原始颜色和深度
2. 计算像素在世界坐标系中的位置
3. 将位置转换到摄像头视角的坐标系
4. 判断该点是否在摄像头的视距范围内
5. 使用阴影映射技术判断该点是否被遮挡
6. 根据可见性对像素进行着色处理

这种基于GPU的计算方式可以高效地处理整个场景的可视性分析，实时更新可视域效果。

### 4. 数据管理

摄像头数据的导入导出由`cameraDataIO.js`模块实现：

```javascript
// 导出摄像头数据为JSON文件
export function exportCamerasToJson(camerasData) {
  const dataStr = JSON.stringify(camerasData, null, 2);
  const dataUri = `data:application/json;charset=utf-8,${encodeURIComponent(dataStr)}`;
  const exportFileName = `camera-data-${new Date().toISOString().slice(0, 10)}.json`;

  // 创建下载链接并触发下载
  const linkElement = document.createElement("a");
  linkElement.setAttribute("href", dataUri);
  linkElement.setAttribute("download", exportFileName);
  linkElement.click();

  return true; // 导出成功
}

// 从文件导入摄像头数据
export function importCamerasFromFile(file, onSuccess, onError) {
  // 检查文件是否存在
  if (!file) {
    onError && onError("未选择文件");
    return;
  }

  // 创建文件读取器
  const reader = new FileReader();

  // 读取完成后的处理
  reader.onload = (e) => {
    try {
      // 解析JSON数据
      const importedCameras = JSON.parse(e.target.result);

      // 验证数据格式
      if (!Array.isArray(importedCameras)) {
        throw new Error("无效的数据格式，期望得到一个数组");
      }

      // 处理导入的数据，确保每个摄像头都有有效的ID
      const processedCameras = importedCameras.map((camera) => {
        if (!camera.id) {
          camera.id =
            Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
        }
        // 可以添加其他字段验证和默认值设置
        return camera;
      });

      // 调用成功回调
      onSuccess(processedCameras);
    } catch (error) {
      onError && onError(`解析文件失败: ${error.message}`);
    }
  };

  // 读取错误处理
  reader.onerror = (error) => {
    onError && onError(`读取文件失败: ${error}`);
  };

  // 开始读取文件
  reader.readAsText(file);
}
```

数据管理模块的设计考虑了以下几个方面：

1. **数据格式**：使用JSON格式保存摄像头配置，易于存储和传输
2. **数据验证**：导入时检查数据格式，确保符合预期结构
3. **数据完整性**：自动为缺少ID的摄像头生成唯一标识符
4. **错误处理**：提供错误回调机制，方便UI层提示用户
5. **异步处理**：使用FileReader API异步读取文件，不阻塞主线程

### 5. 可视域创建

`cameraViewshedCreator.js`模块负责创建可视域的可视化表示：

```javascript
import * as Cesium from "cesium";
import CameraViewshedAnalysis from "./CameraViewshedAnalysis";

// 创建摄像头可视域
export function createViewshed(viewer, camera, config = {}) {
  // 可以根据需要选择简单可视域或复杂可视域
  try {
    // 尝试创建基于阴影贴图的复杂可视域
    return createComplexViewshed(viewer, camera, config);
  } catch (error) {
    console.warn(`创建复杂可视域失败，切换到简单模式: ${error.message}`);
    // 如果复杂可视域失败，回退到简单可视域
    return createSimpleViewshed(viewer, camera, config);
  }
}

// 创建基于阴影贴图的复杂可视域
function createComplexViewshed(viewer, camera, config) {
  // 创建一个CameraViewshedAnalysis实例
  const viewshed = new CameraViewshedAnalysis(viewer, {
    viewPosition: Cesium.Cartesian3.fromDegrees(
      camera.position.longitude,
      camera.position.latitude,
      camera.position.height,
    ),
    viewDistance: camera.viewDistance,
    heading: camera.heading,
    pitch: camera.pitch,
    horizontalViewAngle: camera.horizontalViewAngle,
    verticalViewAngle: camera.verticalViewAngle,
    visibleAreaColor: config.visibleColor || Cesium.Color.GREEN.withAlpha(0.5),
    invisibleAreaColor:
      config.invisibleColor || Cesium.Color.RED.withAlpha(0.3),
  });

  // 添加可视域分析
  viewshed.add();
  return viewshed;
}

// 创建简单几何可视域
function createSimpleViewshed(viewer, camera, config) {
  // 使用基本几何形状创建可视域表示
  // 计算视锥几何形状
  // 创建实体并返回
}
```

可视域创建模块提供了两种创建方式：

1. **复杂可视域**：使用CameraViewshedAnalysis类，基于阴影贴图技术，可以精确计算地形和建筑物的遮挡
2. **简单可视域**：使用基本的几何图形（如三角形、多边形）来表示视锥体，计算量小但不能反映遮挡关系

根据场景复杂度和性能要求，系统会自动选择适合的可视域表示方式，在复杂可视域创建失败时会自动回退到简单可视域模式。

## 使用方法

### 添加到Vue项目

1. 在App.vue中导入并使用CameraMonitor组件：

```vue
<template>
  <div id="app">
    <!-- 其他组件 -->
    <CameraMonitor
      v-if="showCameraMonitor"
      :viewer="viewerRef"
      @close="showCameraMonitor = false"
    />
  </div>
</template>

<script>
import CameraMonitor from "@/views/demo/Cesium/monitor/CameraMonitor.vue";

export default {
  components: { CameraMonitor },
  data() {
    return {
      viewerRef: null,
      showCameraMonitor: false,
    };
  },
  mounted() {
    // 初始化Cesium Viewer
    this.viewerRef = new Cesium.Viewer("cesiumContainer");
  },
};
</script>
```

### 操作步骤

1. **添加摄像头**：

   - 点击"添加摄像头"按钮，进入添加模式
   - 在3D场景中点击位置放置摄像头
   - 摄像头会以默认参数添加到场景中，并自动展开详情面板
   - 可以通过点击面板标题展开/折叠摄像头详情

2. **编辑摄像头**：

   - 展开摄像头项目查看详细信息
   - 修改摄像头名称文本框
   - 使用各种参数控制器调整摄像头参数：
     - **可视距离**：调整摄像头可见范围的最大距离（米）
     - **水平视角**：调整摄像头的水平视场角（度）
     - **垂直视角**：调整摄像头的垂直视场角（度）
     - **朝向角度**：调整摄像头的水平朝向（度）
     - **俯仰角度**：调整摄像头的垂直俯仰角（度）
   - 参数修改后可视域会实时更新，显示修改效果

3. **控制可见性**：

   - 点击单个摄像头项中的"可见"/"隐藏"按钮控制该摄像头可视域的显示/隐藏
   - 使用面板顶部的"全部可见"/"全部隐藏"按钮控制所有摄像头的显示状态
   - 隐藏状态只影响可视域显示，摄像头实体仍然可见

4. **定位到摄像头**：

   - 在摄像头详情面板中点击"定位"按钮
   - 视图会自动飞行到摄像头位置，便于查看和调整
   - 也可以从快速导航侧边栏中点击摄像头名称快速定位并展开详情

5. **导出/导入数据**：
   - 点击"导出数据"将当前所有摄像头配置保存为JSON文件
   - 点击"导入数据"按钮选择之前保存的配置文件进行加载
   - 导入成功后会替换当前所有摄像头配置

## 参数详解

### 摄像头参数

| 参数名              | 说明                   | 默认值       | 取值范围                                | 单位  |
| ------------------- | ---------------------- | ------------ | --------------------------------------- | ----- |
| name                | 摄像头名称             | "摄像头 {n}" | 任意字符串                              | -     |
| position            | 位置(经度、纬度、高度) | -            | 经度[-180,180], 纬度[-90,90], 高度[0,∞) | 度/米 |
| viewDistance        | 可视距离               | 500          | [50, 5000]                              | 米    |
| horizontalViewAngle | 水平视角               | 90           | [1, 179]                                | 度    |
| verticalViewAngle   | 垂直视角               | 60           | [1, 179]                                | 度    |
| heading             | 朝向角度               | 0            | [0, 360]                                | 度    |
| pitch               | 俯仰角度               | -30          | [-90, 0]                                | 度    |
| visible             | 是否可见               | true         | true/false                              | -     |

### 参数影响：

- **可视距离**：决定可视域的最远距离，值越大可见范围越远，但对性能影响也越大
- **水平视角**：决定摄像头水平方向的视场角度，类似于相机镜头的广角程度
- **垂直视角**：决定摄像头垂直方向的视场角度，影响视域的上下范围
- **朝向角度**：摄像头的水平旋转角度，0度为正北，顺时针增加
- **俯仰角度**：摄像头的垂直俯仰角度，0度为水平，负值向下俯视，正值向上仰视（通常为负值）

### 摄像头数据结构

```javascript
{
  "id": "unique_id",            // 摄像头唯一标识符
  "name": "摄像头名称",          // 自定义名称
  "position": {                 // 摄像头位置信息
    "longitude": 114.123456,    // 经度（度）
    "latitude": 30.123456,      // 纬度（度）
    "height": 100.0             // 高度（米）
  },
  "viewDistance": 500,          // 可视距离（米）
  "horizontalViewAngle": 90,    // 水平视角（度）
  "verticalViewAngle": 60,      // 垂直视角（度）
  "heading": 0,                 // 朝向角度（度）
  "pitch": -30,                 // 俯仰角度（度）
  "visible": true               // 可视域是否可见
}
```

## 可视域技术原理

摄像头可视域分析基于以下技术实现：

### 1. 光源相机和阴影技术

- **光源相机**：使用Cesium的Camera类创建一个虚拟相机，模拟摄像头的位置、方向和视场
- **阴影贴图**：利用Cesium的ShadowMap功能计算场景中从摄像头位置看哪些区域可见/不可见
- **视锥体参数**：通过设置近平面、远平面、视场角等参数定义摄像头的可视范围

```javascript
// 创建光源相机
this.lightCamera = new Cesium.Camera(this.viewer.scene);
this.lightCamera.position = this.viewPosition;

// 设置视锥体参数
this.lightCamera.frustum.near = this.viewDistance * 0.0001; // 近平面
this.lightCamera.frustum.far = this.viewDistance; // 远平面

// 设置视场角
const hr = Cesium.Math.toRadians(this.horizontalViewAngle);
const vr = Cesium.Math.toRadians(this.verticalViewAngle);
this.lightCamera.frustum.fov = Math.max(hr, vr); // 视场角

// 设置相机朝向
this.lightCamera.setView({
  destination: this.viewPosition,
  orientation: {
    heading: Cesium.Math.toRadians(this.viewHeading),
    pitch: Cesium.Math.toRadians(this.viewPitch),
    roll: 0,
  },
});

// 创建阴影贴图
this.shadowMap = new Cesium.ShadowMap({
  context: this.viewer.scene.context,
  lightCamera: this.lightCamera,
  enabled: this.enabled,
  isPointLight: true,
  pointLightRadius: this.viewDistance,
  // ...其他参数
});
```

### 2. 后期处理着色

后期处理是可视域分析的关键环节，通过自定义GLSL着色器对场景进行处理：

```javascript
// 创建后期处理着色器
const postStage = new Cesium.PostProcessStage({
  fragmentShader: glsl, // 自定义GLSL着色器代码
  uniforms: {
    // 传递给着色器的参数
    shadowMap_textureCube: () => {
      // 更新和获取阴影贴图纹理
      this.shadowMap.update(Reflect.get(this.viewer.scene, "_frameState"));
      return Reflect.get(this.shadowMap, "_shadowMapTexture");
    },
    // ...其他uniform参数
    helsing_viewDistance: () => {
      return this.viewDistance; // 可视距离
    },
    helsing_visibleAreaColor: this.visibleAreaColor, // 可见区域颜色
    helsing_invisibleAreaColor: this.invisibleAreaColor, // 不可见区域颜色
  },
});

this.postStage = this.viewer.scene.postProcessStages.add(postStage);
```

GLSL着色器的核心逻辑是：

1. 获取每个像素的原始颜色和深度
2. 计算像素在世界坐标系和摄像头坐标系中的位置
3. 判断像素是否在摄像头的视距和视角范围内
4. 使用shadowMap功能判断像素是否被遮挡
5. 根据可见性对像素进行着色：
   - 可见区域：使用visibleAreaColor着色
   - 不可见区域：使用invisibleAreaColor着色

### 3. 可视区域表示

除了着色器表示外，系统还提供了几何表示方法：

1. **视锥线**：使用FrustumOutlineGeometry创建摄像头视锥体的线框表示
2. **视网轮廓**：使用椭球体表示摄像头的视域范围，通过设置minimumClock/maximumClock和minimumCone/maximumCone参数控制椭球体的可见部分

这些可视化元素有助于用户理解摄像头的监控范围和方向。

## 常见问题

### 1. 摄像头可视域不显示

可能原因：

- **可视距离设置过小**：如果可视距离太小，可视域可能不明显或难以观察
- **地形数据未加载完成**：Cesium地形可能尚未加载完毕，导致可视域计算错误
- **阴影贴图初始化失败**：WebGL相关限制或资源问题导致阴影贴图创建失败
- **后期处理错误**：GLSL着色器编译或执行出错

解决方案：

- 增大可视距离参数，推荐设置在100-2000米之间
- 等待地形数据加载完成，在地形细节显示后再添加摄像头
- 查看浏览器控制台是否有错误信息，根据具体错误调整
- 如果复杂可视域失败，系统会自动回退到简单几何可视域模式

### 2. 性能问题

当场景中有多个摄像头和可视域时，可能会出现性能下降的情况，尤其是在低配置设备上。

优化建议：

- **减少同时显示的摄像头数量**：只保留重要位置的摄像头可视域显示
- **减小可视距离**：可视距离越大，计算量越大，适当缩小可以提高性能
- **使用简单可视域模式**：在`cameraViewshedCreator.js`中强制使用简单几何可视域表示
- **降低分辨率**：调整`CameraViewshedAnalysis`类的size参数，降低阴影贴图分辨率
- **禁用软阴影**：将softShadows设置为false可减少着色器计算量

### 3. 导入数据失败

可能原因：

- **JSON格式错误**：导入的文件不是有效的JSON格式
- **数据结构不匹配**：导入的数据缺少必要的字段或结构与预期不符
- **文件读取权限问题**：浏览器无法读取选中的文件

解决方案：

- 确保导入的是通过导出功能生成的JSON文件，不要手动修改格式
- 查看错误提示信息，根据提示修正数据格式
- 检查数据中每个摄像头是否包含必要的字段（至少有position字段）
- 使用文本编辑器打开JSON文件，确认其格式是否正确

### 4. 视锥体方向不准确

可能原因：

- **角度参数理解错误**：混淆了heading和pitch的含义或方向
- **角度单位错误**：使用弧度代替了度，或反之
- **坐标系理解错误**：混淆了局部坐标系和全局坐标系

解决方案：

- 正确理解角度参数：heading是水平方向角（0为正北），pitch是俯仰角（向下为负）
- 确保UI中使用度作为单位，在内部计算时转换为弧度
- 使用"定位"按钮查看摄像头位置和朝向，调整参数直到满意

## 扩展开发

如果需要扩展此模块的功能，可以考虑：

1. **添加更多可视化选项**：

   - 自定义可视域颜色和透明度
   - 提供不同风格的视锥体表示
   - 添加距离环显示（类似雷达显示）

2. **实现摄像头视频流集成**：

   - 创建视频纹理显示实际摄像头画面
   - 支持连接IP摄像头或RTSP流
   - 添加视频画面预览窗口

3. **添加视域计算统计功能**：

   - 计算可视面积和覆盖范围
   - 可视范围与特定目标（如道路、建筑）的交集分析
   - 多摄像头覆盖优化分析

4. **优化可视域精度和性能**：

   - 实现多级细节(LOD)可视域表示
   - 基于距离的自动精度调整
   - 使用WebWorkers进行异步计算

5. **添加批量操作功能**：
   - 批量导入和部署摄像头
   - 根据预定义模板创建摄像头组
   - 基于地形和建筑物自动调整摄像头参数

开发时，请遵循现有的模块化结构，保持关注点分离，以便于代码维护和功能扩展。

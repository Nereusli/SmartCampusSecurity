# 🚀 可视域面积计算功能 - 快速入门指南

## 立即开始使用

### 第一步：启动项目

```bash
cd CesiumVueProject/demo
npm run dev
```

### 第二步：打开分析工具

1. 在 Cesium 视窗中，找到右下角的 **🧰 分析工具箱**
2. 点击展开工具箱
3. 在 **视域分析** 组中，点击 **📐 增强可视域分析**

### 第三步：选择分析模式

有两种分析模式：

- **👆 点击选点**: 手动选择观察点和方向
- **📹 当前相机**: 使用当前相机位置和角度

### 第四步：配置参数

切换到 **面积计算** 标签页，配置以下参数：

- **计算方法**: 选择网格采样法、多边形几何法或混合精确法
- **网格分辨率**: 调整精度 (10-200米)
- **视距范围**: 设置分析距离 (100-10000米)
- **地形遮挡**: 是否考虑地形影响

### 第五步：执行计算

点击 **开始计算** 按钮，等待计算完成。系统将显示：

- 可见区域面积
- 可见点数统计
- 可见度百分比
- 计算耗时

### 第六步：查看结果

使用以下功能查看和分析结果：

- **显示可见区域**: 在地图上高亮显示可见区域
- **显示网格点**: 查看采样点分布 (绿色=可见，红色=不可见)
- **导出结果**: 下载 JSON 格式的详细结果

## 🎯 使用技巧

### 1. 选择合适的计算方法

| 方法         | 适用场景           | 精度 | 速度 |
| ------------ | ------------------ | ---- | ---- |
| 网格采样法   | 科研分析、详细规划 | 最高 | 较慢 |
| 多边形几何法 | 实时应用、快速预览 | 中等 | 最快 |
| 混合精确法   | 商业应用、平衡需求 | 高   | 中等 |

### 2. 优化性能

- **大范围分析**: 使用多边形几何法或降低网格分辨率
- **高精度需求**: 使用网格采样法，设置较小网格间距
- **实时分析**: 开启实时计算，选择快速方法

### 3. 常用参数设置

```javascript
// 城市规划 - 平衡模式
{
  method: 'hybrid',
  gridResolution: 50,
  viewDistance: 2000,
  considerTerrain: true
}

// 科研分析 - 高精度模式
{
  method: 'grid',
  gridResolution: 25,
  viewDistance: 1500,
  considerTerrain: true
}

// 实时预览 - 快速模式
{
  method: 'polygon',
  viewDistance: 3000,
  considerTerrain: false
}
```

## 📋 完整示例

以下是一个完整的使用示例：

```vue
<template>
  <div id="cesiumContainer">
    <!-- 增强可视域分析 -->
    <EnhancedViewshedAnalysis
      v-if="showAnalysis"
      :viewer="viewer"
      @close="showAnalysis = false"
    />

    <!-- 启动按钮 -->
    <button class="start-analysis-btn" @click="showAnalysis = true">
      开始面积分析
    </button>
  </div>
</template>

<script>
import * as Cesium from "cesium";
import EnhancedViewshedAnalysis from "@/views/demo/Cesium/analysis/Viewshed/EnhancedViewshedAnalysis.vue";

export default {
  components: {
    EnhancedViewshedAnalysis,
  },
  data() {
    return {
      viewer: null,
      showAnalysis: false,
    };
  },
  mounted() {
    this.initCesium();
  },
  methods: {
    initCesium() {
      this.viewer = new Cesium.Viewer("cesiumContainer", {
        terrainProvider: Cesium.createWorldTerrain(),
        imageryProvider: new Cesium.OpenStreetMapImageryProvider({
          url: "https://a.tile.openstreetmap.org/",
        }),
      });

      // 设置初始视角 (以北京为例)
      this.viewer.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(116.4074, 39.9042, 1000),
        orientation: {
          heading: Cesium.Math.toRadians(0),
          pitch: Cesium.Math.toRadians(-45),
          roll: 0.0,
        },
      });
    },
  },
};
</script>

<style>
#cesiumContainer {
  width: 100%;
  height: 100vh;
}

.start-analysis-btn {
  position: absolute;
  top: 20px;
  right: 20px;
  padding: 10px 20px;
  background: #667eea;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}
</style>
```

## 🔧 API 快速参考

### 基础配置

```javascript
const config = {
  calculationMethod: "grid", // 'grid' | 'polygon' | 'hybrid' | 'comparison'
  gridResolution: 50, // 网格间距 (米)
  viewDistance: 2000, // 视距 (米)
  considerTerrain: true, // 是否考虑地形
  realTimeCalculation: false, // 是否实时计算
};
```

### 摄像头参数

```javascript
const cameraData = {
  position: Cesium.Cartesian3.fromDegrees(116.4, 39.9, 100),
  direction: Cesium.Cartesian3.normalize(
    Cesium.Cartesian3.fromDegrees(116.41, 39.91, 0),
    new Cesium.Cartesian3(),
  ),
  fov: Cesium.Math.toRadians(90), // 视场角
  aspect: 1.0, // 宽高比
};
```

### 结果处理

```javascript
// 监听计算结果
onAreaCalculationResults(results) {
  console.log(`面积: ${results.area} m²`)
  console.log(`可见度: ${(results.visibility * 100).toFixed(1)}%`)
  console.log(`计算时间: ${results.calculationTime}ms`)

  // 根据结果执行后续操作
  if (results.area > 1000000) {
    this.showLargeAreaWarning()
  }
}
```

## 🎨 界面自定义

### 主题颜色配置

```css
/* 修改主题色 */
.viewshed-area-calculator-panel {
  --primary-color: #667eea;
  --success-color: #27ae60;
  --warning-color: #f39c12;
  --danger-color: #e74c3c;
}

/* 自定义面板样式 */
.panel-header {
  background: linear-gradient(
    90deg,
    var(--primary-color),
    var(--success-color)
  );
}
```

### 响应式断点

```css
/* 平板适配 */
@media (max-width: 768px) {
  .viewshed-area-calculator-panel {
    width: 90vw;
    right: 5vw;
  }
}

/* 手机适配 */
@media (max-width: 480px) {
  .viewshed-area-calculator-panel {
    width: 100vw;
    right: 0;
    border-radius: 0;
  }
}
```

## 📊 性能优化建议

### 1. 分级计算策略

```javascript
// 根据视距范围选择合适的方法
const getOptimalMethod = (viewDistance) => {
  if (viewDistance < 1000) return "grid"; // 小范围高精度
  if (viewDistance < 3000) return "hybrid"; // 中范围平衡
  return "polygon"; // 大范围快速
};
```

### 2. 内存管理

```javascript
// 及时清理大型数组
after calculation() {
  this.gridPoints = null
  this.visiblePositions = null
  // 强制垃圾回收
  if (window.gc) window.gc()
}
```

### 3. 计算优化

```javascript
// 使用 Web Workers 进行后台计算 (高级用法)
const worker = new Worker("viewshed-calculator-worker.js");
worker.postMessage({ config, cameraData });
worker.onmessage = (e) => {
  this.results = e.data;
};
```

## ⚠️ 注意事项

1. **地形数据**: 确保已加载高质量地形数据以获得准确结果
2. **性能监控**: 大范围高精度计算可能耗时较长，注意用户体验
3. **内存使用**: 高分辨率网格计算会占用较多内存
4. **浏览器兼容**: 部分功能需要现代浏览器支持

## 🆘 常见问题解决

### Q: 计算结果显示 NaN

A: 检查摄像头参数设置，确保位置和方向向量有效

### Q: 计算速度很慢

A: 降低网格分辨率或选择更快的计算方法

### Q: 可视化不显示

A: 确认 Cesium 实例已正确初始化，相机位置能看到结果区域

### Q: 内存不足

A: 减小分析范围或降低网格精度，及时清理计算结果

---

**准备好开始了吗？** 🚀

现在就打开项目，按照上述步骤开始您的第一次可视域面积分析吧！

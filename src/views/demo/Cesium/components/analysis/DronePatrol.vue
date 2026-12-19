<template>
  <div class="drone-patrol" ref="panelRef">
    <div class="panel-header" @mousedown="startDrag">
      <div class="drag-indicator">::::</div>
      <div class="panel-title"><i class="title-icon">🛸</i> 校园安全巡航
        <!-- 添加折叠按钮 -->
        <button class="collapse-btn" @click.stop="toggleCollapse">
          {{ isCollapsed ? '⬇️' : '⬆️' }}
        </button>
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>

    <div class="panel-content":class="{ 'collapsed': isCollapsed }">
      <div class="analysis-options">
        <!-- 文件上传区域 -->
        <div class="section-panel">
          <div class="section-title">
            <i class="section-icon">📁</i>
            区域选择
          </div>

           <!-- 校园区域 -->
           <div class="preset-select-container">
              <div class="preset-select-label">
                <i class="section-icon">🌏</i>
                未来城校区
              </div>
              <div class="preset-select-dropdown">
                <select v-model="presetGeoJson" @change="handlePresetChange" :disabled="isProcessing">
                  <option value="">请选择预设区域</option>
                  <option value="wlc">未来城建筑物</option>
                  <option value="walkable">未来城步行可达区</option>
                </select>
                <span class="preset-select-icon">▼</span>
              </div>
            </div>


          <div class="upload-container">
            <button
              class="upload-btn"
              :class="{ 'has-file': geoJsonFeatures.length > 0 }"
              @click="handleFileClick"
            >
              <i class="btn-icon">{{
                geoJsonFeatures.length > 0 ? "📄" : "📁"
              }}</i>
              <span>{{
                geoJsonFeatures.length > 0 ? "重新选择区域" : "选择巡航区域"
              }}</span>
            </button>
            <input
              ref="fileInput"
              type="file"
              accept=".geojson"
              @change="handleGeoJsonUpload"
              style="display: none"
            />
          </div>
          <div class="file-info" v-if="geoJsonFeatures.length > 0">
            <i class="info-icon">📊</i>
            <span>已加载 {{ geoJsonFeatures.length }} 个巡航区域</span>
          </div>
        </div>



        <!-- 区域类型选择 -->
        <div class="area-type-selection">
          <label>🎯 区域类型：</label>
          <div class="select-container">
            <select
              v-model="areaType"
              :disabled="isProcessing"
              @change="handleAreaTypeChange"
            >
              <option value="buildings">校园建筑物</option>
              <option value="walkable">步行可达区</option>
            </select>
            <div class="select-icon">▼</div>
          </div>
          <div class="type-description">
            {{ areaTypeDescription }}
          </div>
        </div>

        <!-- 在参数设置区域内添加 -->
        <div class="section-panel" v-if="geoJsonFeatures.length > 0">
          <div class="section-title">
            <i class="section-icon">📍</i>
            基站设置
          </div>
          <div class="parameter-list">
            <!-- 基站状态显示 -->
            <div class="info-row" v-if="hasStation">
              <span class="info-label">基站位置:</span>
              <span class="info-value">已设置</span>
              <button class="small-btn" @click="clearStation">重置</button>
            </div>
            <!-- 基站设置按钮 -->
            <button
              v-else
              class="control-btn"
              @click="startStationPicking"
              :disabled="isProcessing"
            >
              <i class="btn-icon">📍</i>
              点击设置基站位置
            </button>
          </div>
        </div>

        <!-- 参数设置区域 -->
        <div class="section-panel" v-if="geoJsonFeatures.length > 0">
          <div class="section-title">
            <i class="section-icon">⚙️</i>
            巡航参数
          </div>
          <div class="parameter-list">
            <div class="parameter-item">
              <label>扫视宽度:</label>
              <div class="slider-container">
                <input
                  type="range"
                  v-model.number="scanWidth"
                  min="2"
                  max="50"
                  step="2"
                />
                <span class="value-label">{{ scanWidth }}米</span>
              </div>
            </div>
            <div class="parameter-item">
              <label>扫视长度:</label>
              <div class="slider-container">
                <input
                  type="range"
                  v-model.number="scanLength"
                  min="2"
                  max="50"
                  step="2"
                />
                <span class="value-label">{{ scanLength }}米</span>
              </div>
            </div>

            <div class="parameter-item">
              <label>扫视高度:</label>
              <div class="slider-container">
                <input
                  type="range"
                  v-model.number="flightHeight"
                  min="10"
                  max="100"
                  step="5"
                />
                <span class="value-label">{{ flightHeight }}米</span>
              </div>
            </div>
          
          </div>
        </div>

         <!-- 巡航参数区域 -->
        <div class="section-panel" v-if="hasPlannedRoute">
          <div class="section-title">
            <i class="section-icon">🛸</i>
            巡航参数
          </div>
          <div class="parameter-list">
            <div class="parameter-item">
              <label>巡航速度:</label>
              <div class="slider-container">
                <input
                  type="range"
                  v-model.number="animationSpeed"
                  min="0.1"
                  max="5"
                  step="0.1"
                />
                <span class="value-label">{{ animationSpeed }}x</span>
              </div>
            </div>
            
            <!-- 新增视角模式选择 -->
            <div class="parameter-item">
              <label>视角模式:</label>
              <div class="select-container">
                <select v-model="cameraMode" :disabled="!animationRunning">
                  <option value="follow">跟随视角</option>
                  <option value="top">俯视视角</option>
                  <option value="fixed">固定视角</option>
                </select>
                <div class="select-icon">▼</div>
              </div>
            </div>

            <!-- 跟随视角的参数设置 -->
            <template v-if="cameraMode === 'follow'">
              <div class="parameter-item">
                <label>相机距离:</label>
                <div class="slider-container">
                  <input
                    type="range"
                    v-model.number="cameraDistance"
                    :min="-100"
                    :max="-10"
                    step="5"
                  />
                  <span class="value-label">{{ Math.abs(cameraDistance) }}米</span>
                </div>
              </div>
              <div class="parameter-item">
                <label>相机高度:</label>
                <div class="slider-container">
                  <input
                    type="range"
                    v-model.number="cameraHeight"
                    min="5"
                    max="50"
                    step="5"
                  />
                  <span class="value-label">{{ cameraHeight }}米</span>
                </div>
              </div>
            </template>
          </div>
        </div>

        <!-- 操作控制区域 -->
        <div class="section-panel" v-if="geoJsonFeatures.length > 0">
          <div class="section-title">
            <i class="section-icon">🎮</i>
            操作控制
          </div>
          <div class="control-buttons">
            <button
              class="control-btn"
              :class="{ active: hasPlannedRoute }"
              @click="planRoute"
              :disabled="isProcessing"
            >
              <i class="btn-icon">🗺️</i>
              {{ isProcessing ? "规划中..." : "规划路径" }}
            </button>

            <!-- 导出按钮 -->
            <button
              class="control-btn export-btn"
              @click="exportRoute"
              :disabled="!hasPlannedRoute || isProcessing"
            >
              <i class="btn-icon">📥</i>
              导出路径
            </button>

            <button
              class="control-btn animate-btn"
              :class="{ active: animationRunning }"
              @click="toggleAnimation"
              :disabled="!hasPlannedRoute || isProcessing"
            >
              <i class="btn-icon">{{ animationRunning ? "⏸️" : "▶️" }}</i>
              {{ animationRunning ? "停止巡航" : "开始巡航" }}
            </button>

            <button
              class="control-btn clear-btn"
              @click="clearData"
              :disabled="!hasData || isProcessing"
            >
              <i class="btn-icon">🗑️</i>
              清除数据
            </button>
          </div>
        </div>

        <!-- 状态信息区域 -->
        <div class="section-panel" v-if="hasData">
          <div class="section-title">
            <i class="section-icon">📊</i>
            状态信息
          </div>
          <div class="status-info">
            <div class="info-row">
              <span class="info-label">当前状态:</span>
              <span class="info-value">{{ currentStatus }}</span>
            </div>
            <div class="info-row" v-if="hasPlannedRoute">
              <span class="info-label">路径长度:</span>
              <span class="info-value">{{ formatDistance(routeLength) }}</span>
            </div>
            <div class="info-row" v-if="animationRunning">
              <span class="info-label">巡航进度:</span>
              <div class="progress-container">
                <div class="progress-bar">
                  <div
                    class="progress-fill"
                    :style="{ width: `${animationProgress}%` }"
                  ></div>
                </div>
                <span class="progress-value"
                  >{{ Math.round(animationProgress) }}%</span
                >
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 加载遮罩 -->
    <LoadingSpinner
      v-if="isProcessing"
      overlay
      :text="loadingText"
      spinnerStyle="rhombus"
    />
  </div>
</template>
<script setup>
import { ref, computed, watch, onBeforeUnmount } from "vue";
import * as Cesium from "cesium";
// import LoadingSpinner from "@/views/demo/Cesium/components/common/LoadingSpinner.vue";

const props = defineProps({
  viewer: {
    type: Object,
    required: true,
  },
});

const emit = defineEmits(["close"]);

// 拖拽相关
const panelRef = ref(null);
const isDragging = ref(false);
const dragOffset = ref({ x: 0, y: 0 });

// 控制面板收缩状态
const isCollapsed = ref(false); 

// 核心状态
const isProcessing = ref(false);
const loadingText = ref("");
const fileInput = ref(null);
const animationProgress = ref(0);
const animationSpeed = ref(5);
const routeLength = ref(0);
const flightHeight = ref(30);

// 相机控制相关状态
const cameraMode = ref('follow');  // 相机模式：'follow', 'top', 'fixed'
const cameraDistance = ref(-30);   // 相机跟随距离
const cameraHeight = ref(20);      // 相机高度
const currentHeading = ref(0);     // 当前朝向
const currentPitch = ref(0);       // 当前俯仰角

// 修改原有的 scanRange 为 scanWidth 和 scanLength
const scanWidth = ref(10); // 扫视区域宽度
const scanLength = ref(20); // 扫视区域长度

// 区域类型相关
const areaType = ref("buildings");

// 无人机基站相关
const droneStation = ref(null); // 存储基站位置
const hasStation = computed(() => droneStation.value !== null);

// 数据状态
const geoJsonFeatures = ref([]);
const geoJsonEntities = ref([]);
const routePositions = ref([]);
const routeEntities = ref([]);
const droneEntity = ref(null);
const animationRunning = ref(false);

// 收缩
const toggleCollapse = (e) => {
  e.stopPropagation(); // 防止触发拖拽
  isCollapsed.value = !isCollapsed.value;
};

// 预设区域选择
const presetGeoJson = ref("");
// 选择预设区域后自动加载对应的geojson
const handlePresetChange = async () => {
  if (!presetGeoJson.value) return;
  isProcessing.value = true;
  loadingText.value = "正在加载预设区域...";

  let url = "";
  if (presetGeoJson.value === "wlc") {
    url = "/area/wlc.geojson";
  } else if (presetGeoJson.value === "walkable") {
    url = "/area/步行可达区.geojson";
  }

  try {
    const response = await fetch(url);
    const geojson = await response.json();
    geoJsonFeatures.value = Array.isArray(geojson.features)
      ? geojson.features
      : [geojson];
    await loadGeoJsonToScene(); // 你已有的函数
    loadingText.value = `预设区域加载完成，共 ${geoJsonFeatures.value.length} 个区域`;
  } catch (error) {
    loadingText.value = "加载预设区域失败";
    console.error(error);
  } finally {
    isProcessing.value = false;
  }
};

// 计算属性
const hasData = computed(
  () => geoJsonFeatures.value.length > 0 || routePositions.value.length > 0,
);

const hasPlannedRoute = computed(() => routePositions.value.length > 0);

const currentStatus = computed(() => {
  if (isProcessing.value) return "处理中...";
  if (animationRunning.value) return "巡航中...";
  if (hasPlannedRoute.value) return "路径已规划";
  if (geoJsonFeatures.value.length > 0) return "区域已加载";
  return "等待上传区域";
});

// 区域类型描述
const areaTypeDescription = computed(() => {
  if (areaType.value === "buildings") {
    return "适用于多个规则几何形状的建筑区域，生成精确的覆盖路径";
  } else {
    return "适用于大面积不规则形状的步行区域，生成高效的覆盖路径";
  }
});

// 基站相关方法
const startStationPicking = () => {
  if (!props.viewer) return;

  loadingText.value = "请在地图上点击选择基站位置";

  // 添加点击事件处理器
  const handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);

  handler.setInputAction((click) => {
    try {
      const pickedLocation = props.viewer.scene.pickPosition(click.position);
      if (Cesium.defined(pickedLocation)) {
        setDroneStation(pickedLocation);
        handler.destroy(); // 清理事件处理器
        loadingText.value = "基站位置已设置";
      }
    } catch (error) {
      console.error("选择基站位置失败:", error);
      loadingText.value = "选择基站位置失败，请重试";
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};

const setDroneStation = (position) => {
  if (!props.viewer) return;

  clearStation();

  // 法向
  const up = props.viewer.scene.globe.ellipsoid.geodeticSurfaceNormal(position, new Cesium.Cartesian3());
  const cylinderHeight = 12;
  const diskOffset = 6;
  const labelOffset = 13;
  const billboardOffset = 8; // billboard略高于圆盘

  // 圆柱（主杆）
  const cylinder = props.viewer.entities.add({
    position,
    cylinder: {
      length: cylinderHeight,
      topRadius: 5,
      bottomRadius: 7,
      material: new Cesium.Color(1.0, 0.2, 0.2, 1.0),
      outline: true,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 1,
    },
  });

  // 顶部圆盘
  const topDiskPos = Cesium.Cartesian3.add(
    position,
    Cesium.Cartesian3.multiplyByScalar(up, diskOffset, new Cesium.Cartesian3()),
    new Cesium.Cartesian3()
  );
  const topDisk = props.viewer.entities.add({
    position: topDiskPos,
    ellipse: {
      semiMajorAxis: 2,
      semiMinorAxis: 2,
      material: Cesium.Color.PINK.withAlpha(0.85),
      height: 0,
      outline: true,
      outlineColor: Cesium.Color.WHITE,
    },
  });

  // 信号覆盖圈
  const coverEllipse = props.viewer.entities.add({
    position,
    ellipse: {
      semiMajorAxis: 25,
      semiMinorAxis: 25,
      material: Cesium.Color.RED.withAlpha(0.1),
      height: 0,
      outline: false,
    },
  });

  // Billboard（推荐用你自己的无人机基站图标，否则用默认pin）
  const billboardPos = Cesium.Cartesian3.add(
    position,
    Cesium.Cartesian3.multiplyByScalar(up, billboardOffset, new Cesium.Cartesian3()),
    new Cesium.Cartesian3()
  );
  const billboard = props.viewer.entities.add({
    position: billboardPos,
    billboard: {
      image: "/icons/drone-station.png", // 换成你自己的无人机基站图标路径
      width: 32,
      height: 32,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      // 可选：如果没有定制图标可用Cesium自带pin
      // image: Cesium.PinBuilder ? new Cesium.PinBuilder().fromColor(Cesium.Color.RED, 48).toDataURL() : undefined,
    },
  });

  // Label
  const labelPos = Cesium.Cartesian3.add(
    position,
    Cesium.Cartesian3.multiplyByScalar(up, labelOffset, new Cesium.Cartesian3()),
    new Cesium.Cartesian3()
  );
  const label = props.viewer.entities.add({
    position: labelPos,
    label: {
      text: "无人机基站",
      font: "bold 15px sans-serif",
      fillColor: Cesium.Color.RED,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 3,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      pixelOffset: new Cesium.Cartesian2(0, -10),
      scale: 1.1,
      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 10000)
    }
  });

  droneStation.value = {
    entities: [cylinder, topDisk, coverEllipse, billboard, label],
    position,
  };
};

const clearStation = () => {
  if (droneStation.value?.entity && props.viewer) {
    props.viewer.entities.remove(droneStation.value.entity);
  }
  droneStation.value = null;
};

// 拖拽处理
const startDrag = (e) => {
  if (e.target.closest(".panel-close")) return;

  isDragging.value = true;
  const rect = panelRef.value.getBoundingClientRect();
  dragOffset.value = {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };

  document.addEventListener("mousemove", handleDrag);
  document.addEventListener("mouseup", stopDrag);
};

const handleDrag = (e) => {
  if (!isDragging.value) return;

  const x = e.clientX - dragOffset.value.x;
  const y = e.clientY - dragOffset.value.y;

  const maxX = window.innerWidth - panelRef.value.offsetWidth;
  const maxY = window.innerHeight - panelRef.value.offsetHeight;

  panelRef.value.style.left = `${Math.min(Math.max(0, x), maxX)}px`;
  panelRef.value.style.top = `${Math.min(Math.max(0, y), maxY)}px`;
};

const stopDrag = () => {
  isDragging.value = false;
  document.removeEventListener("mousemove", handleDrag);
  document.removeEventListener("mouseup", stopDrag);
};

// 点是否在多边形内
const isPointInPolygon = (point, polygon) => {
  try {
    if (!point || !polygon || polygon.length < 3) {
      return false;
    }

    const cartoPoint = Cesium.Cartographic.fromCartesian(point);
    if (
      !cartoPoint ||
      !isFinite(cartoPoint.latitude) ||
      !isFinite(cartoPoint.longitude)
    ) {
      return false; 
    }

    const pointLon = Cesium.Math.toDegrees(cartoPoint.longitude);
    const pointLat = Cesium.Math.toDegrees(cartoPoint.latitude);

    if (!isFinite(pointLon) || !isFinite(pointLat)) {
      return false;
    }

    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      try {
        const cartoI = Cesium.Cartographic.fromCartesian(polygon[i]);
        const cartoJ = Cesium.Cartographic.fromCartesian(polygon[j]);

        if (
          !cartoI ||
          !cartoJ ||
          !isFinite(cartoI.latitude) ||
          !isFinite(cartoI.longitude) ||
          !isFinite(cartoJ.latitude) ||
          !isFinite(cartoJ.longitude)
        ) {
          continue;
        }

        const lonI = Cesium.Math.toDegrees(cartoI.longitude);
        const latI = Cesium.Math.toDegrees(cartoI.latitude);
        const lonJ = Cesium.Math.toDegrees(cartoJ.longitude);
        const latJ = Cesium.Math.toDegrees(cartoJ.latitude);

        if (
          latI > pointLat !== latJ > pointLat &&
          pointLon < ((lonJ - lonI) * (pointLat - latI)) / (latJ - latI) + lonI
        ) {
          inside = !inside;
        }
      } catch (e) {
        console.warn("点位判断计算出错，跳过当前边");
        continue;
      }
    }
    return inside;
  } catch (error) {
    console.error("点位判断失败:", error);
    return false;
  }
};

// 文件处理
const handleFileClick = () => {
  fileInput.value?.click();
};

// 修改文件上传处理函数
const handleGeoJsonUpload = async (event) => {
  const file = event.target.files[0];
  if (!file) {
    loadingText.value = "请选择 GeoJSON 文件";
    return;
  }

  isProcessing.value = true;
  loadingText.value = "正在解析 GeoJSON 文件...";

  try {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const geojson = JSON.parse(reader.result);
        geoJsonFeatures.value = Array.isArray(geojson.features)
          ? geojson.features
          : [geojson];

        // 根据加载的区域特征自动推荐区域类型
        const recommendedType = analyzeAreaType(geoJsonFeatures.value);
        areaType.value = recommendedType;

        await loadGeoJsonToScene();
        loadingText.value = `GeoJSON 加载完成，共 ${geoJsonFeatures.value.length} 个区域`;
      } catch (error) {
        console.error("GeoJSON 解析失败:", error);
        loadingText.value = "GeoJSON 解析失败，请检查文件格式";
      } finally {
        isProcessing.value = false;
      }
    };
    reader.readAsText(file);
  } catch (error) {
    console.error("文件读取失败:", error);
    loadingText.value = "文件读取失败";
    isProcessing.value = false;
  }
};

// 分析区域类型
const analyzeAreaType = (features) => {
  try {
    // 如果只有1-2个区域，且面积较大或形状复杂，推荐为步行可达区
    if (features.length <= 2) {
      const complexityThreshold = 20; // 多边形顶点数阈值
      const isComplex = features.some((feature) => {
        const coordinates = feature.geometry.coordinates[0];
        return coordinates.length > complexityThreshold;
      });

      if (isComplex) {
        return "walkable";
      }
    }

    // 默认为建筑物类型
    return "buildings";
  } catch (error) {
    console.warn("区域类型分析失败，使用默认类型:", error);
    return "buildings";
  }
};

const loadGeoJsonToScene = async () => {
  if (!props.viewer) return;

  try {
    // 清除现有实体
    clearExistingEntities();

    // 准备样式选项
    const polygonStyleOptions = {
      stroke: true,
      fill: true,
      strokeColor: Cesium.Color.ORANGE,
      fillColor: Cesium.Color.YELLOW.withAlpha(0.5),
      strokeWidth: 2,
      clampToGround: true,
    };

    const multiPolygonStyleOptions = {
      stroke: true,
      fill: true,
      strokeColor: Cesium.Color.BLUE,
      fillColor: Cesium.Color.GREEN.withAlpha(0.8),
      strokeWidth: 2,
      clampToGround: true,
    };

    // 将features转换为FeatureCollection
    const geoJsonData = {
      type: "FeatureCollection",
      features: geoJsonFeatures.value,
    };

    // 使用GeoJsonDataSource加载数据
    const dataSource = await Cesium.GeoJsonDataSource.load(
      geoJsonData,
      polygonStyleOptions,
    );

    // 处理每个实体
    const entities = dataSource.entities.values;
    for (const entity of entities) {
      if (entity.polygon) {
        // 根据是否为MultiPolygon选择样式
        const isMultiPolygon = entity.properties?.isMultiPolygon?.getValue();
        const style = isMultiPolygon ? multiPolygonStyleOptions : polygonStyleOptions;

        // 设置多边形样式
        entity.polygon.material = new Cesium.ColorMaterialProperty(
          style.fillColor,
        );
        entity.polygon.outline = true;
        entity.polygon.outlineColor = style.strokeColor;
        entity.polygon.outlineWidth = style.strokeWidth;

        // 特别处理 MultiPolygon 的内部环
        if (isMultiPolygon) {
          // 获取原始的 MultiPolygon 坐标数据
          const coordinates = entity.properties.coordinates?.getValue();
          if (coordinates) {
            try {
              const polygons = JSON.parse(coordinates);
              // 为每个多边形的内环创建新的实体
              polygons.forEach((polygon) => {
                // 跳过外环(索引0)，处理所有内环
                for (let i = 1; i < polygon.length; i++) {
                  const innerRing = polygon[i];
                  const positions = innerRing.map((coord) =>
                    Cesium.Cartesian3.fromDegrees(coord[0], coord[1]),
                  );

                  // 创建内环边界线
                  props.viewer.entities.add({
                    polyline: {
                      positions: [...positions, positions[0]], // 闭合环
                      width: multiPolygonStyleOptions.strokeWidth,
                      material: new Cesium.ColorMaterialProperty(
                        Cesium.Color.DEEPSKYBLUE.withAlpha(0.8), // Changed to bright deep blue
                      ),
                      clampToGround: true,
                    },
                    parent: entity, // 关联到父实体
                  });
                }
              });
            } catch (e) {
              console.warn("处理多边形内环失败:", e);
            }
          }
        }

        // 如果实体有属性，添加标签
        if (entity.properties) {
          addEntityLabel(entity);
        }
      }
    }

    // 自定义处理 MultiPolygon 类型
    const processMultiPolygon = (feature) => {
      if (feature.geometry.type === "MultiPolygon") {
        feature.geometry.coordinates.forEach((polygonCoords) => {
          // 处理每个多边形的所有环（包括外环和内环）
          polygonCoords.forEach((ring, index) => {
            const positions = ring.map((coord) =>
              Cesium.Cartesian3.fromDegrees(coord[0], coord[1]),
            );

            // 创建边界线实体
            props.viewer.entities.add({
              polyline: {
                positions: [...positions, positions[0]], // 闭合环
                width: multiPolygonStyleOptions.strokeWidth,
                material: new Cesium.ColorMaterialProperty(
                  index === 0 // 外环使用蓝色，内环使用较亮的深蓝色
                    ? Cesium.Color.BLUE
                    : Cesium.Color.DEEPSKYBLUE, // Changed to bright deep blue
                ),
                clampToGround: true,
              },
            });
          });
        });
      }
    };

    // 处理所有 MultiPolygon 特征
    geoJsonFeatures.value.forEach((feature) => {
      if (feature.geometry?.type === "MultiPolygon") {
        processMultiPolygon(feature);
      }
    });

    // 添加到查看器
    await props.viewer.dataSources.add(dataSource);
    geoJsonEntities.value.push(dataSource);

    // 定位到数据范围
    props.viewer.zoomTo(dataSource);
  } catch (error) {
    console.error("加载GeoJSON数据失败:", error);
    throw error;
  }
};

// 清除现有实体
const clearExistingEntities = () => {
  geoJsonEntities.value.forEach((entity) => {
    if (props.viewer.dataSources.contains(entity)) {
      props.viewer.dataSources.remove(entity);
    }
  });
  geoJsonEntities.value = [];
  props.viewer.entities.removeAll();
};

// 添加实体标签
const addEntityLabel = (entity) => {
  try {
    // 查找合适的标签属性
    const labelProperty = findLabelProperty(entity.properties);
    if (labelProperty) {
      entity.label = new Cesium.LabelGraphics({
        text: labelProperty.toString(),
        font: "14px sans-serif",
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        outlineWidth: 2,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
        pixelOffset: new Cesium.Cartesian2(0, -10),
        showBackground: true,
        backgroundColor: new Cesium.Color(0.165, 0.165, 0.165, 0.7),
        backgroundPadding: new Cesium.Cartesian2(7, 5),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      });
    }
  } catch (e) {
    console.warn("添加实体标签失败:", e);
  }
};

// 查找标签属性
const findLabelProperty = (properties) => {
  if (!properties) return null;

  const labelProperties = ["name", "名称", "title", "标题"];
  const propertyNames = properties.propertyNames || [];

  for (const name of propertyNames) {
    if (labelProperties.includes(name.toLowerCase())) {
      return properties[name].getValue();
    }
  }
  return null;
};

// 路径规划相关
const calculateRoute = async (features) => {
  try {
    if (areaType.value === "buildings") {
      return await calculateBuildingsRoute(features);
    } else {
      return await calculateWalkableRoute(features);
    }
  } catch (error) {
    console.error("路径计算失败:", error);
    throw error;
  }
};

// 校园建筑物类型路径规划
const calculateBuildingsRoute = async (features) => {
  try {
    console.log("开始路径规划，输入数据:", features);

    // Validate drone station position
    if (!droneStation.value?.position) {
      throw new Error("请先设置无人机基站位置");
    }

    const stationPosition = droneStation.value.position;

    // 1. 计算矩形扫视区域覆盖所需的参数
    const calculateCoverageParams = (minLat, maxLat, minLon, maxLon) => {
      const metersPerDegree = 111319.9; // 赤道上每度对应的米数
      const centerLat = (minLat + maxLat) / 2;
      const latCorrectionFactor = Math.cos(Cesium.Math.toRadians(centerLat));

      // 转换扫视区域为经纬度增量
      const deltaLat = scanLength.value / metersPerDegree;
      const deltaLon =
        scanWidth.value / (metersPerDegree * latCorrectionFactor);

      // 计算需要的行数和列数
      const areaWidth =
        (maxLon - minLon) * metersPerDegree * latCorrectionFactor;
      const areaHeight = (maxLat - minLat) * metersPerDegree;

      // 计算重叠率（保证20%的重叠）
      const overlapFactor = 0.8;
      const effectiveWidth = scanWidth.value * overlapFactor;
      const effectiveLength = scanLength.value * overlapFactor;

      const rows = Math.ceil(areaHeight / effectiveLength);
      const cols = Math.ceil(areaWidth / effectiveWidth);

      return {
        deltaLat,
        deltaLon,
        rows,
        cols,
        effectiveWidth,
        effectiveLength,
      };
    };

    // 2. 生成覆盖路径点
    const generateCoveragePath = (polygon, bounds, coverageParams) => {
      const { minLat, maxLat, minLon, maxLon } = bounds;
      const { deltaLat, deltaLon, rows, cols } = coverageParams;

      const path = [];
      let isReverse = false;

      // 选择较小的维度作为主扫描方向
      const scanVertically = rows < cols;

      if (scanVertically) {
        // 垂直扫描模式
        for (let j = 0; j <= cols; j++) {
          const lon = minLon + j * deltaLon * 0.8; // 0.8为重叠系数
          const columnPoints = [];

          for (let i = 0; i <= rows; i++) {
            const lat = minLat + i * deltaLat * 0.8;

            // 验证点是否在多边形内
            const point = Cesium.Cartesian3.fromDegrees(
              lon,
              lat,
              flightHeight.value,
            );
            if (isPointInPolygon(point, polygon)) {
              columnPoints.push(point);
            }
          }

          if (isReverse) {
            columnPoints.reverse();
          }

          path.push(...columnPoints);
          isReverse = !isReverse;
        }
      } else {
        // 水平扫描模式
        for (let i = 0; i <= rows; i++) {
          const lat = minLat + i * deltaLat * 0.8;
          const rowPoints = [];

          for (let j = 0; j <= cols; j++) {
            const lon = minLon + j * deltaLon * 0.8;

            // 验证点是否在多边形内
            const point = Cesium.Cartesian3.fromDegrees(
              lon,
              lat,
              flightHeight.value,
            );
            if (isPointInPolygon(point, polygon)) {
              rowPoints.push(point);
            }
          }

          if (isReverse) {
            rowPoints.reverse();
          }

          path.push(...rowPoints);
          isReverse = !isReverse;
        }
      }

      return path;
    };

    // 3. 处理每个多边形
    const allRoutes = [];

    for (const feature of features) {
      try {
        const coords = feature.geometry.coordinates[0];

        // 构建多边形顶点
        const polygon = coords.map((coord) => {
          if (!Array.isArray(coord) || coord.length < 2) {
            throw new Error("无效的坐标数据");
          }
          return Cesium.Cartesian3.fromDegrees(
            coord[0],
            coord[1],
            flightHeight.value,
          );
        });

        // 计算边界
        const lats = coords.map((coord) => coord[1]);
        const lons = coords.map((coord) => coord[0]);
        const bounds = {
          minLat: Math.min(...lats),
          maxLat: Math.max(...lats),
          minLon: Math.min(...lons),
          maxLon: Math.max(...lons),
        };

        // 计算覆盖参数
        const coverageParams = calculateCoverageParams(
          bounds.minLat,
          bounds.maxLat,
          bounds.minLon,
          bounds.maxLon,
        );

        // 生成覆盖路径
        const path = generateCoveragePath(polygon, bounds, coverageParams);

        if (path.length > 0) {
          allRoutes.push(path);
        }
      } catch (error) {
        console.error("处理多边形失败:", error);
        continue;
      }
    }

    if (allRoutes.length === 0) {
      throw new Error("未能生成有效路径");
    }

    // 4. 连接多个多边形的路径，从基站起点开始
    const finalRoute = [];
    finalRoute.push(stationPosition); // Start at the base station
    let currentRoute = null;
    const remainingRoutes = new Set(allRoutes);

    // Find the closest route to the station to start with
    let minDistance = Infinity;
    let shouldReverse = false; // Declare shouldReverse here
    for (const route of remainingRoutes) {
      const startDist = Cesium.Cartesian3.distance(stationPosition, route[0]);
      const endDist = Cesium.Cartesian3.distance(
        stationPosition,
        route[route.length - 1],
      );

      if (startDist < minDistance) {
        minDistance = startDist;
        currentRoute = route;
        shouldReverse = false;
      }
      if (endDist < minDistance) {
        minDistance = endDist;
        currentRoute = route;
        shouldReverse = true;
      }
    }

    if (!currentRoute) {
      throw new Error("无法找到合适的起始路径");
    }

    // Add the first route
    if (shouldReverse) {
      finalRoute.push(...currentRoute.reverse());
    } else {
      finalRoute.push(...currentRoute);
    }
    remainingRoutes.delete(currentRoute);

    // Connect remaining routes
    while (remainingRoutes.size > 0) {
      const lastPoint = finalRoute[finalRoute.length - 1];
      minDistance = Infinity;
      let nextRoute = null;
      shouldReverse = false; // Reset shouldReverse for each iteration

      for (const route of remainingRoutes) {
        const startDist = Cesium.Cartesian3.distance(lastPoint, route[0]);
        const endDist = Cesium.Cartesian3.distance(
          lastPoint,
          route[route.length - 1],
        );

        if (startDist < minDistance) {
          minDistance = startDist;
          nextRoute = route;
          shouldReverse = false;
        }
        if (endDist < minDistance) {
          minDistance = endDist;
          nextRoute = route;
          shouldReverse = true;
        }
      }

      if (nextRoute) {
        if (shouldReverse) {
          finalRoute.push(...nextRoute.reverse());
        } else {
          finalRoute.push(...nextRoute);
        }
        remainingRoutes.delete(nextRoute);
      }
    }

    // 5. 返回基站
    if (finalRoute.length > 0) {
      finalRoute.push(stationPosition); // End at the base station
    }

    console.log("生成的路径点数:", finalRoute.length);
    return finalRoute;
  } catch (error) {
    console.error("路径计算失败:", error);
    throw error;
  }
};


const calculateWalkableRoute = async (features) => {
  try {
    const startTime = performance.now();
    console.log(`开始路径规划 - 操作人: Nereusli, 时间: 2025-06-17 19:16:23`);

    if (!droneStation.value?.position) {
      throw new Error("请先设置无人机基站位置");
    }

    const stationPosition = droneStation.value.position;

    // 计算总边界范围
    const calculateTotalBounds = (features) => {
      let minLat = Infinity, maxLat = -Infinity;
      let minLon = Infinity, maxLon = -Infinity;

      features.forEach(feature => {
        feature.geometry.coordinates.forEach(polygon => {
          polygon[0].forEach(coord => {
            minLon = Math.min(minLon, coord[0]);
            maxLon = Math.max(maxLon, coord[0]);
            minLat = Math.min(minLat, coord[1]);
            maxLat = Math.max(maxLat, coord[1]);
          });
        });
      });

      return { minLat, maxLat, minLon, maxLon };
    };

    // 网格单元类
    class GridCell {
      constructor(center, bounds) {
        this.center = center;
        this.bounds = bounds;
        this.visited = false;
        this.inPolygon = false;
      }
    }

    // 创建网格
    const createGrid = (bounds, cellSize) => {
      const metersPerDegree = 111319.9;
      const latCellSize = cellSize / metersPerDegree;
      const lonCellSize = cellSize / (metersPerDegree * Math.cos(Cesium.Math.toRadians((bounds.minLat + bounds.maxLat) / 2)));

      const grid = [];
      for (let lat = bounds.minLat; lat <= bounds.maxLat; lat += latCellSize) {
        for (let lon = bounds.minLon; lon <= bounds.maxLon; lon += lonCellSize) {
          const center = Cesium.Cartesian3.fromDegrees(lon, lat, flightHeight.value);
          const cellBounds = {
            minLat: lat,
            maxLat: lat + latCellSize,
            minLon: lon,
            maxLon: lon + lonCellSize
          };
          grid.push(new GridCell(center, cellBounds));
        }
      }
      return grid;
    };

    // 判断点是否在多边形内
    const isPointInPolygon2D = (point, polygon) => {
      let inside = false;
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i][0], yi = polygon[i][1];
        const xj = polygon[j][0], yj = polygon[j][1];
        
        if (((yi > point[1]) !== (yj > point[1])) &&
            (point[0] < (xj - xi) * (point[1] - yi) / (yj - yi) + xi)) {
          inside = !inside;
        }
      }
      return inside;
    };

    // 标记有效网格
    const markValidCells = (grid, features) => {
      grid.forEach(cell => {
        const cartographic = Cesium.Cartographic.fromCartesian(cell.center);
        const point = [
          Cesium.Math.toDegrees(cartographic.longitude),
          Cesium.Math.toDegrees(cartographic.latitude)
        ];

        for (const feature of features) {
          for (const polygon of feature.geometry.coordinates) {
            const outerRing = polygon[0];
            const innerRings = polygon.slice(1);
            
            if (isPointInPolygon2D(point, outerRing) && 
                !innerRings.some(ring => isPointInPolygon2D(point, ring))) {
              cell.inPolygon = true;
              break;
            }
          }
          if (cell.inPolygon) break;
        }
      });
      return grid;
    };

    // 优化访问顺序
    const optimizeVisitOrder = (validCells, startPosition) => {
      const path = [];
      const unvisitedCells = validCells.filter(cell => cell.inPolygon);
      let currentPos = startPosition;

      // 添加起点
      path.push(currentPos);

      while (unvisitedCells.length > 0) {
        let bestIndex = 0;
        let bestDistance = Infinity;
        let bestDirectionScore = -Infinity;

        // 计算当前移动方向
        const currentDirection = path.length >= 2 ? 
          Cesium.Cartesian3.subtract(
            path[path.length - 1],
            path[path.length - 2],
            new Cesium.Cartesian3()
          ) : undefined;

        // 寻找最佳下一个点
        unvisitedCells.forEach((cell, index) => {
          const distance = Cesium.Cartesian3.distance(currentPos, cell.center);
          let directionScore = 0;

          if (currentDirection) {
            const potentialDirection = Cesium.Cartesian3.subtract(
              cell.center,
              currentPos,
              new Cesium.Cartesian3()
            );
            directionScore = Cesium.Cartesian3.dot(
              Cesium.Cartesian3.normalize(currentDirection, new Cesium.Cartesian3()),
              Cesium.Cartesian3.normalize(potentialDirection, new Cesium.Cartesian3())
            );
          }

          // 综合评分：距离和方向变化的加权和
          const score = distance * (1 - Math.max(0, directionScore) * 0.3);

          if (score < bestDistance) {
            bestDistance = score;
            bestIndex = index;
            bestDirectionScore = directionScore;
          }
        });

        // 添加最佳点到路径
        const bestCell = unvisitedCells[bestIndex];
        path.push(bestCell.center);
        currentPos = bestCell.center;
        unvisitedCells.splice(bestIndex, 1);
      }

      // 添加终点（返回起点）
      path.push(startPosition);

      return path;
    };

    // 路径平滑
    const smoothPath = (path) => {
      if (path.length < 3) return path;

      const smoothed = [path[0]];
      const smoothFactor = 0.3;

      for (let i = 1; i < path.length - 1; i++) {
        const prev = path[i - 1];
        const curr = path[i];
        const next = path[i + 1];

        const midPoint = new Cesium.Cartesian3();
        Cesium.Cartesian3.lerp(prev, next, 0.5, midPoint);

        const smoothedPoint = new Cesium.Cartesian3();
        Cesium.Cartesian3.lerp(curr, midPoint, smoothFactor, smoothedPoint);

        smoothed.push(smoothedPoint);
      }

      smoothed.push(path[path.length - 1]);
      return smoothed;
    };

    // 主执行逻辑
    const bounds = calculateTotalBounds(features);
    const cellSize = Math.min(scanWidth.value, scanLength.value) * 0.7;
    const grid = createGrid(bounds, cellSize);
    const validGrid = markValidCells(grid, features);
    const basePath = optimizeVisitOrder(validGrid, stationPosition);
    const finalPath = smoothPath(basePath);

    const endTime = performance.now();
    console.log(`路径规划完成 - 耗时: ${(endTime - startTime).toFixed(2)}ms`);
    console.log(`生成路径点数: ${finalPath.length}`);

    return finalPath;

  } catch (error) {
    console.error("路径规划失败:", error);
    throw error;
  }
};



// 修改 planRoute 函数，添加扫视区域的可视化
const planRoute = async () => {
  if (!geoJsonFeatures.value.length) {
    loadingText.value = "请先上传 GeoJSON 文件";
    return;
  }

  isProcessing.value = true;
  loadingText.value = "正在规划路径...";

  try {
    // 清除现有路径和实体
    clearRouteEntities();

    const features = geoJsonFeatures.value.filter((feature) => {
      const geometryType = feature.geometry?.type;
      return geometryType === "Polygon" || geometryType === "MultiPolygon";
    });

    // const features = geoJsonFeatures.value.filter(
    //   feature => feature.geometry?.type === 'Polygon'
    // );
    if (!features.length) {
      throw new Error("无有效的 Polygon 面元素");
    }

    // 计算路径
    const calculatedRoute = await calculateRoute(features);
    console.log("计算得到的路径点数:", calculatedRoute.length);

    if (calculatedRoute && calculatedRoute.length > 1) {
      // 保存路径点
      routePositions.value = calculatedRoute;

      // 计算路径长度
      routeLength.value = calculateRouteLength(calculatedRoute);

      try {
        // 1. 验证并过滤无效的路径点
        const validPositions = calculatedRoute.filter(
          (pos) =>
            pos &&
            Cesium.defined(pos) &&
            pos instanceof Cesium.Cartesian3 &&
            isFinite(pos.x) &&
            isFinite(pos.y) &&
            isFinite(pos.z),
        );

        if (validPositions.length < 2) {
          throw new Error("有效路径点不足");
        }

        // 2. 添加主路径线
        const pathEntity = props.viewer.entities.add({
          polyline: {
            positions: validPositions,
            width: 5,
            material: new Cesium.PolylineGlowMaterialProperty({
              color: Cesium.Color.CYAN.withAlpha(0.8),
              glowPower: 0.25,
            }),
            clampToGround: false,
          },
        });
        routeEntities.value.push(pathEntity);

        // 3. 添加起点
        const startPoint = props.viewer.entities.add({
          position: validPositions[0],
          point: {
            pixelSize: 12,
            color: Cesium.Color.BLUE,
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 2,
            heightReference: Cesium.HeightReference.NONE,
          },
          label: {
            text: "起点",
            font: "14px sans-serif",
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -10),
            heightReference: Cesium.HeightReference.NONE,
          },
        });
        routeEntities.value.push(startPoint);

        // 4. 添加终点
        const endPoint = props.viewer.entities.add({
          position: validPositions[validPositions.length - 1],
          point: {
            pixelSize: 12,
            color: Cesium.Color.RED,
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 2,
            heightReference: Cesium.HeightReference.NONE,
          },
          label: {
            text: "终点",
            font: "14px sans-serif",
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -10),
            heightReference: Cesium.HeightReference.NONE,
          },
        });
        routeEntities.value.push(endPoint);

        // 5. 可视化扫视区域（每隔一定距离添加一个指示器）
        const interval = Math.max(1, Math.floor(validPositions.length / 20));
        for (let i = 0; i < validPositions.length - 1; i += interval) {
          try {
            const currentPos = validPositions[i];
            const nextPos = validPositions[i + 1];

            if (!currentPos || !nextPos) continue;

            // 计算当前段的方向
            const direction = Cesium.Cartesian3.subtract(
              nextPos,
              currentPos,
              new Cesium.Cartesian3(),
            );

            // 仅在方向向量有效时添加可视化
            if (Cesium.Cartesian3.magnitude(direction) > 0) {
              const normalizedDir = Cesium.Cartesian3.normalize(
                direction,
                new Cesium.Cartesian3(),
              );

              // 添加方向指示器
              const directionEntity = props.viewer.entities.add({
                position: currentPos,
                polyline: {
                  positions: [
                    currentPos,
                    Cesium.Cartesian3.add(
                      currentPos,
                      Cesium.Cartesian3.multiplyByScalar(
                        normalizedDir,
                        10, // 指示器长度
                        new Cesium.Cartesian3(),
                      ),
                      new Cesium.Cartesian3(),
                    ),
                  ],
                  width: 2,
                  material: Cesium.Color.YELLOW.withAlpha(0.5),
                  clampToGround: false,
                },
              });
              routeEntities.value.push(directionEntity);
            }
          } catch (error) {
            console.warn("跳过无效扫视区域可视化点:", error);
            continue;
          }
        }

        loadingText.value = `路径规划完成，共 ${validPositions.length} 个航点`;
      } catch (error) {
        console.error("创建路径可视化失败:", error);
        throw new Error("路径可视化失败");
      }
    } else {
      throw new Error("生成的路径点无效");
    }
  } catch (error) {
    console.error("路径规划失败:", error);
    loadingText.value = error.message || "路径规划失败";
    routePositions.value = [];
  } finally {
    isProcessing.value = false;
  }
};

// 辅助函数：清除路径实体
const clearRouteEntities = () => {
  routeEntities.value.forEach((entity) => {
    if (props.viewer.entities.contains(entity)) {
      props.viewer.entities.remove(entity);
    }
  });
  routeEntities.value = [];
};

// 导出路径为JSON文件
const exportRoute = async (options = {}) => {
  const {
    fileName = 'tour.json', // 默认文件名
    reverseDirection = true, // 是否反转路径方向
    routeData = [{ positions: routePositions.value }], // 支持多路径，默认为单路径
  } = options;

  try {
    // 验证输入数据
    if (!routeData || !Array.isArray(routeData) || routeData.length === 0) {
      loadingText.value = '没有可导出的路径数据';
      return;
    }

    // 构造 Feature 数组
    const features = routeData
      .filter((route) => route.positions && route.positions.length > 0) // 过滤无效路径
      .map((route, index) => {
        // 转换路径点为 GeoJSON 坐标格式
        let pathCoordinates = route.positions.map((position) => {
          try {
            const cartographic = Cesium.Cartographic.fromCartesian(position);
            return [
              Cesium.Math.toDegrees(cartographic.longitude),
              Cesium.Math.toDegrees(cartographic.latitude),
              cartographic.height,
            ];
          } catch (err) {
            console.warn(`路径点转换失败: ${err.message}`);
            return null;
          }
        }).filter(coord => coord !== null); // 过滤无效坐标

        // 如果需要反转方向
        if (reverseDirection) {
          pathCoordinates = pathCoordinates.reverse();
        }

        // 生成唯一的 ID
        const featureId = route.id || `route-${Date.now()}-${index}`;

        return {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: pathCoordinates,
          },
          properties: {
            id: featureId,
            name: route.name || '未命名图元',
            remarks: route.remarks || '',
            graphicClassType: 'routeGraphic',
            graphicType: 'route',
            style: {
              show: true,
              width: route.width || 1,
              color: route.color || 'rgba(255,255,0,1)',
              showDrivenLine: true,
              drivenLineWidth: route.drivenLineWidth || 4,
              drivenLineColor: route.drivenLineColor || '#00FFFF',
            },
            userData: route.userData || {},
            speed: route.speed || 10,
            lockView: route.lockView || false,
            headingPitchRange: {
              heading: route.heading || 90,
              pitch: route.pitch || -45,
              range: route.range || 100,
            },
          },
        };
      });

    // 如果没有有效路径
    if (features.length === 0) {
      loadingText.value = '没有有效的路径数据可导出';
      return;
    }

    // 构造导出数据
    const exportData = {
      type: 'FeatureCollection',
      features,
      properties: {
        id: `collection-${Date.now()}`,
        name: '',
        remarks: '',
        type: 'graphic',
        show: true,
        hasEdit: true,
        selectedEnable: true,
      },
    };

    // 创建 Blob 对象
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });

    // 创建下载链接
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;

    // 触发下载
    document.body.appendChild(link);
    link.click();

    // 清理
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    loadingText.value = `路径已导出为 ${fileName}`;
  } catch (error) {
    console.error('导出路径失败:', error);
    loadingText.value = '导出路径失败';
  }
};


const toggleAnimation = () => {
  if (animationRunning.value) {
    stopAnimation();
  } else {
    startAnimation();
  }
};

// 动画控制函数
const startAnimation = () => {
  if (!routePositions.value.length) return;

  if (!droneEntity.value) {
    // 创建无人机实体
    droneEntity.value = props.viewer.entities.add({
      position: new Cesium.CallbackProperty((time) => {
        if (!time || !droneEntity.value?.position) return routePositions.value[0];
        
        const currentPos = droneEntity.value.position.getValue(time);
        if (!currentPos) return routePositions.value[0];

        const cartographic = Cesium.Cartographic.fromCartesian(currentPos);
        const terrain = props.viewer.scene.globe.getHeight(cartographic) || 0;
        const targetHeight = terrain + flightHeight.value;

        return Cesium.Cartesian3.fromRadians(
          cartographic.longitude,
          cartographic.latitude,
          targetHeight
        );
      }, false),
      model: {
        uri: "/model/bell.glb",
        minimumPixelSize: 50,
        maximumScale: 20,
        scale: 1,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
      },
      path: {
        resolution: 1,
        material: new Cesium.PolylineGlowMaterialProperty({
          glowPower: 0.9,
          color: Cesium.Color.YELLOW,
        }),
        width: 4,
        show: true,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
      },
      orientation: new Cesium.CallbackProperty((time) => {
        const currentPos = droneEntity.value.position.getValue(time);
        const nextTime = Cesium.JulianDate.addSeconds(time, 0.1, new Cesium.JulianDate());
        const nextPos = droneEntity.value.position.getValue(nextTime);
        
        if (currentPos && nextPos) {
          const direction = Cesium.Cartesian3.subtract(
            nextPos,
            currentPos,
            new Cesium.Cartesian3()
          );
          
          const heading = Math.atan2(direction.y, direction.x);
          const pitch = Math.atan2(
            direction.z,
            Math.sqrt(direction.x * direction.x + direction.y * direction.y)
          );
          
          currentHeading.value = heading;
          currentPitch.value = pitch;

          return Cesium.Transforms.headingPitchRollQuaternion(
            currentPos,
            new Cesium.HeadingPitchRoll(heading, pitch, 0)
          );
        }
        return undefined;
      }, false)
    });
  }

  const positionProperty = new Cesium.SampledPositionProperty();
  const startTime = Cesium.JulianDate.now();

  positionProperty.setInterpolationOptions({
    interpolationDegree: 3,
    interpolationAlgorithm: Cesium.HermitePolynomialApproximation
  });

  routePositions.value.forEach((pos, index) => {
    const time = Cesium.JulianDate.addSeconds(
      startTime,
      index * (1 / animationSpeed.value),
      new Cesium.JulianDate()
    );

    const cartographic = Cesium.Cartographic.fromCartesian(pos);
    const terrain = props.viewer.scene.globe.getHeight(cartographic) || 0;
    const targetHeight = terrain + flightHeight.value;

    const adjustedPosition = Cesium.Cartesian3.fromRadians(
      cartographic.longitude,
      cartographic.latitude,
      targetHeight
    );

    positionProperty.addSample(time, adjustedPosition);
  });

  droneEntity.value.position = positionProperty;

  props.viewer.clock.startTime = startTime;
  props.viewer.clock.currentTime = startTime;
  props.viewer.clock.stopTime = Cesium.JulianDate.addSeconds(
    startTime,
    routePositions.value.length * (1 / animationSpeed.value),
    new Cesium.JulianDate()
  );
  props.viewer.clock.multiplier = animationSpeed.value;
  props.viewer.clock.shouldAnimate = true;

  props.viewer.scene.preRender.addEventListener(updateCamera);
  props.viewer.clock.onTick.addEventListener(updateProgress);

  animationRunning.value = true;
};

// 更新相机位置和方向
const updateCamera = () => {
  if (!animationRunning.value || !droneEntity.value) return;

  const currentPosition = droneEntity.value.position.getValue(
    props.viewer.clock.currentTime
  );
  
  if (!currentPosition) return;

  switch (cameraMode.value) {
    case 'follow':
      const transform = Cesium.Transforms.eastNorthUpToFixedFrame(currentPosition);
      const rotationMatrix = Cesium.Matrix3.fromRotationZ(currentHeading.value);
      
      const cameraOffset = new Cesium.Cartesian3(
        cameraDistance.value,
        0,
        cameraHeight.value + (flightHeight.value * 0.5)
      );
      
      const rotatedOffset = Cesium.Matrix3.multiplyByVector(
        rotationMatrix,
        cameraOffset,
        new Cesium.Cartesian3()
      );
      
      const cameraPosition = Cesium.Matrix4.multiplyByPoint(
        transform,
        rotatedOffset,
        new Cesium.Cartesian3()
      );

      props.viewer.scene.camera.setView({
        destination: cameraPosition,
        orientation: {
          heading: currentHeading.value,
          pitch: Cesium.Math.toRadians(-15),
          roll: 0
        },
        target: currentPosition
      });
      break;

    case 'top':
      const topPosition = Cesium.Cartesian3.add(
        currentPosition,
        new Cesium.Cartesian3(0, 0, flightHeight.value * 1.5),
        new Cesium.Cartesian3()
      );
      
      props.viewer.scene.camera.setView({
        destination: topPosition,
        orientation: {
          heading: 0,
          pitch: Cesium.Math.toRadians(-75),
          roll: 0
        }
      });
      break;
  }
};

// 停止动画
const stopAnimation = () => {
  if (!animationRunning.value) return;

  if (props.viewer.clock) {
    props.viewer.clock.shouldAnimate = false;
    props.viewer.clock.onTick.removeEventListener(updateProgress);
    props.viewer.scene.preRender.removeEventListener(updateCamera);
  }

  if (props.viewer.trackedEntity === droneEntity.value) {
    props.viewer.trackedEntity = undefined;
  }

  animationRunning.value = false;
  animationProgress.value = 0;
  currentHeading.value = 0;
  currentPitch.value = 0;
};


// 更新进度
const updateProgress = () => {
  if (!animationRunning.value || !droneEntity.value?.position) return;

  const current = props.viewer.clock.currentTime;
  const start = props.viewer.clock.startTime;
  const stop = props.viewer.clock.stopTime;

  const progress =
    (Cesium.JulianDate.secondsDifference(current, start) /
      Cesium.JulianDate.secondsDifference(stop, start)) *
    100;

  animationProgress.value = Math.min(Math.max(progress, 0), 100);

  if (progress >= 100) {
    stopAnimation();
  }
};


// 辅助函数
const calculateRouteLength = (positions) => {
  let length = 0;
  for (let i = 1; i < positions.length; i++) {
    length += Cesium.Cartesian3.distance(positions[i - 1], positions[i]);
  }
  return length;
};

const formatDistance = (meters) => {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} 千米`;
  }
  return `${Math.round(meters)} 米`;
};

const clearData = () => {
  clearStation();
  clearExistingEntities();
  stopAnimation();

  geoJsonEntities.value.forEach((entity) => {
    if (props.viewer.entities.contains(entity)) {
      props.viewer.entities.remove(entity);
    }
  });
  routeEntities.value.forEach((entity) => {
    if (props.viewer.entities.contains(entity)) {
      props.viewer.entities.remove(entity);
    }
  });
  if (droneEntity.value && props.viewer.entities.contains(droneEntity.value)) {
    props.viewer.entities.remove(droneEntity.value);
  }

  geoJsonFeatures.value = [];
  geoJsonEntities.value = [];
  routePositions.value = [];
  routeEntities.value = [];
  droneEntity.value = null;
  routeLength.value = 0;
  animationProgress.value = 0;
  loadingText.value = "数据已清除";
};

// 监听器
watch(animationSpeed, (newSpeed) => {
  if (animationRunning.value && props.viewer.clock) {
    props.viewer.clock.multiplier = newSpeed;
  }
});

// 监听器
watch(flightHeight, (newHeight) => {
  if (animationRunning.value && droneEntity.value) {
    const currentTime = props.viewer.clock.currentTime;
    const currentPos = droneEntity.value.position.getValue(currentTime);
    if (currentPos) {
      const cartographic = Cesium.Cartographic.fromCartesian(currentPos);
      const terrain = props.viewer.scene.globe.getHeight(cartographic) || 0;
      const targetHeight = terrain + newHeight;

      const adjustedPosition = Cesium.Cartesian3.fromRadians(
        cartographic.longitude,
        cartographic.latitude,
        targetHeight
      );
      
      droneEntity.value.position = new Cesium.ConstantPositionProperty(adjustedPosition);
    }
  }
});

// 添加相机参数监听
watch([cameraDistance, cameraHeight], () => {
  if (animationRunning.value) {
    updateCamera();
  }
});

// 清理
onBeforeUnmount(() => {
  document.removeEventListener("mousemove", handleDrag);
  document.removeEventListener("mouseup", stopDrag);
  stopAnimation();
  clearData();
  clearStation();
});
</script>

<style scoped>
.drone-patrol {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 350px;
  max-width: 95vw;
  background: linear-gradient(
    135deg,
    rgba(30, 31, 48, 0.94),
    rgba(25, 26, 38, 0.92)
  );
  border-radius: 12px;
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.3),
    0 0 0 1px rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  color: white;
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
  z-index: 1000;
  transition: all 0.3s ease;
}

/* 修改 panel-header，添加 cursor: move */
.panel-header {
  display: flex;
  align-items: center;
  padding: 15px;
  background: rgba(0, 0, 0, 0.2);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px 12px 0 0;
  user-select: none;
  cursor: move;
}


.drag-indicator {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  margin-right: 8px;
  letter-spacing: -2px;
  cursor: move;
}

/* 修改 panel-title，调整布局以适应折叠按钮 */
.panel-title {
  flex: 1;
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.collapse-btn {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  font-size: 14px;
  cursor: pointer;
  padding: 4px;
  margin-left: 8px;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  width: 24px;
  height: 24px;
  z-index: 2; /* 确保按钮在最上层 */
}

.collapse-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
}

.title-icon {
  margin-right: 8px;
  font-style: normal;
}

.panel-close {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  font-size: 20px;
  cursor: pointer;
  padding: 0;
  transition: all 0.2s;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
}

.panel-close:hover {
  color: #ff4d4f;
  background: rgba(255, 77, 79, 0.1);
}

.panel-content {
  padding: 15px;
  overflow-y: auto;
  max-height: calc(80vh - 60px);
  opacity: 1;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  transform-origin: top;
  transform: scaleY(1);
}

.panel-content.collapsed {
  padding: 0 15px;
  max-height: 0;
  opacity: 0;
  transform: scaleY(0);
  overflow: hidden;
}

.section-panel {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 12px;
  transition: all 0.3s ease;
}

.section-panel:hover {
  background: rgba(0, 0, 0, 0.25);
}

.section-title {
  display: flex;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  color: #7cffcb;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(124, 255, 203, 0.2);
}

.section-icon {
  margin-right: 8px;
  font-style: normal;
}

.upload-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.upload-btn {
  width: 100%;
  padding: 12px;
  background: rgba(124, 255, 203, 0.2);
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 6px;
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.3s;
}

.upload-btn:hover {
  background: rgba(124, 255, 203, 0.3);
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(124, 255, 203, 0.2);
}

.upload-btn.has-file {
  background: rgba(24, 144, 255, 0.2);
  border-color: rgba(24, 144, 255, 0.3);
}

.upload-btn.has-file:hover {
  background: rgba(24, 144, 255, 0.3);
  box-shadow: 0 2px 8px rgba(24, 144, 255, 0.2);
}

.parameter-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.parameter-item {
  display: flex;
  align-items: center;
}

.parameter-item label {
  flex: 0 0 80px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.8);
}

.slider-container {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
}

.slider-container input[type="range"] {
  flex: 1;
  height: 4px;
  -webkit-appearance: none;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 2px;
  transition: all 0.3s;
}

.slider-container input[type="range"]:hover {
  background: rgba(255, 255, 255, 0.3);
}

.slider-container input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #7cffcb;
  cursor: pointer;
  border: 2px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 0 5px rgba(0, 0, 0, 0.3);
  transition: all 0.3s;
}

.slider-container input[type="range"]::-webkit-slider-thumb:hover {
  transform: scale(1.2);
}

.value-label {
  min-width: 50px;
  text-align: right;
  font-size: 13px;
  color: #7cffcb;
}

.control-buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.control-btn {
  width: 100%;
  padding: 10px;
  border: none;
  border-radius: 6px;
  color: white;
  cursor: pointer;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.3s;
  background: rgba(124, 255, 203, 0.2);
}

.control-btn:hover:not(:disabled) {
  background: rgba(124, 255, 203, 0.3);
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(124, 255, 203, 0.2);
}

.control-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.control-btn.animate-btn {
  background: rgba(24, 144, 255, 0.2);
}

.control-btn.animate-btn:hover:not(:disabled) {
  background: rgba(24, 144, 255, 0.3);
  box-shadow: 0 2px 8px rgba(24, 144, 255, 0.2);
}

.control-btn.animate-btn.active {
  background: rgba(82, 196, 26, 0.3);
}

.control-btn.clear-btn {
  background: rgba(255, 77, 79, 0.2);
}

.control-btn.clear-btn:hover:not(:disabled) {
  background: rgba(255, 77, 79, 0.3);
  box-shadow: 0 2px 8px rgba(255, 77, 79, 0.2);
}

.status-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.info-row {
  display: flex;
  align-items: center;
  font-size: 13px;
}

.info-label {
  flex: 0 0 80px;
  color: rgba(255, 255, 255, 0.7);
}

.info-value {
  color: #7cffcb;
}

.progress-container {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-bar {
  flex: 1;
  height: 4px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #7cffcb, #52c41a);
  transition: width 0.3s ease;
}

.progress-value {
  min-width: 40px;
  text-align: right;
  color: #7cffcb;
}

.file-info {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(124, 255, 203, 0.1);
  border-radius: 4px;
  font-size: 13px;
  color: #7cffcb;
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

/* 滚动条样式 */
.panel-content::-webkit-scrollbar {
  width: 6px;
}

.panel-content::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.1);
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb {
  background: rgba(124, 255, 203, 0.3);
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb:hover {
  background: rgba(124, 255, 203, 0.5);
}
/* 修改区域类型选择的样式，保持与其他section-panel一致 */
.area-type-selection {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 12px;
  transition: all 0.3s ease;
}

.area-type-selection:hover {
  background: rgba(0, 0, 0, 0.25);
}

.area-type-selection label {
  display: flex;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  color: #7cffcb;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(124, 255, 203, 0.2);
}

.select-container {
  position: relative;
  margin-bottom: 12px;
}

.select-container select {
  width: 100%;
  padding: 10px 12px;
  background: rgba(124, 255, 203, 0.1);
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 6px;
  color: rgb(255, 255, 255);
  font-size: 13px;
  appearance: none;
  cursor: pointer;
  transition: all 0.3s;
}

.select-container select:hover:not(:disabled) {
  background: rgba(124, 255, 203, 0.2);
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(124, 255, 203, 0.2);
}

.select-container select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.select-container .select-icon {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: rgba(124, 255, 203, 0.8);
  pointer-events: none;
  font-size: 12px;
  transition: transform 0.3s;
}

.select-container:hover .select-icon {
  transform: translateY(-50%) scale(1.1);
}

.select-container select option {
  background-color: rgba(30, 31, 48, 0.95); /* 与面板背景色一致 */
  color: white;
  padding: 8px 12px;
  font-size: 13px;
}

.type-description {
  padding: 8px 12px;
  background: rgba(124, 255, 203, 0.1);
  border-radius: 4px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.8);
  line-height: 1.4;
  transition: all 0.3s ease;
}

.type-description:hover {
  background: rgba(124, 255, 203, 0.15);
}

/* 预设区域下拉框样式，参考 area-type-selection 风格 */

.preset-select-container {
  background: rgba(0, 0, 0, 0.18);
  border-radius: 8px;
  padding: 12px 12px 6px 12px;
  margin-bottom: 12px;
  transition: background 0.3s;
  box-sizing: border-box;
}

.preset-select-container:hover {
  background: rgba(0, 0, 0, 0.23);
}

.preset-select-label {
  display: flex;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  color: #7cffcb;
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(124, 255, 203, 0.16);
  gap: 6px;
}

.preset-select-dropdown {
  position: relative;
  margin-bottom: 4px;
}

.preset-select-dropdown select {
  width: 100%;
  padding: 9px 12px;
  background: rgba(124, 255, 203, 0.09);
  border: 1px solid rgba(124, 255, 203, 0.28);
  border-radius: 6px;
  color: #fff;
  font-size: 13px;
  appearance: none;
  cursor: pointer;
  transition: all 0.3s;
}

.preset-select-dropdown select:hover:not(:disabled) {
  background: rgba(124, 255, 203, 0.2);
  box-shadow: 0 2px 8px rgba(124, 255, 203, 0.16);
  transform: translateY(-1px);
}

.preset-select-dropdown select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.preset-select-dropdown .preset-select-icon {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: rgba(124, 255, 203, 0.7);
  pointer-events: none;
  font-size: 14px;
  transition: transform 0.3s;
}

.preset-select-dropdown:hover .preset-select-icon {
  transform: translateY(-50%) scale(1.08);
}

.preset-select-dropdown select option {
  background-color: rgba(30, 31, 48, 0.97);
  color: #fff;
  padding: 8px 12px;
  font-size: 13px;
}

</style>

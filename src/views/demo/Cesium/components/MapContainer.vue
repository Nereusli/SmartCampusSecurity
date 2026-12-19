<template>
  <div ref="mapContainer" class="map-container">
    <!-- 地形图层选择器 -->
    <TerrainLayerSelector :viewer="viewer" />
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import * as Cesium from 'cesium';
import TerrainLayerSelector from './base/mapControl/TerrainLayerSelector.vue';

const mapContainer = ref(null);
let viewer = null;

const initViewer = () => {
  // 创建Viewer实例
  viewer = new Cesium.Viewer(mapContainer.value, {
    // 保持现有属性
    baseLayerPicker: false,
    imageryProvider: new Cesium.ArcGisMapServerImageryProvider({
      url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'
    }),
    skyBox: false,
    skyAtmosphere: false,
    shouldAnimate: true,
    timeline: false,
    animation: false,
    shadows: false
  });

  // 禁用不必要的交通图层初始加载
  viewer.scene.globe.enableLighting = false;

  // 确保不自动请求交通图层
  viewer.imageryLayers.removeAll();
  const baseLayer = viewer.imageryLayers.addImageryProvider(new Cesium.ArcGisMapServerImageryProvider({
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'
  }));
};

onMounted(() => {
  initViewer();
});

onBeforeUnmount(() => {
  if (viewer) {
    viewer.destroy();
    viewer = null;
  }
});
</script>

<style scoped>
.map-container {
  width: 100%;
  height: 100vh;
  position: relative;
}
</style>
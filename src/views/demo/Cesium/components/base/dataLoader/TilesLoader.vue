<template>
  <div class="loader-container">
    <!-- 数据选择器 -->
    <div class="data-selector">
      <div class="custom-select">
        <select v-model="selectedData" @change="handleDataSelection">
          <option value="">-- 请选择3D Tiles数据集 --</option>
          <option v-for="option in dataOptions" :key="option.id" :value="option.id">
            {{ option.name }}
          </option>
        </select>
        <div class="select-arrow"></div>
      </div>
    </div>

    <!-- 本地文件上传 -->
    <div class="local-file-upload">
      <div class="upload-title">或上传本地3D Tiles文件</div>
      <div class="file-input-container">
        <input type="file" id="tilesFileInput" accept=".json" @change="handleFileUpload" class="file-input" />
        <label for="tilesFileInput" class="file-input-label">
          选择tileset.json文件
        </label>
        <div class="file-name" v-if="selectedFile">{{ selectedFile.name }}</div>
      </div>

      <!-- 本地模型参数设置 -->
      <div class="model-params" v-if="showLocalParams">
        <div class="param-group">
          <label>位置调整:</label>
          <div class="sub-label">可选择是否根据相机位置调整模型</div>
          <div class="toggle-container">
            <label class="toggle-switch">
              <input type="checkbox" v-model="localTilesParams.adjustPosition">
              <span class="toggle-slider"></span>
            </label>
            <span class="toggle-label">{{ localTilesParams.adjustPosition ? '已启用' : '已禁用' }}</span>
          </div>
        </div>
        <button class="load-btn" @click="loadLocalTiles">加载模型</button>
      </div>
    </div>

    <!-- 加载状态 -->
    <div class="loading-status" v-if="isLoading">
      <LoadingSpinner size="30" text="3D Tiles 加载中" spinnerStyle="rhombus" />
    </div>

    <!-- 错误信息 -->
    <div class="error-message" v-if="errorMessage">
      <div class="error-text">{{ errorMessage }}</div>
      <button class="error-close" @click="errorMessage = ''">×</button>
    </div>
  </div>
</template>

<script setup>
import { ref, defineProps, defineEmits } from 'vue';
import * as Cesium from 'cesium';
import LoadingSpinner from '@/views/demo/Cesium/components/common/LoadingSpinner.vue';

const props = defineProps({
  viewer: Object,
});

const emit = defineEmits(['data-loaded', 'data-error']);

// 当前选中的数据
const selectedData = ref('');
const isLoading = ref(false);
const errorMessage = ref('');
const selectedFile = ref(null);
const showLocalParams = ref(false);

// 本地3D Tiles参数
const localTilesParams = ref({
  adjustPosition: true
});

// 示例数据选项
const dataOptions = [
  // 添加更多3D Tiles数据集
  { id: 'cug_module3d', name: 'CUG模型3DTiles', ionAssetId: 3324732, position: { lng: 114.3952, lat: 30.5151, height: 0 }, needsRepositioning: false },
  { id: 'nyc_buildings', name: '纽约市3D建筑', ionAssetId: 75343, position: { lng: -74.0060, lat: 40.7128, height: 0 }, needsRepositioning: false },
  { id: 'cesium_moon', name: 'Cesium月球地形', ionAssetId: 2684829, position: { lng: 0, lat: 0, height: 0 }, needsRepositioning: false },
  { id: 'sydney_3d', name: '悉尼3D城市', ionAssetId: 2644092, position: { lng: 151.2093, lat: -33.8688, height: 0 }, needsRepositioning: false },
  { id: 'japan_buildings', name: '日本3D建筑', ionAssetId: 2602291, position: { lng: 139.6917, lat: 35.6895, height: 0 }, needsRepositioning: false },
  { id: 'cesium_osm_cwb', name: 'Cesium OSM建筑(CWB)', ionAssetId: 2521176, position: { lng: 0, lat: 0, height: 0 }, needsRepositioning: false },
  { id: 'google_photorealistic', name: 'Google逼真3D模型', ionAssetId: 2275207, position: { lng: 0, lat: 0, height: 0 }, needsRepositioning: false },
  { id: 'sf_aerometrex', name: '旧金山高分辨率模型', ionAssetId: 1415196, position: { lng: -122.4194, lat: 37.7749, height: 0 }, needsRepositioning: false },
  { id: 'boston_nearmap', name: '波士顿摄影测量', ionAssetId: 354759, position: { lng: -71.0589, lat: 42.3601, height: 0 }, needsRepositioning: false },
  { id: 'denver_aerometrex', name: '丹佛高分辨率模型', ionAssetId: 354307, position: { lng: -104.9903, lat: 39.7392, height: 0 }, needsRepositioning: false },
  { id: 'cesium_osm', name: 'Cesium OSM建筑', ionAssetId: 96188, position: { lng: 0, lat: 0, height: 0 }, needsRepositioning: false },
  { id: 'melbourne_photo', name: '墨尔本摄影测量', ionAssetId: 69380, position: { lng: 144.9631, lat: -37.8136, height: 0 }, needsRepositioning: false },
  { id: 'washington_state', name: '华盛顿州3D表面模型', ionAssetId: 57590, position: { lng: -122.3321, lat: 47.6062, height: 0 }, needsRepositioning: false },
  { id: 'washington_dc', name: '华盛顿特区3D表面模型', ionAssetId: 57588, position: { lng: -77.0369, lat: 38.9072, height: 0 }, needsRepositioning: false },
  { id: 'melbourne_point', name: '墨尔本点云', ionAssetId: 43978, position: { lng: 144.9631, lat: -37.8136, height: 0 }, needsRepositioning: false },
  { id: 'montreal_point', name: '蒙特利尔点云', ionAssetId: 28945, position: { lng: -73.5673, lat: 45.5017, height: 0 }, needsRepositioning: false }
];

// 处理数据选择
const handleDataSelection = async () => {
  if (!selectedData.value || !props.viewer) return;

  const selectedOption = dataOptions.find(item => item.id === selectedData.value);

  if (!selectedOption) return;

  isLoading.value = true;
  errorMessage.value = '';

  try {
    const entity = await load3DTiles(selectedOption);

    if (entity) {
      emit('data-loaded', {
        id: `3dtiles_${selectedOption.id}_${Date.now()}`,
        name: selectedOption.name,
        type: '3dtiles',
        visible: true,
        entity: entity
      });

      console.log(`已成功加载: ${selectedOption.name}`);
    }
  } catch (error) {
    console.error(`加载3D Tiles数据失败: ${error instanceof Error ? error.message : '未知错误'}`);
    errorMessage.value = `无法加载${selectedOption.name}: ${error instanceof Error ? error.message : '请检查控制台获取更多信息'}`;
    emit('data-error', { message: errorMessage.value });
  } finally {
    isLoading.value = false;
    selectedData.value = ''; // 重置选择
  }
};

// 处理文件上传
const handleFileUpload = async (event) => {
  if (!event.target.files || event.target.files.length === 0) {
    return;
  }

  const file = event.target.files[0];
  if (!file.name.endsWith('.json')) {
    errorMessage.value = "请选择有效的tileset.json文件";
    return;
  }

  selectedFile.value = file;
  showLocalParams.value = true;
  errorMessage.value = '';
};

// 加载本地3D Tiles
const loadLocalTiles = async () => {
  if (!selectedFile.value || !props.viewer) return;

  isLoading.value = true;
  errorMessage.value = '';

  try {
    // 创建文件的URL
    const fileURL = URL.createObjectURL(selectedFile.value);

    // 构造选项对象
    const option = {
      name: selectedFile.value.name.replace('.json', ''),
      url: fileURL,
      isLocalFile: true,
      needsRepositioning: localTilesParams.value.adjustPosition
    };

    if (localTilesParams.value.adjustPosition) {
      // 根据当前相机位置确定模型位置
      const camera = props.viewer.camera;
      const ellipsoid = props.viewer.scene.globe.ellipsoid;
      const cameraPosition = camera.position;
      const cartographic = ellipsoid.cartesianToCartographic(cameraPosition);

      option.position = {
        lng: Cesium.Math.toDegrees(cartographic.longitude),
        lat: Cesium.Math.toDegrees(cartographic.latitude),
        height: 0
      };
    }

    const entity = await load3DTiles(option);

    if (entity) {
      emit('data-loaded', {
        id: `3dtiles_local_${Date.now()}`,
        name: `本地: ${selectedFile.value.name}`,
        type: '3dtiles',
        visible: true,
        entity: entity
      });

      console.log(`已成功加载本地文件: ${selectedFile.value.name}`);
    }
  } catch (error) {
    console.error(`加载本地3D Tiles数据失败: ${error instanceof Error ? error.message : '未知错误'}`);
    errorMessage.value = `无法加载本地文件: ${error instanceof Error ? error.message : '请检查控制台获取更多信息'}`;
    emit('data-error', { message: errorMessage.value });
  } finally {
    isLoading.value = false;
    // 重置状态
    showLocalParams.value = false;
    setTimeout(() => {
      selectedFile.value = null;
    }, 3000);
  }
};

// 加载3D Tiles
const load3DTiles = async (option) => {
  try {
    let tileset;

    console.log(`开始加载3D Tiles，参数:`, option);

    // 从Cesium Ion或URL加载tileset
    if (option.ionAssetId) {
      tileset = await Cesium.Cesium3DTileset.fromIonAssetId(option.ionAssetId, {
        maximumScreenSpaceError: 0.7, // 增大此值可提高性能
        maximumMemoryUsage: 2048,     // 减少内存使用
        immediatelyLoadDesiredLevelOfDetail: false, // 逐步加载以提高性能
        skipLevelOfDetail: true      // 允许跳过细节层次以提高性能
      });
    } else if (option.url) {
      try {
        // 简化URL处理，不再需要特殊的CORS处理
        let resourceUrl = option.isLocalFile ? option.url : option.url;

        tileset = await Cesium.Cesium3DTileset.fromUrl(resourceUrl, {
          maximumScreenSpaceError: 16,
          maximumMemoryUsage: 512,
          immediatelyLoadDesiredLevelOfDetail: false,
          skipLevelOfDetail: true
        });

        // 如果是本地文件，之后需要释放URL
        if (option.isLocalFile && tileset) {
          tileset.readyPromise.then(() => {
            URL.revokeObjectURL(option.url);
          }).catch(() => {
            URL.revokeObjectURL(option.url);
          });
        }
      } catch (urlError) {
        console.error(`通过URL加载3D Tiles失败:`, urlError);
        throw new Error(`加载3D Tiles失败: ${urlError.message}`);
      }
    } else {
      throw new Error('3D Tiles没有指定URL或Ion资产ID');
    }

    // 添加到场景
    const tilesetEntity = props.viewer.scene.primitives.add(tileset);

    // 对于某些资产，可能需要重新定位
    if (option.position && option.needsRepositioning) {
      const center = Cesium.Cartesian3.fromDegrees(
        option.position.lng,
        option.position.lat,
        option.position.height
      );

      const cartographicCenter = Cesium.Cartographic.fromCartesian(center);
      const surface = Cesium.Cartesian3.fromRadians(
        cartographicCenter.longitude,
        cartographicCenter.latitude,
        0.0
      );
      const offset = Cesium.Cartesian3.subtract(center, surface, new Cesium.Cartesian3());
      tileset.modelMatrix = Cesium.Matrix4.fromTranslation(offset);
    }

    // 飞行到tileset
    props.viewer.flyTo(tileset, {
      duration: 1.5,
      offset: new Cesium.HeadingPitchRange(0, -Math.PI / 6, 0)
    });

    return tilesetEntity;
  } catch (error) {
    console.error('3D Tiles 加载失败:', error);
    throw error;
  }
};

// 加载3D Tiles数据
const loadTiles = async (option) => {
  try {
    // 创建3D Tiles
    const tileset = await Cesium.Cesium3DTileset.fromIonAssetId(option.ionAssetId);

    // 设置tileset的最大屏幕空间误差，以提高性能
    tileset.maximumScreenSpaceError = 8;

    // 添加到场景前，应用位置矩阵调整
    correctTilesetPosition(tileset, option);

    // 添加到场景
    props.viewer.scene.primitives.add(tileset);

    // 飞行到tileset位置，但使用offset保持适当距离
    flyToTileset(tileset);

    // 返回成功结果
    return {
      tileset: tileset,
      success: true
    };
  } catch (error) {
    console.error('加载3D Tiles失败:', error);
    throw error;
  }
};

// 替换correctTilesetPosition函数为更完整的解决方案
const correctTilesetPosition = (tileset, option) => {
  if (!tileset) return;

  // 等待tileset加载完成
  tileset.readyPromise.then(() => {
    // 解决方法1: 强制将模型贴合地形
    if (option.clampToGround === true) {
      // 获取模型边界球的中心点
      const cartographic = Cesium.Cartographic.fromCartesian(tileset.boundingSphere.center);
      const longitude = cartographic.longitude;
      const latitude = cartographic.latitude;

      // 获取地形高度
      const promise = Cesium.sampleTerrainMostDetailed(props.viewer.terrainProvider, [
        new Cesium.Cartographic(longitude, latitude)
      ]);

      Cesium.when(promise, (updatedPositions) => {
        // 地形高度
        const terrainHeight = updatedPositions[0].height;
        // 模型当前高度
        const modelHeight = cartographic.height;
        // 计算高度差
        const heightDifference = modelHeight - terrainHeight;

        // 创建平移矩阵，将模型下移到地面
        const translation = new Cesium.Cartesian3(0, 0, -heightDifference);
        const translationMatrix = Cesium.Matrix4.fromTranslation(translation);

        // 应用变换矩阵
        const modelMatrix = tileset.modelMatrix.clone();
        tileset.modelMatrix = Cesium.Matrix4.multiply(
          modelMatrix,
          translationMatrix,
          new Cesium.Matrix4()
        );
      });
    }
    // 解决方法2: 添加一个极小的高度偏移，防止Z-fighting
    else if (option.preventZFighting === true) {
      // 添加一个极小的Z轴偏移，避免z-fighting
      const epsilon = 0.01; // 极小的偏移量
      const cartographic = Cesium.Cartographic.fromCartesian(tileset.boundingSphere.center);
      const surface = Cesium.Cartesian3.fromRadians(
        cartographic.longitude,
        cartographic.latitude,
        cartographic.height
      );
      const offset = Cesium.Cartesian3.fromRadians(
        cartographic.longitude,
        cartographic.latitude,
        cartographic.height + epsilon
      );
      const translation = Cesium.Cartesian3.subtract(
        offset,
        surface,
        new Cesium.Cartesian3()
      );
      const translationMatrix = Cesium.Matrix4.fromTranslation(translation);

      // 应用变换矩阵
      const modelMatrix = tileset.modelMatrix.clone();
      tileset.modelMatrix = Cesium.Matrix4.multiply(
        modelMatrix,
        translationMatrix,
        new Cesium.Matrix4()
      );
    }

  });
};

// 更新flyToTileset函数，添加相机约束
const flyToTileset = (tileset) => {
  if (!tileset) return;

  // 等待tileset加载完成
  tileset.readyPromise.then(() => {
    // 确保tileset准备好了并且有有效的边界球
    if (tileset.ready && tileset.boundingSphere) {
      // 计算tileset的边界球
      const boundingSphere = tileset.boundingSphere;

      // 设置相机视角，使用flyToBoundingSphere而不是flyTo
      props.viewer.camera.flyToBoundingSphere(boundingSphere, {
        duration: 2.0,
        offset: new Cesium.HeadingPitchRange(
          0.0,                         // 朝向角度（正北）
          -Math.PI / 4.0,              // 俯仰角度（45度俯视）
          boundingSphere.radius * 2.0  // 距离为边界球半径的2倍
        ),
        complete: () => {
          // 完成后添加相机移动事件监听，确保模型不会随视角变化而偏移
          setupCameraChangedEvent(tileset);

          // 设置相机约束，防止穿透地面
          props.viewer.scene.screenSpaceCameraController.minimumZoomDistance =
            boundingSphere.radius / 10; // 最小缩放距离
        }
      });
    }
  });
};

// 添加相机视角变化监听，动态调整模型位置
const setupCameraChangedEvent = (tileset) => {
  if (!tileset || !tileset.ready) return;

  // 存储最初的模型矩阵
  const originalModelMatrix = tileset.modelMatrix.clone();

  // 添加相机移动结束事件
  const cameraChangedRemovalCallback = props.viewer.camera.moveEnd.addEventListener(() => {
    // 如果模型已设置为clampToGround，则每次相机移动后重新计算高度
    const option = tileset._loadOptions || {};
    if (option.clampToGround) {
      // 获取模型当前边界球中心
      const cartographic = Cesium.Cartographic.fromCartesian(tileset.boundingSphere.center);
      const longitude = cartographic.longitude;
      const latitude = cartographic.latitude;

      // 重新采样地形高度
      const promise = Cesium.sampleTerrainMostDetailed(props.viewer.terrainProvider, [
        new Cesium.Cartographic(longitude, latitude)
      ]);

      Cesium.when(promise, (updatedPositions) => {
        // 根据最新的地形高度调整模型位置
        const terrainHeight = updatedPositions[0].height;
        const modelHeight = cartographic.height;
        const heightDifference = modelHeight - terrainHeight;

        // 恢复到原始矩阵，然后应用新的变换
        tileset.modelMatrix = originalModelMatrix.clone();

        // 创建平移矩阵
        const translation = new Cesium.Cartesian3(0, 0, -heightDifference);
        const translationMatrix = Cesium.Matrix4.fromTranslation(translation);

        // 应用新的变换矩阵
        tileset.modelMatrix = Cesium.Matrix4.multiply(
          tileset.modelMatrix,
          translationMatrix,
          new Cesium.Matrix4()
        );
      });
    }
  });

  // 将移除回调函数存储到tileset上，以便后续清理
  tileset._cameraChangedRemovalCallback = cameraChangedRemovalCallback;
};

// 更新dataOptions数组中已有的项，添加位置控制选项，而不是重新声明
dataOptions.forEach(option => {
  // 默认不需要重新定位
  option.needsRepositioning = option.needsRepositioning || false;
});

// 更新需要调整的模型配置
const modelsNeedingAdjustment = [
  // 为每个模型添加不同的修正策略
  {
    id: 'nyc_buildings',
    clampToGround: true, // 使用贴地策略
  },
  {
    id: 'sf_aerometrex',
    preventZFighting: true, // 防止Z-fighting
  },
  {
    id: 'boston_nearmap',
    disableDepthTest: true, // 禁用深度测试
  },
  {
    id: 'melbourne_photo',
    // 高精度位置控制
    targetPosition: {
      lng: 144.9631,
      lat: -37.8136,
      height: 0
    },
    scale: 0.8, // 缩放为原来的80%
    rotation: {
      heading: 45, // 旋转45度
      pitch: 0,
      roll: 0
    }
  }
];

// 将调整配置应用到现有数据选项
modelsNeedingAdjustment.forEach(adjustment => {
  const existingModel = dataOptions.find(option => option.id === adjustment.id);
  if (existingModel) {
    // 将位置调整配置合并到现有模型配置中
    Object.assign(existingModel, adjustment);
    // 标记需要重新定位
    existingModel.needsRepositioning = true;
  }
});
</script>

<style scoped>
.loader-container {
  padding: 4px 0;
}

.data-selector {
  margin-bottom: 16px;
}

.custom-select {
  position: relative;
  width: 100%;
}

select {
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  width: 100%;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background-color: rgba(255, 255, 255, 0.1);
  color: white;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.3s;
}

select option {
  background-color: #2a2a3a;
  color: #333333;
  padding: 12px;
}

select option:not(:checked) {
  background-color: white;
  color: #333333;
}

select option:hover,
select option:checked {
  background-color: #4a90e2;
  color: white;
}

.select-arrow {
  position: absolute;
  top: 50%;
  right: 12px;
  transform: translateY(-50%);
  width: 0;
  height: 0;
  border-left: 5px solid transparent;
  border-right: 5px solid transparent;
  border-top: 5px solid #ffffff;
  pointer-events: none;
}

.loading-status {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  font-size: 12px;
  color: #7cffcb;
}

.loading-text {
  font-size: 12px;
  font-weight: 500;
}

.error-message {
  margin-top: 10px;
  padding: 8px 10px;
  background-color: rgba(255, 80, 80, 0.2);
  border-left: 3px solid #ff5050;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* 本地文件上传样式 */
.local-file-upload {
  margin-bottom: 16px;
  background: linear-gradient(135deg, rgba(38, 38, 52, 0.85), rgba(30, 30, 42, 0.9));
  border-radius: 10px;
  padding: 12px;
  border: 1px solid rgba(124, 255, 203, 0.12);
}

.upload-title {
  font-size: 13px;
  color: white;
  margin-bottom: 8px;
  opacity: 0.8;
  text-align: center;
}

.file-input-container {
  position: relative;
  display: flex;
  flex-direction: column;
  margin-bottom: 10px;
}

.file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}

.file-input-label {
  display: inline-block;
  padding: 10px 12px;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px dashed rgba(255, 255, 255, 0.3);
  border-radius: 6px;
  color: white;
  cursor: pointer;
  transition: all 0.3s;
  text-align: center;
  font-size: 13px;
}

.file-input-label:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.file-name {
  margin-top: 8px;
  font-size: 12px;
  color: #7cffcb;
  word-break: break-all;
  text-align: center;
}

/* 参数设置样式 */
.model-params {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  padding: 10px;
  margin-top: 10px;
}

.param-group {
  display: flex;
  flex-direction: column;
  margin-bottom: 10px;
  color: rgba(255, 255, 255, 0.9);
  font-size: 12px;
}

.sub-label {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
  margin-bottom: 5px;
}

.toggle-container {
  display: flex;
  align-items: center;
  gap: 10px;
}

.toggle-switch {
  position: relative;
  display: inline-block;
  width: 46px;
  height: 24px;
  flex-shrink: 0;
}

.toggle-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.toggle-slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(255, 255, 255, 0.15);
  transition: .4s;
  border-radius: 34px;
}

.toggle-slider:before {
  position: absolute;
  content: "";
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: .3s;
  border-radius: 50%;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
}

input:checked+.toggle-slider {
  background-color: rgba(124, 255, 203, 0.7);
}

input:checked+.toggle-slider:before {
  transform: translateX(22px);
}

.toggle-label {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.8);
}

.load-btn {
  background-color: rgba(124, 255, 203, 0.25);
  color: #7cffcb;
  border: none;
  border-radius: 4px;
  padding: 8px;
  cursor: pointer;
  font-size: 13px;
  width: 100%;
  margin-top: 5px;
  transition: all 0.2s;
}

.load-btn:hover {
  background-color: rgba(124, 255, 203, 0.35);
}
</style>

<template>
  <div class="loader-container">
    <!-- 数据选择器 -->
    <div class="data-selector">
      <div class="custom-select">
        <select v-model="selectedData" @change="handleDataSelection">
          <option value="">-- 请选择GLTF模型 --</option>
          <option 
            v-for="option in dataOptions" 
            :key="option.id" 
            :value="option.id">
            {{ option.name }}
          </option>
        </select>
        <div class="select-arrow"></div>
      </div>
    </div>
    
    <!-- 本地文件上传 -->
    <div class="local-file-upload">
      <div class="upload-title">或上传本地GLTF/GLB模型</div>
      <div class="file-input-container">
        <input 
          type="file" 
          id="gltfFileInput" 
          accept=".gltf,.glb"
          @change="handleFileUpload" 
          class="file-input"
        />
        <label for="gltfFileInput" class="file-input-label">
          选择GLTF/GLB文件
        </label>
        <div class="file-name" v-if="selectedFile">{{ selectedFile.name }}</div>
      </div>
      
      <!-- 本地模型参数设置 -->
      <div class="model-params" v-if="showLocalParams">
        <div class="param-group">
          <label>缩放比例:</label>
          <input type="range" v-model.number="localModelParams.scale" min="1" max="500" step="1" />
          <span class="param-value">{{ localModelParams.scale }}</span>
        </div>
        <div class="param-group">
          <label>高度设置:</label>
          <input type="number" v-model.number="localModelParams.height" step="10" />
          <span>米</span>
        </div>
        <button class="load-btn" @click="loadLocalModel">加载模型</button>
      </div>
    </div>
    
    <!-- 加载状态 -->
    <div class="loading-status" v-if="isLoading">
      <LoadingSpinner size="30" text="模型加载中" spinnerStyle="rhombus" />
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

// 本地模型参数
const localModelParams = ref({
  scale: 20,
  height: 0
});

// 示例数据选项
const dataOptions = [
  // 使用代理URL代替直接访问GitHub
  { id: 'airplane', name: '飞机模型', url: '/github-proxy/CesiumGS/cesium/main/Apps/SampleData/models/CesiumAir/Cesium_Air.glb', position: { lng: 114.3, lat: 30.5, height: 2000 }, scale: 200 },
  { id: 'cesiumMan', name: 'Cesium人物', url: '/github-proxy/CesiumGS/cesium/main/Apps/SampleData/models/CesiumMan/Cesium_Man.glb', position: { lng: 114.5, lat: 30.45, height: 0 }, scale: 5 },
  { id: 'truck', name: '卡车模型', url: '/github-proxy/CesiumGS/cesium/main/Apps/SampleData/models/CesiumMilkTruck/CesiumMilkTruck.glb', position: { lng: 114.4, lat: 30.55, height: 0 }, scale: 10 },
  { id: 'balloon', name: '热气球', url: '/github-proxy/CesiumGS/cesium/main/Apps/SampleData/models/CesiumBalloon/CesiumBalloon.glb', position: { lng: 114.35, lat: 30.48, height: 200 }, scale: 20 }
];

// 处理数据选择
const handleDataSelection = async () => {
  if (!selectedData.value || !props.viewer) return;
  
  const selectedOption = dataOptions.find(item => item.id === selectedData.value);
  
  if (!selectedOption) return;
  
  isLoading.value = true;
  errorMessage.value = '';
  
  try {
    const entity = await loadGltf(selectedOption);
    
    if (entity) {
      emit('data-loaded', {
        id: `gltf_${selectedOption.id}_${Date.now()}`,
        name: selectedOption.name,
        type: 'gltf',
        visible: true,
        entity: entity
      });
      
      console.log(`已成功加载: ${selectedOption.name}`);
    }
  } catch (error) {
    console.error(`加载GLTF数据失败: ${error instanceof Error ? error.message : '未知错误'}`);
    errorMessage.value = `无法加载${selectedOption.name}: ${error instanceof Error ? error.message : '请检查控制台获取更多信息'}`;
    emit('data-error', { message: errorMessage.value });
  } finally {
    isLoading.value = false;
    selectedData.value = ''; // 重置选择
  }
};

// 处理文件上传
const handleFileUpload = (event) => {
  if (!event.target.files || event.target.files.length === 0) {
    return;
  }
  
  const file = event.target.files[0];
  if (!file.name.toLowerCase().endsWith('.gltf') && !file.name.toLowerCase().endsWith('.glb')) {
    errorMessage.value = "请选择有效的GLTF或GLB文件";
    return;
  }

  selectedFile.value = file;
  showLocalParams.value = true;
  errorMessage.value = '';
};

// 加载本地模型
const loadLocalModel = async () => {
  if (!selectedFile.value || !props.viewer) return;
  
  isLoading.value = true;
  errorMessage.value = '';
  
  try {
    // 获取相机当前位置作为模型放置位置
    const camera = props.viewer.camera;
    const cameraPosition = camera.position;
    const ellipsoid = props.viewer.scene.globe.ellipsoid;
    const cartographic = ellipsoid.cartesianToCartographic(cameraPosition);
    
    // 计算相机前方位置作为模型放置点
    const headingRadians = camera.heading;
    const pitchRadians = camera.pitch;
    
    // 相机前方500米处
    const distance = 500;
    const modelLongitude = Cesium.Math.toDegrees(cartographic.longitude);
    const modelLatitude = Cesium.Math.toDegrees(cartographic.latitude);
    
    // 创建文件的对象URL
    const fileURL = URL.createObjectURL(selectedFile.value);
    
    // 构造模型选项
    const modelOption = {
      name: selectedFile.value.name.split('.')[0],
      url: fileURL,
      position: {
        lng: modelLongitude,
        lat: modelLatitude,
        height: localModelParams.value.height
      },
      scale: localModelParams.value.scale,
      isLocalFile: true
    };
    
    const entity = await loadGltf(modelOption);
    
    if (entity) {
      emit('data-loaded', {
        id: `gltf_local_${Date.now()}`,
        name: `本地: ${selectedFile.value.name}`,
        type: 'gltf',
        visible: true,
        entity: entity
      });
      
      console.log(`已成功加载本地模型: ${selectedFile.value.name}`);
    }
  } catch (error) {
    console.error(`加载本地GLTF模型失败: ${error instanceof Error ? error.message : '未知错误'}`);
    errorMessage.value = `无法加载本地模型: ${error instanceof Error ? error.message : '请检查控制台获取更多信息'}`;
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

// 加载glTF模型
const loadGltf = async (option) => {
  try {
    const { position, scale } = option;
    
    // 创建位置
    const pos = Cesium.Cartesian3.fromDegrees(
      position.lng, 
      position.lat, 
      position.height
    );
    
    // 创建方向
    const orientation = Cesium.Transforms.headingPitchRollQuaternion(
      pos,
      new Cesium.HeadingPitchRoll(0, 0, 0)
    );

    // 确定URI (从Ion或URL)
    let modelUri;
    if (option.ionAssetId) {
      try {
        // 从Cesium Ion获取资源
        modelUri = await Cesium.IonResource.fromAssetId(option.ionAssetId);
      } catch (ionError) {
        throw new Error(`无法访问Cesium Ion资产(ID: ${option.ionAssetId}): ${ionError.message || '可能是访问权限问题'}`);
      }
    } else if (option.url) {
      if (option.isLocalFile) {
        // 本地文件使用对象URL
        modelUri = option.url;
      } else {
        // 使用简化的URL加载方式，不再需要特殊的CORS处理
        modelUri = option.url;
      }
    } else {
      throw new Error('模型没有指定URL或Ion资产ID');
    }
    
    console.log(`准备加载glTF模型，URL: ${option.url}`, option);

    // 添加模型实体
    const entity = props.viewer.entities.add({
      name: option.name,
      position: pos,
      orientation: orientation,
      model: {
        uri: modelUri,
        minimumPixelSize: 128,
        maximumScale: scale || 20,
        runAnimations: true,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 20000000)
      }
    });
    
    // 如果是本地文件，设置加载完成后释放URL
    if (option.isLocalFile) {
      // 等待模型加载完成后释放URL
      setTimeout(() => {
        URL.revokeObjectURL(option.url);
      }, 5000); // 给予5秒钟加载时间
    }
    
    // 飞行到模型位置
    props.viewer.flyTo(entity, {
      duration: 1.5,
      offset: new Cesium.HeadingPitchRange(0, -0.5, 0)
    });
    
    return entity;
  } catch (error) {
    console.error(`加载glTF模型失败:`, error);
    throw error;
  }
};
</script>

<style scoped>
.loader-container {
  padding: 4px 0;
}

.data-selector {
  margin-bottom: 7px;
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

.error-text {
  font-size: 12px;
  color: #ffcccc;
  flex: 1;
}

.error-close {
  background: none;
  border: none;
  color: #ffcccc;
  font-size: 16px;
  cursor: pointer;
  padding: 0;
  margin-left: 8px;
}

/* 本地文件上传样式 */
.local-file-upload {
  margin-bottom: 2px;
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
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  color: rgba(255, 255, 255, 0.9);
  font-size: 12px;
}

.param-group input[type="range"] {
  flex: 1;
  background: rgba(255, 255, 255, 0.2);
  height: 4px;
  border-radius: 2px;
  -webkit-appearance: none;
}

.param-group input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #7cffcb;
  cursor: pointer;
  border: none;
}

.param-group input[type="number"] {
  width: 80px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 4px;
  padding: 4px 8px;
  color: white;
  font-size: 12px;
}

.param-value {
  min-width: 30px;
  text-align: right;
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

.error-text {
  font-size: 12px;
  color: #ffcccc;
  flex: 1;
}

.error-close {
  background: none;
  border: none;
  color: #ffcccc;
  font-size: 16px;
  cursor: pointer;
  padding: 0;
  margin-left: 8px;
}
</style>

<template>
  <div class="loader-container">
    <!-- 数据选择器 -->
    <div class="data-selector">
      <div class="custom-select">
        <select v-model="selectedData" @change="handleDataSelection">
          <option value="">-- 请选择GeoJSON数据 --</option>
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
    
    <!-- 本地文件上传部分 -->
    <div class="local-file-section">
      <div class="section-header">本地GeoJSON文件</div>
      <div class="file-input-container">
        <label for="geojson-file" class="file-input-label">选择文件</label>
        <input type="file" id="geojson-file" accept=".json,.geojson" @change="handleFileUpload" />
        <span class="file-name">{{ fileName || '未选择文件' }}</span>
      </div>
    </div>
    
    <!-- GeoJSON选项 -->
    <div class="geojson-options">
      <div class="options-header">配置选项</div>
      
      <!-- 高性能模式选项 -->
      <div class="option-card">
        <div class="option-info">
          <div class="option-icon performance-icon">⚡</div>
          <div class="option-content">
            <div class="option-name">高性能模式</div>
            <div class="option-description">使用Primitive API提升大数据渲染性能</div>
            <div class="option-hint" v-if="geojsonOptions.usePrimitives">
              已启用高级渲染引擎
            </div>
          </div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" v-model="geojsonOptions.usePrimitives">
          <span class="toggle-slider"></span>
        </label>
      </div>
      
      <!-- 颜色选择器 -->
      <div class="option-card color-option">
        <div class="option-info">
          <div class="option-icon color-icon">🎨</div>
          <div class="option-content">
            <div class="option-name">填充颜色</div>
            <div class="option-description">选择几何体填充颜色</div>
          </div>
        </div>
        <div class="color-selection">
          <div class="color-preview" 
              :style="{backgroundColor: geojsonOptions.fillColorString}"
              @click="showColorPicker = !showColorPicker">
          </div>
          <div class="color-picker" v-if="showColorPicker">
            <div class="color-swatch-grid">
              <div class="color-swatch" 
                  v-for="color in availableColors" 
                  :key="color.name"
                  :style="{backgroundColor: color.value}"
                  :title="color.name"
                  @click="selectFillColor(color)">
                  <div class="color-check" v-if="color.value === geojsonOptions.fillColorString">✓</div>
              </div>
            </div>
            <div class="color-picker-arrow"></div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 加载状态 -->
    <!--
    <div class="loading-status" v-if="isLoading">
      <LoadingSpinner size="30" text="GeoJSON 数据加载中" spinnerStyle="orbit" />
    </div>
    -->

    <!-- 替换为简单的加载文本提示 -->
    <div class="loading-text" v-if="isLoading">
      正在加载 GeoJSON 数据...
    </div>
    
    <!-- 错误信息 -->
    <div class="error-message" v-if="errorMessage">
      <div class="error-text">{{ errorMessage }}</div>
      <button class="error-close" @click="errorMessage = ''">×</button>
    </div>
    
    <!-- 性能提示 -->
    <div class="performance-tip" v-if="showPerformanceTip">
      <div class="tip-icon">💡</div>
      <div class="tip-content">
        检测到大量数据，建议启用高性能模式以提高渲染速度。
        <button class="tip-button" @click="enableHighPerformanceMode">启用</button>
      </div>
      <button class="tip-close" @click="showPerformanceTip = false">×</button>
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
const showColorPicker = ref(false);
const showPerformanceTip = ref(false);
const fileName = ref('');

// GeoJSON加载选项，移除贴合地形选项，默认设为false
const geojsonOptions = ref({
  fillColorString: 'rgba(66, 135, 245, 0.6)', // 明显的蓝色
  strokeColorString: 'rgb(255, 255, 255)',
  strokeWidth: 2,
  usePrimitives: false // 是否使用Primitive API进行高性能渲染
});

// 启用高性能模式
const enableHighPerformanceMode = () => {
  geojsonOptions.value.usePrimitives = true;
  showPerformanceTip.value = false;
};

// 可用颜色选择
const availableColors = [
  { name: '粉红色', value: 'rgba(255, 105, 180, 0.5)' },
  { name: '蓝色', value: 'rgba(30, 144, 255, 0.5)' },
  { name: '绿色', value: 'rgba(50, 205, 50, 0.5)' },
  { name: '橙色', value: 'rgba(255, 165, 0, 0.5)' },
  { name: '紫色', value: 'rgba(138, 43, 226, 0.5)' },
  { name: '青色', value: 'rgba(0, 255, 255, 0.5)' },
  { name: '红色', value: 'rgba(255, 0, 0, 0.5)' },
  { name: '黄色', value: 'rgba(255, 255, 0, 0.5)' }
];

// 选择填充颜色
const selectFillColor = (color) => {
  geojsonOptions.value.fillColorString = color.value;
  showColorPicker.value = false;
  
  // 如果当前已经加载了GeoJSON数据，尝试更新其颜色
  if (props.viewer) {
    const dataSources = props.viewer.dataSources;
    if (dataSources && dataSources.length > 0) {
      // 更新最近加载的GeoJSON数据颜色
      const fillColor = Cesium.Color.fromCssColorString(geojsonOptions.value.fillColorString);
      
      // 遍历所有数据源
      for (let i = 0; i < dataSources.length; i++) {
        const dataSource = dataSources.get(i);
        if (dataSource && dataSource.entities) {
          // 更新所有实体的颜色
          const entities = dataSource.entities.values;
          for (let j = 0; j < entities.length; j++) {
            const entity = entities[j];
            if (entity.polygon) {
              entity.polygon.material = new Cesium.ColorMaterialProperty(fillColor);
            }
            if (entity.point) {
              entity.point.color = fillColor;
            }
          }
        }
      }
    }
  }
};

// 示例数据选项
const dataOptions = [
  // 添加CUG未来城GeoJSON数据
  { 
    id: 'cug-future-city', 
    name: '中国地质大学（武汉-未来城校区）', 
    ionAssetId: 3301878, 
    position: { lng: 114.613097, lat: 30.459662, height: 0 } 
  },
  // 使用可访问的GeoJSON/TopoJSON URLs
  { id: 'china-provinces', name: '中国省份边界', url: 'https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json', position: { lng: 103, lat: 36, height: 0 } },
];

// 处理数据选择
const handleDataSelection = async () => {
  if (!selectedData.value || !props.viewer) return;
  
  const selectedOption = dataOptions.find(item => item.id === selectedData.value);
  
  if (!selectedOption) return;
  
  isLoading.value = true;
  errorMessage.value = '';
  
  // 如果是大数据集且未使用高性能模式，显示提示
  if (selectedOption.isLargeDataset && !geojsonOptions.value.usePrimitives) {
    showPerformanceTip.value = true;
  }
  
  try {
    const entity = await loadGeoJson(selectedOption);
    
    if (entity) {
      const loadId = `geojson_${selectedOption.id}_${Date.now()}`;
      
      // 为不同的加载方式准备不同的数据结构
      if (geojsonOptions.value.usePrimitives) {
        // Primitive模式下，添加mockEntities帮助GeoJsonStyler组件处理
        emit('data-loaded', {
          id: loadId,
          name: selectedOption.name,
          type: 'geojson',
          visible: true,
          entity: entity,
          isPrimitive: true,
          // 添加一个空的entities结构来防止GeoJsonStyler错误
          mockEntities: {
            values: [],
            getById: () => null
          },
          // 保存状态和属性
          style: {
            fillColor: geojsonOptions.value.fillColorString,
            strokeColor: geojsonOptions.value.strokeColorString,
            strokeWidth: geojsonOptions.value.strokeWidth
          }
        });
      } else {
        // Entity模式正常发送
        emit('data-loaded', {
          id: loadId,
          name: selectedOption.name,
          type: 'geojson',
          visible: true,
          entity: entity,
          isPrimitive: false
        });
      }
      
      console.log(`已成功加载: ${selectedOption.name}`);
    }
  } catch (error) {
    console.error(`加载GeoJSON数据失败: ${error instanceof Error ? error.message : '未知错误'}`);
    errorMessage.value = `无法加载${selectedOption.name}: ${error instanceof Error ? error.message : '请检查控制台获取更多信息'}`;
    emit('data-error', { message: errorMessage.value });
  } finally {
    isLoading.value = false;
    selectedData.value = ''; // 重置选择
  }
};

// 处理本地文件上传
const handleFileUpload = (event) => {
  const file = event.target.files[0];
  if (!file) return;
  
  fileName.value = file.name;
  isLoading.value = true;
  errorMessage.value = '';
  
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const content = e.target.result;
      let geojsonData;
      
      try {
        geojsonData = JSON.parse(content);
      } catch (parseError) {
        throw new Error(`GeoJSON解析失败: ${parseError.message}`);
      }
      
      // 检查是否是有效的GeoJSON
      if (!geojsonData.type || !(['FeatureCollection', 'Feature', 'Polygon', 'MultiPolygon', 'LineString', 'MultiLineString', 'Point', 'MultiPoint', 'GeometryCollection'].includes(geojsonData.type))) {
        throw new Error('无效的GeoJSON格式');
      }
      
      // 使用当前配置选项加载本地GeoJSON数据
      const options = {
        url: null,  // 本地文件没有URL
        position: { lng: 0, lat: 0, height: 0 } // 默认位置，加载后会自动飞到数据位置
      };
      
      const entity = await loadLocalGeoJson(geojsonData);
      const loadId = `local_geojson_${Date.now()}`;
      
      if (entity) {
        // 为不同的加载方式准备不同的数据结构
        if (geojsonOptions.value.usePrimitives) {
          // Primitive模式下，添加mockEntities帮助GeoJsonStyler组件处理
          emit('data-loaded', {
            id: loadId,
            name: file.name || '本地GeoJSON',
            type: 'geojson',
            visible: true,
            entity: entity,
            isPrimitive: true,
            sourceData: geojsonData, // 保存原始数据
            _originalData: geojsonData, // 同时以_originalData形式保存
            // 添加一个空的entities结构来防止GeoJsonStyler错误
            mockEntities: {
              values: [],
              getById: () => null
            },
            // 保存状态和属性
            style: {
              fillColor: geojsonOptions.value.fillColorString,
              strokeColor: geojsonOptions.value.strokeColorString,
              strokeWidth: geojsonOptions.value.strokeWidth
            }
          });
        } else {
          emit('data-loaded', {
            id: loadId,
            name: file.name || '本地GeoJSON',
            type: 'geojson',
            visible: true,
            entity: entity,
            isPrimitive: false,
            sourceData: geojsonData, // 保存原始数据
            _originalData: geojsonData  // 同时以_originalData形式保存
          });
        }
        
        console.log(`已成功加载本地文件: ${file.name}`);
      }
      
    } catch (error) {
      console.error(`处理GeoJSON文件失败:`, error);
      errorMessage.value = `无法加载文件: ${error.message}`;
      emit('data-error', { message: errorMessage.value });
    } finally {
      isLoading.value = false;
    }
  };
  
  reader.onerror = () => {
    isLoading.value = false;
    errorMessage.value = '读取文件失败';
    emit('data-error', { message: '读取文件失败' });
  };
  
  reader.readAsText(file);
};

// 加载本地GeoJSON数据
const loadLocalGeoJson = async (geojsonData) => {
  try {
    // 准备颜色对象
    const fillColor = Cesium.Color.fromCssColorString(geojsonOptions.value.fillColorString);
    const strokeColor = Cesium.Color.fromCssColorString(geojsonOptions.value.strokeColorString);
    
    // 准备样式选项，不再使用贴合地形
    const styleOptions = {
      stroke: true,
      fill: true,
      strokeColor: strokeColor,
      fillColor: fillColor,
      strokeWidth: geojsonOptions.value.strokeWidth,
      clampToGround: false // 始终不贴合地形
    };
    
    // 使用高性能模式或标准模式
    if (geojsonOptions.value.usePrimitives) {
      return await loadGeoJsonAsPrimitives({ sourceData: geojsonData }, fillColor, strokeColor);
    } else {
      // 创建GeoJSON数据源
      const dataSource = await Cesium.GeoJsonDataSource.load(geojsonData, styleOptions);
      
      // 手动应用颜色到每个实体，解决颜色不显示问题
      const entities = dataSource.entities.values;
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        
        // 检查实体是否有名称属性可用作默认标签
        let hasNameProperty = false;
        if (entity.properties) {
          const propertyNames = entity.properties.propertyNames || [];
          for (let j = 0; j < propertyNames.length; j++) {
            const name = propertyNames[j];
            if (name.toLowerCase() === 'name' || name.toLowerCase() === '名称' || 
                name.toLowerCase() === 'title' || name.toLowerCase() === '标题') {
              hasNameProperty = true;
              break;
            }
          }
        }
        
        if (entity.polygon) {
          // 显式设置填充颜色
          entity.polygon.material = new Cesium.ColorMaterialProperty(fillColor);
          
          // 始终设置高度和轮廓线
          entity.polygon.height = 0;
          entity.polygon.outline = true;
          entity.polygon.outlineColor = strokeColor;
          entity.polygon.outlineWidth = styleOptions.strokeWidth;
          
          // 如果实体有名称属性，自动添加标签
          if (hasNameProperty) {
            prepareEntityLabel(entity);
          }
        }
        
        if (entity.polyline) {
          entity.polyline.material = strokeColor;
          entity.polyline.width = styleOptions.strokeWidth;
          entity.polyline.clampToGround = styleOptions.clampToGround;
          
          // 如果实体有名称属性，自动添加标签
          if (hasNameProperty) {
            prepareEntityLabel(entity);
          }
        }
        
        if (entity.point) {
          entity.point.color = fillColor;
          
          // 如果实体有名称属性，自动添加标签
          if (hasNameProperty) {
            prepareEntityLabel(entity);
          }
        }
      }
      
      // 为实体准备标签
      function prepareEntityLabel(entity) {
        try {
          // 查找适合作为标签的属性
          let labelText = '';
          const propertyNames = entity.properties.propertyNames;
          for (let i = 0; i < propertyNames.length; i++) {
            const name = propertyNames[i];
            if (name.toLowerCase() === 'name' || name.toLowerCase() === '名称' || 
                name.toLowerCase() === 'title' || name.toLowerCase() === '标题') {
              labelText = entity.properties[name].getValue();
              break;
            }
          }
          
          if (labelText) {
            entity.label = new Cesium.LabelGraphics({
              text: labelText.toString(),
              font: '14px sans-serif',
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              outlineWidth: 2,
              verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
              horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
              pixelOffset: new Cesium.Cartesian2(0, -10),
              showBackground: true, 
              backgroundColor: new Cesium.Color(0.165, 0.165, 0.165, 0.7),
              backgroundPadding: new Cesium.Cartesian2(7, 5),
              disableDepthTestDistance: Number.POSITIVE_INFINITY,
              show: false // 默认不显示，由GeoJsonStyler控制是否显示
            });
          }
        } catch (e) {
          console.warn('准备实体标签失败:', e);
        }
      }
      
      // 添加到查看器
      await props.viewer.dataSources.add(dataSource);
      
      // 将视图定位到数据范围
      props.viewer.zoomTo(dataSource);
      
      return dataSource;
    }
  } catch (error) {
    console.error('加载本地GeoJSON数据失败:', error);
    throw error;
  }
};

// 加载GeoJSON
const loadGeoJson = async (option) => {
  try {
    console.log(`正在加载GeoJSON数据: ${option.url}`);
    
    // 准备颜色对象
    const fillColor = Cesium.Color.fromCssColorString(geojsonOptions.value.fillColorString);
    const strokeColor = Cesium.Color.fromCssColorString(geojsonOptions.value.strokeColorString);
    
    // 是否使用Primitive API进行高性能渲染
    const usePrimitives = geojsonOptions.value.usePrimitives;
    
    if (usePrimitives) {
      console.log('使用Primitive API渲染GeoJSON数据以获得更高性能');
      return await loadGeoJsonAsPrimitives(option, fillColor, strokeColor);
    } else {
      console.log('使用Entity API渲染GeoJSON数据');
      return await loadGeoJsonAsEntities(option, fillColor, strokeColor);
    }
  } catch (error) {
    console.error('GeoJSON 加载失败:', error);
    throw error;
  }
};

// 使用Entity API加载GeoJSON
const loadGeoJsonAsEntities = async (option, fillColor, strokeColor) => {
  // 准备样式选项，始终不贴合地形
  const styleOptions = {
    fill: true,
    fillColor: fillColor,
    stroke: true,
    strokeColor: strokeColor,
    strokeWidth: geojsonOptions.value.strokeWidth,
    clampToGround: false
  };
  
  let dataSource;
  let originalData = null;
  
  // 从Cesium Ion或URL加载GeoJSON
  if (option.ionAssetId) {
    // 从Cesium Ion获取资源
    const resource = await Cesium.IonResource.fromAssetId(option.ionAssetId);
    
    // 获取原始JSON数据
    try {
      const response = await fetch(resource.url);
      originalData = await response.json();
    } catch (e) {
      console.warn('无法获取原始Ion资源数据:', e);
    }
    
    dataSource = await Cesium.GeoJsonDataSource.load(resource, styleOptions);
  } else if (option.url) {
    // 添加随机参数避免缓存问题
    const cacheBuster = Date.now();
    const url = option.url.includes('?') ? 
      `${option.url}&_t=${cacheBuster}` : 
      `${option.url}?_t=${cacheBuster}`;
    
    // 获取原始JSON数据
    try {
      const response = await fetch(url);
      originalData = await response.json();
    } catch (e) {
      console.warn('无法获取原始URL数据:', e);
    }
    
    dataSource = await Cesium.GeoJsonDataSource.load(url, styleOptions);
  } else if (option.sourceData) {
    // 使用直接提供的GeoJSON数据
    originalData = option.sourceData;
    dataSource = await Cesium.GeoJsonDataSource.load(option.sourceData, styleOptions);
  } else {
    throw new Error('GeoJSON没有指定URL、Ion资产ID或源数据');
  }
  
  // 保存原始数据到数据源对象
  if (originalData) {
    dataSource._originalData = originalData;
    console.log('成功保存原始GeoJSON数据到数据源对象');
  }
  
  // 手动处理实体，确保正确设置高度和轮廓线显示
  const entities = dataSource.entities.values;
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    
    // 处理多边形
    if (entity.polygon) {
      // 确保颜色被正确应用 - 明确设置材质颜色
      entity.polygon.material = new Cesium.ColorMaterialProperty(fillColor);
      
      // 始终设置高度为0并启用轮廓线
      entity.polygon.height = new Cesium.ConstantProperty(0);
      entity.polygon.outline = true;
      entity.polygon.outlineColor = strokeColor;
      entity.polygon.outlineWidth = styleOptions.strokeWidth;
    }
    
    // 处理线
    if (entity.polyline) {
      entity.polyline.clampToGround = false; // 不贴合地形
      entity.polyline.material = strokeColor;
      entity.polyline.width = styleOptions.strokeWidth;
    }
    
    // 处理点
    if (entity.point) {
      entity.point.color = fillColor;
    }
  }
  
  // 添加到数据源集合
  const addedDataSource = props.viewer.dataSources.add(dataSource);
  
  // 飞行到数据范围
  props.viewer.flyTo(dataSource).then(() => {
    console.log("飞行到GeoJSON数据范围成功");
  }).catch(error => {
    console.warn("飞行到GeoJSON数据范围失败:", error);
  });
  
  return addedDataSource;
};

// 使用Primitive API加载GeoJSON (高性能方法)
const loadGeoJsonAsPrimitives = async (option, fillColor, strokeColor) => {
  // 获取GeoJSON数据
  let geoJsonData;
  if (option.ionAssetId) {
    const resource = await Cesium.IonResource.fromAssetId(option.ionAssetId);
    const response = await fetch(resource.url);
    geoJsonData = await response.json();
  } else if (option.url) {
    const cacheBuster = Date.now();
    const url = option.url.includes('?') ? 
      `${option.url}&_t=${cacheBuster}` : 
      `${option.url}?_t=${cacheBuster}`;
    
    const response = await fetch(url);
    geoJsonData = await response.json();
  } else if (option.sourceData) {
    // 使用直接提供的GeoJSON数据
    geoJsonData = option.sourceData;
  } else {
    throw new Error('GeoJSON没有指定URL、Ion资产ID或源数据');
  }
  
  // 创建几何实例集合
  const polygonInstances = [];
  const outlineInstances = [];
  const primitives = new Cesium.PrimitiveCollection();
  
  // 处理GeoJSON特征
  const features = geoJsonData.features || [];
  console.log(`正在处理 ${features.length} 个GeoJSON特征`);
  
  // 批量处理特征以提高性能
  const batchSize = 100; // 每批处理的特征数
  const totalBatches = Math.ceil(features.length / batchSize);
  
  for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
    const start = batchIndex * batchSize;
    const end = Math.min((batchIndex + 1) * batchSize, features.length);
    
    console.log(`处理批次 ${batchIndex + 1}/${totalBatches} (特征 ${start}-${end})`);
    
    for (let i = start; i < end; i++) {
      const feature = features[i];
      const geometry = feature.geometry;
      
      if (!geometry) continue;
      
      try {
        if (geometry.type === 'Polygon' || geometry.type === 'MultiPolygon') {
          // 处理多边形
          if (geometry.type === 'Polygon') {
            processPolygon(geometry.coordinates, feature);
          } else { // MultiPolygon
            for (const polygonCoords of geometry.coordinates) {
              processPolygon(polygonCoords, feature);
            }
          }
        } else if (geometry.type === 'LineString' || geometry.type === 'MultiLineString') {
          // 处理线
          if (geometry.type === 'LineString') {
            const positions = convertCoordinatesToCartesian(geometry.coordinates);
            addLineInstance(positions, feature);
          } else { // MultiLineString
            for (const lineCoords of geometry.coordinates) {
              const linePositions = convertCoordinatesToCartesian(lineCoords);
              addLineInstance(linePositions, feature);
            }
          }
        }
      } catch (e) {
        console.warn(`处理特征时出错:`, e);
      }
    }
  }
  
  // 处理多边形的函数
  function processPolygon(coordinates, feature) {
    // 外环
    const positions = convertCoordinatesToCartesian(coordinates[0]);
    const polygonHierarchy = new Cesium.PolygonHierarchy(positions);
    
    // 内环（孔洞）
    for (let j = 1; j < coordinates.length; j++) {
      polygonHierarchy.holes.push(
        new Cesium.PolygonHierarchy(
          convertCoordinatesToCartesian(coordinates[j])
        )
      );
    }
    
    // 添加多边形填充
    addPolygonInstance(polygonHierarchy, feature);
    
    // 添加多边形轮廓
    addPolygonOutlines(coordinates, feature);
  }
  
  // 添加多边形实例
  function addPolygonInstance(polygonHierarchy, feature) {
    // 生成唯一ID - 确保ID是字符串类型
    const featureId = String(feature.id || 
                      feature.properties?.id || 
                      feature.properties?.name || 
                      `feature_${Date.now()}_${Math.floor(Math.random() * 10000)}`);
    
    polygonInstances.push(new Cesium.GeometryInstance({
      geometry: new Cesium.PolygonGeometry({
        polygonHierarchy: polygonHierarchy,
        height: 0,
        vertexFormat: Cesium.MaterialAppearance.VERTEX_FORMAT // 确保顶点格式与外观匹配
      }),
      id: featureId
    }));
  }
  
  // 添加多边形轮廓线
  function addPolygonOutlines(coordinates, feature) {
    // 为每个环添加轮廓线
    for (let i = 0; i < coordinates.length; i++) {
      const positions = convertCoordinatesToCartesian(coordinates[i]);
      
      // 闭合轮廓线（确保首尾相连）
      if (positions.length > 0 && 
          !Cesium.Cartesian3.equals(positions[0], positions[positions.length - 1])) {
        positions.push(positions[0]);
      }
      
      // 生成唯一ID - 确保ID是字符串类型
      const outlineId = String(`outline_${feature.id || 
                        feature.properties?.id || 
                        feature.properties?.name || 
                        Date.now()}_${i}_${Math.floor(Math.random() * 10000)}`);
      
      if (positions.length > 1) {
        outlineInstances.push(new Cesium.GeometryInstance({
          geometry: new Cesium.PolylineGeometry({
            positions: positions,
            width: geojsonOptions.value.strokeWidth,
            vertexFormat: Cesium.PolylineColorAppearance.VERTEX_FORMAT
          }),
          attributes: {
            color: Cesium.ColorGeometryInstanceAttribute.fromColor(strokeColor)
          },
          id: outlineId
        }));
      }
    }
  }
  
  // 添加线实例
  function addLineInstance(positions, feature) {
    if (positions.length < 2) return;
    
    // 确保ID是字符串类型
    const lineId = String(`line_${feature.id || 
                   feature.properties?.id || 
                   feature.properties?.name || 
                   Date.now()}_${Math.floor(Math.random() * 10000)}`);
    
    outlineInstances.push(new Cesium.GeometryInstance({
      geometry: new Cesium.PolylineGeometry({
        positions: positions,
        width: geojsonOptions.value.strokeWidth,
        vertexFormat: Cesium.PolylineColorAppearance.VERTEX_FORMAT
      }),
      attributes: {
        color: Cesium.ColorGeometryInstanceAttribute.fromColor(strokeColor)
      },
      id: lineId
    }));
  }
  
  // 创建填充的多边形图元
  if (polygonInstances.length > 0) {
    primitives.add(new Cesium.Primitive({
      geometryInstances: polygonInstances,
      appearance: new Cesium.MaterialAppearance({
        material: Cesium.Material.fromType('Color', {
          color: fillColor
        }),
        faceForward: true
      }),
      asynchronous: false
    }));
  }
  
  // 创建轮廓线图元
  if (outlineInstances.length > 0) {
    primitives.add(new Cesium.Primitive({
      geometryInstances: outlineInstances,
      appearance: new Cesium.PolylineColorAppearance({
        translucent: false
      }),
      asynchronous: false
    }));
  }
  
  // 将图元集合添加到场景
  const primitiveCollection = props.viewer.scene.primitives.add(primitives);
  
  // 飞行到位置
  if (option.position && option.position.lng && option.position.lat) {
    props.viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        option.position.lng,
        option.position.lat,
        option.position.height + 5000000
      ),
      duration: 2
    });
  } else {
    // 尝试自动确定合适的查看位置 - 使用延时避免可能的竞态条件
    try {
      // 不要立即尝试zoomTo，等待渲染完成
      setTimeout(() => {
        try {
          // 使用飞行到特定位置而不是zoomTo
          const center = getPrimitiveApproximateCenter(features);
          if (center) {
            props.viewer.camera.flyTo({
              destination: Cesium.Cartesian3.fromDegrees(
                center.longitude, 
                center.latitude, 
                center.height + 3000000
              ),
              duration: 2
            });
          }
        } catch (e) {
          console.warn('无法自动定位视图:', e);
        }
      }, 500);
    } catch (e) {
      console.warn('无法自动定位视图:', e);
    }
  }
  
  return primitiveCollection;
  
  // 辅助函数：获取GeoJSON特征的近似中心点
  function getPrimitiveApproximateCenter(features) {
    try {
      let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
      let hasValidCoords = false;
      
      features.forEach(feature => {
        if (!feature.geometry) return;
        
        const coords = [];
        if (feature.geometry.type === 'Point') {
          coords.push(feature.geometry.coordinates);
        } else if (feature.geometry.type === 'LineString') {
          coords.push(...feature.geometry.coordinates);
        } else if (feature.geometry.type === 'Polygon') {
          coords.push(...feature.geometry.coordinates[0]);
        } else if (feature.geometry.type === 'MultiPolygon') {
          feature.geometry.coordinates.forEach(polygon => {
            if (polygon[0] && polygon[0].length) {
              coords.push(...polygon[0]);
            }
          });
        }
        
        coords.forEach(coord => {
          if (Array.isArray(coord) && coord.length >= 2) {
            hasValidCoords = true;
            minLon = Math.min(minLon, coord[0]);
            maxLon = Math.max(maxLon, coord[0]);
            minLat = Math.min(minLat, coord[1]);
            maxLat = Math.max(maxLat, coord[1]);
          }
        });
      });
      
      if (hasValidCoords) {
        return {
          longitude: (minLon + maxLon) / 2,
          latitude: (minLat + maxLat) / 2,
          height: 0
        };
      }
      return null;
    } catch (e) {
      console.warn('计算中心点时出错:', e);
      return null;
    }
  }
};

// 添加URL加载函数，使用现有的loadGeoJson
const loadGeoJsonFromUrl = async (url, name) => {
  if (!url) {
    handleError({ message: '请输入GeoJSON文件URL' });
    return;
  }
  
  isLoading.value = true;
  errorMessage.value = '';
  
  try {
    // 通过现有函数加载
    const option = {
      url: url, 
      name: name || '从URL加载的GeoJSON'
    };
    
    const entity = await loadGeoJson(option);
    
    if (entity) {
      const loadId = `geojson_url_${Date.now()}`;
      
      emit('data-loaded', {
        id: loadId,
        name: name || option.name,
        type: 'geojson',
        visible: true,
        entity: entity,
        isPrimitive: geojsonOptions.value.usePrimitives
      });
      
      console.log(`已成功加载URL: ${url}`);
    }
  } catch (error) {
    console.error('加载GeoJSON数据失败:', error);
    handleError({ message: `加载失败: ${error.message}` });
  } finally {
    isLoading.value = false;
  }
};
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

/* 改进的GeoJSON选项样式 */
.geojson-options {
  background: linear-gradient(135deg, rgba(38, 38, 52, 0.85), rgba(30, 30, 42, 0.9));
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 16px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
  border: 1px solid rgba(124, 255, 203, 0.12);
}

.options-header {
  font-size: 13px;
  font-weight: 500;
  color: #7cffcb;
  margin-bottom: 10px;
  text-align: center;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  opacity: 0.9;
}

.option-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px;
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  margin-bottom: 8px;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.option-card:hover {
  background-color: rgba(255, 255, 255, 0.08);
  border-color: rgba(124, 255, 203, 0.2);
}

.option-info {
  display: flex;
  align-items: center;
  flex: 1;
}

.option-icon {
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  margin-right: 10px;
  font-size: 16px;
}

.terrain-icon {
  background: linear-gradient(135deg, rgba(255, 107, 129, 0.2), rgba(255, 107, 129, 0.1));
  color: rgba(255, 107, 129, 0.9);
}

.performance-icon {
  background: linear-gradient(135deg, rgba(255, 193, 7, 0.2), rgba(255, 193, 7, 0.1));
  color: rgba(255, 193, 7, 0.9);
}

.color-icon {
  background: linear-gradient(135deg, rgba(124, 255, 203, 0.2), rgba(124, 255, 203, 0.1));
  color: rgba(124, 255, 203, 0.9);
}

.option-content {
  flex: 1;
}

.option-name {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 2px;
  color: rgba(255, 255, 255, 0.9);
}

.option-description {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
}

.option-hint {
  font-size: 10px;
  margin-top: 3px;
  color: #ffc107;
  font-style: italic;
}

/* 开关样式 */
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

input:checked + .toggle-slider {
  background-color: rgba(124, 255, 203, 0.7);
}

input:checked + .toggle-slider:before {
  transform: translateX(22px);
}

/* 改进的颜色选择器 */
.color-option {
  position: relative;
}

.color-selection {
  position: relative;
}

.color-preview {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  cursor: pointer;
  border: 2px solid rgba(255, 255, 255, 0.2);
  transition: all 0.2s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.color-preview:hover {
  transform: scale(1.05);
  border-color: rgba(255, 255, 255, 0.4);
}

.color-picker {
  position: absolute;
  right: 0;
  top: 100%;
  background: rgba(25, 25, 35, 0.95);
  border-radius: 8px;
  padding: 8px;
  margin-top: 8px;
  z-index: 100;
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.1);
  min-width: 120px;
}

.color-picker-arrow {
  position: absolute;
  top: -8px;
  right: 14px;
  width: 0;
  height: 0;
  border-left: 8px solid transparent;
  border-right: 8px solid transparent;
  border-bottom: 8px solid rgba(25, 25, 35, 0.95);
}

.color-swatch-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.color-swatch {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  cursor: pointer;
  border: 2px solid rgba(255, 255, 255, 0.15);
  transition: all 0.15s;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.color-swatch:hover {
  transform: scale(1.1);
  border-color: white;
  z-index: 2;
}

.color-check {
  color: white;
  font-size: 14px;
  font-weight: bold;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

.loading-status {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  font-size: 12px;
  color: #7cffcb;
}

.loading-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(124, 255, 203, 0.3);
  border-top: 2px solid #7cffcb;
  border-radius: 50%;
  margin-right: 8px;
  animation: spin 1s linear infinite;
}

.loading-text {
  font-size: 12px;
  font-weight: 500;
  text-align: center;
  padding: 12px;
  color: #7cffcb;
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  margin: 10px 0;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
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

/* 性能提示样式 */
.performance-tip {
  margin-top: 10px;
  padding: 10px;
  background-color: rgba(255, 193, 7, 0.2);
  border-left: 3px solid #ffc107;
  border-radius: 4px;
  display: flex;
  align-items: center;
  position: relative;
}

.tip-icon {
  font-size: 18px;
  margin-right: 8px;
}

.tip-content {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.9);
  flex: 1;
}

.tip-button {
  background: rgba(255, 193, 7, 0.5);
  border: none;
  border-radius: 4px;
  color: #fff;
  font-size: 11px;
  padding: 3px 8px;
  margin-top: 5px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.tip-button:hover {
  background: rgba(255, 193, 7, 0.7);
}

.tip-close {
  position: absolute;
  top: 5px;
  right: 5px;
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.6);
  font-size: 14px;
  cursor: pointer;
  padding: 0;
}

/* 本地文件上传样式 */
.local-file-section {
  background: linear-gradient(135deg, rgba(38, 38, 52, 0.85), rgba(30, 30, 42, 0.9));
  border-radius: 10px;
  padding: 12px;
  margin: 12px 0;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
  border: 1px solid rgba(124, 255, 203, 0.12);
}

.section-header {
  font-size: 13px;
  font-weight: 500;
  color: #7cffcb;
  margin-bottom: 10px;
  text-align: center;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  opacity: 0.9;
}

.file-input-container {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-input-label {
  background-color: rgba(124, 255, 203, 0.2);
  color: #7cffcb;
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
  flex-shrink: 0;
}

.file-input-label:hover {
  background-color: rgba(124, 255, 203, 0.3);
}

input[type="file"] {
  display: none;
}

.file-name {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}
</style>
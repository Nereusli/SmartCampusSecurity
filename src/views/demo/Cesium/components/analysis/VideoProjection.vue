```vue
<template>
  <div class="analysis-panel video-projection-panel">
    <div class="panel-header">
      <span class="panel-title">📹 视频透射分析</span>
      <button class="close-btn" @click="$emit('close')">✕</button>
    </div>
    
    <div class="panel-content">
      <!-- 错误提示 -->
      <div v-if="errorMessage" class="error-message">
        {{ errorMessage }}
      </div>

      <!-- 视频源选择 -->
      <div class="form-group">
        <label>选择视频源</label>
        <select v-model="selectedVideo" @change="updateVideoSource" class="video-select">
          <option value="">-- 选择视频 --</option>
          <option v-for="(video, index) in availableVideos" :key="index" :value="video.url">
            {{ video.name }}
          </option>
        </select>
      </div>

      <!-- 视频预览 -->
      <div v-if="selectedVideo" class="form-group">
        <label>视频预览</label>
        <div class="video-preview">
          <video ref="previewVideo" :src="selectedVideo" controls autoplay muted></video>
        </div>
      </div>

      <!-- 位置设置 -->
      <div class="form-group">
        <label>投射位置设置</label>
        <button @click="pickLocationOnMap" class="action-btn" :disabled="!selectedVideo">
          <span class="emoji">🔍</span> 在地图上选择位置
        </button>
        <div v-if="isPickingLocation" class="picking-hint">
          请在地图上点击要添加视频投射的位置
        </div>
      </div>

      <!-- 投射参数调整 -->
      <div v-if="currentProjection" class="form-group">
        <label>投射参数</label>
        <div class="parameter-controls">
          <div class="param-item">
            <label>水平视角: {{ projectionSettings.hAngle }}°</label>
            <input
              type="range"
              min="10"
              max="120"
              step="1"
              v-model.number="projectionSettings.hAngle"
              @input="updateProjectionSettings"
            />
          </div>
          <div class="param-item">
            <label>垂直视角: {{ projectionSettings.vAngle }}°</label>
            <input
              type="range"
              min="10"
              max="90"
              step="1"
              v-model.number="projectionSettings.vAngle"
              @input="updateProjectionSettings"
            />
          </div>
          <div class="param-item">
            <label>方位角: {{ projectionSettings.heading }}°</label>
            <input
              type="range"
              min="0"
              max="360"
              step="1"
              v-model.number="projectionSettings.heading"
              @input="updateProjectionSettings"
            />
          </div>
          <div class="param-item">
            <label>俯仰角: {{ projectionSettings.pitch }}°</label>
            <input
              type="range"
              min="-90"
              max="90"
              step="1"
              v-model.number="projectionSettings.pitch"
              @input="updateProjectionSettings"
            />
          </div>
          <div class="param-item">
            <label>投射距离: {{ projectionSettings.far }}米</label>
            <input
              type="range"
              min="10"
              max="500"
              step="5"
              v-model.number="projectionSettings.far"
              @input="updateProjectionSettings"
            />
          </div>
          <div class="param-item">
            <label>视频高度: {{ projectionSettings.height }}米</label>
            <input
              type="range"
              min="1"
              max="100"
              step="1"
              v-model.number="projectionSettings.height"
              @input="updateProjectionSettings"
            />
          </div>
        </div>

        <!-- 方向预设 -->
        <div class="preset-section">
          <label>方向预设</label>
          <div class="preset-buttons">
            <button class="preset-btn" @click="applyPreset('horizontal')" title="水平投射">
              <span class="emoji">↔️</span>
              <span>水平</span>
            </button>
            <button class="preset-btn" @click="applyPreset('vertical')" title="垂直投射">
              <span class="emoji">↕️</span>
              <span>垂直</span>
            </button>
            <button class="preset-btn" @click="applyPreset('tilted')" title="倾斜投射">
              <span class="emoji">↗️</span>
              <span>倾斜</span>
            </button>
            <button class="preset-btn" @click="applyPreset('ground')" title="地面投射">
              <span class="emoji">⬇️</span>
              <span>地面</span>
            </button>
          </div>
        </div>

        <!-- 显示控制 -->
        <div class="form-group">
          <div class="checkbox-item">
            <input type="checkbox" v-model="showControlPoints" @change="toggleControlPoints" id="showControlPoints">
            <label for="showControlPoints">显示控制点</label>
          </div>
        </div>
      </div>

      <!-- 投射点列表 -->
      <div v-if="videoProjections.length > 0" class="form-group">
        <label>现有投射点 ({{ videoProjections.length }})</label>
        <div class="projection-list">
          <div
            v-for="(projection, index) in videoProjections"
            :key="index"
            class="projection-item"
            :class="{ active: currentProjectionIndex === index }"
            @click="selectProjection(index)"
          >
            <span class="projection-name">位置 {{ index + 1 }}</span>
            <div class="item-actions">
              <button class="mini-btn zoom" @click.stop="zoomToProjection(index)" title="定位到此投射点">
                <span class="emoji">🔍</span>
              </button>
              <button class="mini-btn delete" @click.stop="removeProjection(index)" title="删除此投射点">
                <span class="emoji">❌</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="panel-actions">
        <button 
          class="secondary-btn" 
          @click="cleanupVideoProjection"
          :disabled="videoProjections.length === 0"
        >
          清除所有投射点
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
// 保持原有的所有 script 内容，但移除toggleVideoProjection函数中的开关逻辑
// 组件加载时自动启用视频投射功能
import * as Cesium from 'cesium';
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';

const emit = defineEmits(['close'])

// 视锥编辑器类
class FrustumEditor {
  options = {
    lng: 0, // 无预设位置
    lat: 0,
    height: 10,
    heading: 0,
    pitch: 0,
    roll: 0,
    fov: 30,
    near: 0.1,
    far: 30,
    aspectRatio: 1.2,
  };

  viewer = null;
  instance = null;

  constructor(config) {
    const { viewer, options } = config;
    if (!viewer || !options) {
      console.error('Missing required parameters when new FrustumEditor');
      return;
    }
    for (const key in this.options) {
      this.options[key] = options[key] !== undefined ? options[key] : this.options[key];
    }
    this.viewer = viewer;
    this.create();
  }

  setOption(name, newValue) {
    if (this.options.hasOwnProperty(name)) {
      this.options[name] = newValue;
    }
  }

  create() {
    const { viewer } = this;
    const { lng, lat, height, heading, pitch, roll, fov, near, far, aspectRatio } = this.options;

    const position = Cesium.Cartesian3.fromDegrees(lng, lat, height);
    const hpr = new Cesium.HeadingPitchRoll(
      Cesium.Math.toRadians(heading),
      Cesium.Math.toRadians(pitch),
      Cesium.Math.toRadians(roll)
    );
    const frustum = new Cesium.PerspectiveFrustum({
      fov: Cesium.Math.toRadians(fov),
      aspectRatio,
      near,
      far,
    });
    const fixedFrameTransform = Cesium.Transforms.localFrameToFixedFrameGenerator('north', 'east');
    const modelMatrix = Cesium.Transforms.headingPitchRollToFixedFrame(
      position,
      hpr,
      Cesium.Ellipsoid.WGS84,
      fixedFrameTransform
    );
    const geometry = new Cesium.FrustumOutlineGeometry({
      frustum,
      origin: Cesium.Cartesian3.ZERO,
      orientation: Cesium.Quaternion.IDENTITY,
      vertexFormat: Cesium.VertexFormat.POSITION_ONLY,
    });
    const instanceGeo = new Cesium.GeometryInstance({
      geometry,
      id: 'FrustumGeometry',
      attributes: {
        color: Cesium.ColorGeometryInstanceAttribute.fromColor(
          new Cesium.Color(1.0, 1.0, 1.0, 0.8)
        ),
      },
    });
    const primitive = new Cesium.Primitive({
      geometryInstances: [instanceGeo],
      modelMatrix,
      releaseGeometryInstances: false,
      appearance: new Cesium.PerInstanceColorAppearance({
        closed: true,
        flat: true,
      }),
      asynchronous: false,
    });
    viewer.scene.primitives.add(primitive);
    this.instance = primitive;
    primitive.customType = '_frustumEditor';
  }

  clear() {
    const { viewer } = this;
    viewer.scene.primitives._primitives
      .filter((item) => item.customType === '_frustumEditor')
      .forEach((item) => viewer.scene.primitives.remove(item));
    this.instance = null;
  }

  update() {
    this.clear();
    this.create();
  }

  getCorners() {
    if (!this.instance) return [];
    const primitive = this.instance;
    const instanceGeo = primitive.geometryInstances[0];
    const geometry = Cesium.FrustumOutlineGeometry.createGeometry(instanceGeo.geometry);
    const attributes = geometry.attributes;
    const positions = attributes.position.values;
    const modelMatrix = primitive.modelMatrix;
    const resultArr = [];
    for (let i = 3 * 4; resultArr.length < 4; i += 3) {
      const x = positions[i];
      const y = positions[i + 1];
      const z = positions[i + 2];
      const vertex = new Cesium.Cartesian4(x, y, z, 1.0);
      Cesium.Matrix4.multiplyByPoint(modelMatrix, vertex, vertex);
      const cartesian3 = Cesium.Cartesian3.fromCartesian4(vertex);
      const cartographic = Cesium.Cartographic.fromCartesian(cartesian3);
      resultArr.push(cartographic);
    }
    return resultArr;
  }

  toggle(targetVal) {
    const { viewer } = this;
    viewer.scene.primitives._primitives
      .filter((item) => item.customType === '_frustumEditor')
      .forEach((item) => {
        item.show = typeof targetVal === 'boolean' ? targetVal : !item.show;
      });
  }
}

const props = defineProps({
  viewer: {
    type: Object,
    required: true,
  },
});

// 状态变量
const videoProjectionEnabled = ref(false);
const selectedVideo = ref('');
const videoProjections = ref([]);
const currentProjectionIndex = ref(-1);
const isPickingLocation = ref(false);
const handler = ref(null);
const errorMessage = ref(null);
const previewVideo = ref(null);
const showControlPoints = ref(false);

// 计算当前选中的投射点
const currentProjection = ref(null);
watch(currentProjectionIndex, (newIndex) => {
  currentProjection.value = newIndex >= 0 ? videoProjections.value[newIndex] : null;
  if (currentProjection.value) {
    projectionSettings.hAngle = currentProjection.value.style.hAngle;
    projectionSettings.vAngle = currentProjection.value.style.vAngle;
    projectionSettings.heading = currentProjection.value.style.heading;
    projectionSettings.pitch = currentProjection.value.style.pitch;
    projectionSettings.far = currentProjection.value.style.far;
    projectionSettings.height = currentProjection.value.style.height;
  }
});

// 投射设置
const projectionSettings = ref({
  hAngle: 60, // 水平视角角度（对应 fov）
  vAngle: 40, // 垂直视角角度（用于计算 aspectRatio）
  heading: 0, // 方位角
  pitch: 90, // 俯仰角（控制视锥体朝向）
  far: 200, // 投射距离
  height: 10, // 视频高度
});

// 可用的视频列表 ！作为演示，当前提供同一个视频源
const availableVideos = ref([
  { name: '交叉路口监控', url: '/Assets/videos/a.mp4' },
  { name: '校园监控', url: '/Assets/videos/b.mp4' },
  { name: '主楼前广场', url: '/Assets/videos/c.mp4' },
  { name: '操场歌唱比赛监控', url: '/Assets/videos/library.mp4' },
]);

// 初始化视频投射层
const initVideoProjection = () => {
  if (!props.viewer || props.viewer.isDestroyed()) {
    console.error('Cesium Viewer 未初始化');
    errorMessage.value = 'Cesium Viewer 未初始化';
    return;
  }
  try {
    props.viewer.scene.globe.depthTestAgainstTerrain = true;
    props.viewer.scene.requestRenderMode = false;
    props.viewer.scene.requestRender();
    console.log('初始化视频投射功能');
  } catch (error) {
    console.error('初始化视频投射失败:', error);
    errorMessage.value = '初始化视频投射失败: ' + error.message;
  }
};

// 更新视频源
const updateVideoSource = () => {
  if (!selectedVideo.value || currentProjectionIndex.value < 0) return;
  try {
    const projection = videoProjections.value[currentProjectionIndex.value];
    projection.url = selectedVideo.value;
    const videoElement = document.createElement('video');
    videoElement.src = selectedVideo.value;
    videoElement.crossOrigin = 'anonymous';
    videoElement.loop = true;
    videoElement.muted = true;
    videoElement.autoplay = true;
    videoElement.style.display = 'none';
    document.body.appendChild(videoElement);

    videoElement.addEventListener(
      'canplaythrough',
      () => {
        if (videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
          console.error('视频尺寸无效:', selectedVideo.value);
          errorMessage.value = '视频尺寸无效，无法使用';
          document.body.removeChild(videoElement);
          return;
        }
        console.log('新视频源可播放:', selectedVideo.value);
        videoElement.play().then(() => {
          console.log('新视频源开始播放');
          if (projection.videoElement) {
            projection.videoElement.pause();
            projection.videoElement.src = '';
            if (projection.videoElement.parentNode) {
              projection.videoElement.parentNode.removeChild(projection.videoElement);
            }
          }
          projection.videoElement = videoElement;
          projection.canvas.width = videoElement.videoWidth;
          projection.canvas.height = videoElement.videoHeight;
          updateProjectionWithPosition(projection);
        }).catch((error) => {
          console.error('新视频源播放失败:', error);
          errorMessage.value = '新视频源播放失败: ' + error.message;
          document.body.removeChild(videoElement);
        });
      },
      { once: true }
    );

    videoElement.onerror = () => {
      const msg = `新视频源加载失败: ${videoElement.error?.message || '未知错误'}`;
      console.error(msg);
      errorMessage.value = msg;
      document.body.removeChild(videoElement);
    };
  } catch (error) {
    console.error('更新视频源失败:', error);
    errorMessage.value = '更新视频源失败: ' + error.message;
  }
};

// 在地图上选择位置
const pickLocationOnMap = () => {
  if (!props.viewer || props.viewer.isDestroyed()) {
    console.error('Cesium Viewer 未初始化');
    errorMessage.value = 'Cesium Viewer 未初始化';
    return;
  }
  if (!selectedVideo.value) {
    alert('请先选择一个视频源');
    errorMessage.value = '请先选择一个视频源';
    return;
  }
  if (handler.value) {
    handler.value.destroy();
    handler.value = null;
  }
  alert('请在地图上点击要添加视频投射的位置');
  isPickingLocation.value = true;
  handler.value = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);

  handler.value.setInputAction((click) => {
    try {
      const cartesian = props.viewer.scene.globe.pick(
        props.viewer.camera.getPickRay(click.position),
        props.viewer.scene
      );
      if (Cesium.defined(cartesian)) {
        const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
        const longitude = Cesium.Math.toDegrees(cartographic.longitude);
        const latitude = Cesium.Math.toDegrees(cartographic.latitude);
        const height = cartographic.height + projectionSettings.value.height;
        console.log(`选择位置: 经度=${longitude}, 纬度=${latitude}, 高度=${height}`);
        addVideoProjection([longitude, latitude, height]);
      } else {
        console.warn('无法获取点击位置，可能未点击在地形或物体上');
        errorMessage.value = '无法获取点击位置，请点击在地形或物体上';
      }
    } catch (error) {
      console.error('处理点击事件失败:', error);
      errorMessage.value = '处理点击事件失败: ' + error.message;
    } finally {
      isPickingLocation.value = false;
      if (handler.value) {
        handler.value.destroy();
        handler.value = null;
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  handler.value.setInputAction(() => {
    isPickingLocation.value = false;
    if (handler.value) {
      handler.value.destroy();
      handler.value = null;
    }
  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
};

// 添加视频投射
const addVideoProjection = (position) => {
  if (!position || !selectedVideo.value) {
    alert('请先选择一个视频源');
    errorMessage.value = '请先选择一个视频源';
    return;
  }
  try {
    const videoElement = document.createElement('video');
    videoElement.src = selectedVideo.value;
    videoElement.crossOrigin = 'anonymous';
    videoElement.loop = true;
    videoElement.muted = true;
    videoElement.autoplay = true;
    videoElement.style.display = 'none';
    document.body.appendChild(videoElement);

    videoElement.addEventListener(
      'canplaythrough',
      () => {
        if (videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
          console.error('视频尺寸无效:', selectedVideo.value);
          errorMessage.value = '视频尺寸无效，无法使用';
          document.body.removeChild(videoElement);
          return;
        }
        console.log('视频可播放:', selectedVideo.value);
        videoElement.play().then(() => {
          console.log('视频开始播放');
          createVideoProjection(position, videoElement);
        }).catch((error) => {
          console.error('视频播放失败:', error);
          errorMessage.value = '视频播放失败: ' + error.message;
          if (videoElement.parentNode) {
            document.body.removeChild(videoElement);
          }
        });
      },
      { once: true }
    );

    videoElement.onerror = () => {
      const msg = `视频加载失败: ${videoElement.error?.message || '未知错误'}`;
      console.error(msg);
      errorMessage.value = msg;
      if (videoElement.parentNode) {
        document.body.removeChild(videoElement);
      }
    };
  } catch (error) {
    console.error('添加视频投射失败:', error);
    errorMessage.value = '添加视频投射失败: ' + error.message;
  }
};

// 创建视频投影
const createVideoProjection = (position, videoElement) => {
  try {
    const projection = {
      position: position,
      url: selectedVideo.value,
      style: { ...projectionSettings.value },
      frustumEditor: null,
      polygonEntity: null,
      controlPoints: [],
      videoElement: videoElement,
      canvas: null,
      context: null,
      updateTexture: null,
      frameId: null,
      dragHandlers: [],
    };

    // 创建Canvas
    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth || 512;
    canvas.height = videoElement.videoHeight || 512;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    projection.canvas = canvas;
    projection.context = context;

    // 更新纹理
    const updateTexture = () => {
      if (
        projection.context &&
        projection.videoElement &&
        !props.viewer.isDestroyed() &&
        projection.videoElement.readyState >= 2
      ) {
        projection.context.drawImage(
          projection.videoElement,
          0,
          0,
          projection.canvas.width,
          projection.canvas.height
        );
        props.viewer.scene.requestRender();
        projection.frameId = requestAnimationFrame(updateTexture);
      }
    };
    projection.updateTexture = updateTexture;
    projection.frameId = requestAnimationFrame(updateTexture);

    // 创建视锥体
    const aspectRatio = Math.tan(Cesium.Math.toRadians(projection.style.hAngle / 2)) /
                        Math.tan(Cesium.Math.toRadians(projection.style.vAngle / 2));
    projection.frustumEditor = new FrustumEditor({
      viewer: props.viewer,
      options: {
        lng: position[0],
        lat: position[1],
        height: position[2],
        heading: projection.style.heading,
        pitch: projection.style.pitch, // 使用 pitch 控制视锥体朝向
        roll: 0,
        fov: projection.style.hAngle,
        near: 0.1,
        far: projection.style.far,
        aspectRatio,
      },
    });

    // 获取视锥远端面的顶点
    const corners = projection.frustumEditor.getCorners();
    const positions = corners.map((corner) =>
      Cesium.Cartesian3.fromRadians(corner.longitude, corner.latitude, corner.height)
    );

    // 创建远端面（Polygon）并映射视频纹理
    projection.polygonEntity = props.viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy(positions),
        material: new Cesium.ImageMaterialProperty({
          image: canvas,
          transparent: true,
        }),
        perPositionHeight: true,
      },
      label: {
        text: `视频点 ${videoProjections.value.length + 1}`,
        font: '14px sans-serif',
        fillColor: Cesium.Color.WHITE,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        outlineWidth: 2,
        verticalOrigin: Cesium.VerticalOrigin.TOP,
        pixelOffset: new Cesium.Cartesian2(0, -36),
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
      },
    });

    // 创建原点控制点
    const originPoint = props.viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(
        position[0],
        position[1],
        position[2]
      ),
      point: {
        pixelSize: 12,
        color: Cesium.Color.RED,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        show: showControlPoints.value,
      },
      label: {
        text: '视锥原点',
        font: '12px sans-serif',
        fillColor: Cesium.Color.WHITE,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        outlineWidth: 2,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -10),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        show: false,
      },
    });
    projection.controlPoints.push(originPoint);

    // 创建顶点控制点
    positions.forEach((position, index) => {
      const cornerPoint = props.viewer.entities.add({
        position: position,
        point: {
          pixelSize: 8,
          color: Cesium.Color.YELLOW,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 1,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          show: showControlPoints.value,
        },
        label: {
          text: `顶点 ${index + 1}`,
          font: '12px sans-serif',
          fillColor: Cesium.Color.WHITE,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          outlineWidth: 2,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -8),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          show: false,
        },
      });
      projection.controlPoints.push(cornerPoint);
    });

    // 设置拖拽处理
    setupDragHandling(projection);

    videoProjections.value.push(projection);
    currentProjectionIndex.value = videoProjections.value.length - 1;
    zoomToProjection(currentProjectionIndex.value);
    console.log(`已添加视频投射点: 位置=${position}, 视频=${selectedVideo.value}`);
    props.viewer.scene.requestRender();
  } catch (error) {
    console.error('创建视频投射失败:', error);
    errorMessage.value = '创建视频投射失败: ' + error.message;
    if (videoElement && videoElement.parentNode) {
      document.body.removeChild(videoElement);
    }
  }
};

// 设置拖拽处理
const setupDragHandling = (projection) => {
  projection.dragHandlers.forEach(handler => {
    if (handler) handler.destroy();
  });
  projection.dragHandlers = [];

  const originHandler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  let isDragging = false;
  let draggedPointIndex = -1;

  // 鼠标悬停显示标签
  originHandler.setInputAction((movement) => {
    const pickedObject = props.viewer.scene.pick(movement.endPosition);
    projection.controlPoints.forEach((point, index) => {
      if (point.label) {
        const isHovered = Cesium.defined(pickedObject) && pickedObject.id === point;
        point.label.show = isHovered && showControlPoints.value;
      }
    });
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

  // 点击开始拖拽
  originHandler.setInputAction((click) => {
    const pickedObject = props.viewer.scene.pick(click.position);
    if (!Cesium.defined(pickedObject)) return;

    draggedPointIndex = projection.controlPoints.findIndex(point =>
      pickedObject.id === point
    );

    if (draggedPointIndex >= 0) {
      isDragging = true;
      props.viewer.scene.screenSpaceCameraController.enableRotate = false;

      const projIndex = videoProjections.value.findIndex(p => p === projection);
      if (projIndex >= 0) {
        currentProjectionIndex.value = projIndex;
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

  // 拖拽移动
  originHandler.setInputAction((movement) => {
    if (!isDragging || draggedPointIndex < 0) return;

    const cartesian = props.viewer.scene.globe.pick(
      props.viewer.camera.getPickRay(movement.endPosition),
      props.viewer.scene
    );

    if (Cesium.defined(cartesian)) {
      projection.controlPoints[draggedPointIndex].position = cartesian;

      if (draggedPointIndex === 0) {
        const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
        const longitude = Cesium.Math.toDegrees(cartographic.longitude);
        const latitude = Cesium.Math.toDegrees(cartographic.latitude);
        const height = cartographic.height;
        projection.position = [longitude, latitude, height];
        updateProjectionWithPosition(projection, false);
      } else {
        const originPosition = projection.controlPoints[0].position;
        const directionToCorner = Cesium.Cartesian3.subtract(
          cartesian,
          originPosition,
          new Cesium.Cartesian3()
        );
        updateProjectionWithDirection(projection, directionToCorner, draggedPointIndex);
      }

      props.viewer.scene.requestRender();
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

  // 结束拖拽
  originHandler.setInputAction(() => {
    isDragging = false;
    draggedPointIndex = -1;
    props.viewer.scene.screenSpaceCameraController.enableRotate = true;
  }, Cesium.ScreenSpaceEventType.LEFT_UP);

  projection.dragHandlers.push(originHandler);
};

// 根据新的位置更新视锥
const updateProjectionWithPosition = (projection, updateDirection = true) => {
  try {
    const position = projection.position;

    const aspectRatio = Math.tan(Cesium.Math.toRadians(projection.style.hAngle / 2)) /
                        Math.tan(Cesium.Math.toRadians(projection.style.vAngle / 2));

    projection.frustumEditor.options = {
      lng: position[0],
      lat: position[1],
      height: position[2],
      heading: projection.style.heading,
      pitch: projection.style.pitch, // 使用 pitch 控制视锥体朝向
      roll: 0,
      fov: projection.style.hAngle,
      near: 0.1,
      far: projection.style.far,
      aspectRatio,
    };

    projection.frustumEditor.update();

    const corners = projection.frustumEditor.getCorners();
    const positions = corners.map((corner) =>
      Cesium.Cartesian3.fromRadians(corner.longitude, corner.latitude, corner.height)
    );

    projection.polygonEntity.polygon.hierarchy = new Cesium.PolygonHierarchy(positions);

    projection.controlPoints[0].position = Cesium.Cartesian3.fromDegrees(
      position[0],
      position[1],
      position[2]
    );

    positions.forEach((position, index) => {
      if (index + 1 < projection.controlPoints.length) {
        projection.controlPoints[index + 1].position = position;
      }
    });

    if (currentProjectionIndex.value >= 0 &&
        videoProjections.value[currentProjectionIndex.value] === projection) {
      projectionSettings.value = { ...projection.style };
    }

    props.viewer.scene.requestRender();
  } catch (error) {
    console.error('更新视锥位置失败:', error);
    errorMessage.value = '更新视锥位置失败: ' + error.message;
  }
};

// 根据新的方向向量更新视锥
const updateProjectionWithDirection = (projection, directionVector, cornerIndex) => {
  try {
    const originPosition = projection.controlPoints[0].position;
    const cartographic = Cesium.Cartographic.fromCartesian(originPosition);
    const originLng = Cesium.Math.toDegrees(cartographic.longitude);
    const originLat = Cesium.Math.toDegrees(cartographic.latitude);
    const originHeight = cartographic.height;

    const distance = Cesium.Cartesian3.magnitude(directionVector);

    const transform = Cesium.Transforms.eastNorthUpToFixedFrame(originPosition);
    const inverseTransform = Cesium.Matrix4.inverse(transform, new Cesium.Matrix4());

    const localDirection = Cesium.Matrix4.multiplyByPointAsVector(
      inverseTransform,
      directionVector,
      new Cesium.Cartesian3()
    );
    Cesium.Cartesian3.normalize(localDirection, localDirection);

    let heading = Cesium.Math.toDegrees(Math.atan2(localDirection.x, localDirection.y));
    let pitch = Cesium.Math.toDegrees(Math.asin(localDirection.z));

    projection.style.heading = heading;
    projection.style.pitch = pitch;
    projection.style.far = distance;

    updateProjectionWithPosition(projection);
  } catch (error) {
    console.error('更新视锥方向失败:', error);
    errorMessage.value = '更新视锥方向失败: ' + error.message;
  }
};

// 更新投射设置
const updateProjectionSettings = () => {
  if (currentProjectionIndex.value < 0) return;

  const projection = videoProjections.value[currentProjectionIndex.value];
  const oldHeight = projection.style.height;
  projection.style = { ...projectionSettings.value };

  if (oldHeight !== projection.style.height) {
    const heightDiff = projection.style.height - oldHeight;
    projection.position[2] += heightDiff;
  }

  updateProjectionWithPosition(projection);
};

// 应用方向预设
const applyPreset = (preset) => {
  if (currentProjectionIndex.value < 0) return;
  const projection = videoProjections.value[currentProjectionIndex.value];
  switch (preset) {
    case 'horizontal':
      projection.style.pitch = 0;
      projection.style.heading = 0;
      break;
    case 'vertical':
      projection.style.pitch = 90;
      projection.style.heading = 0;
      break;
    case 'tilted':
      projection.style.pitch = 45;
      projection.style.heading = 45;
      break;
    case 'ground':
      projection.style.pitch = -90;
      projection.style.heading = 0;
      break;
  }
  projectionSettings.value = { ...projection.style };
  updateProjectionWithPosition(projection);
};

// 切换控制点显示
const toggleControlPoints = () => {
  videoProjections.value.forEach(projection => {
    projection.controlPoints.forEach(point => {
      if (point.point) {
        point.point.show = showControlPoints.value;
      }
    });
  });
  props.viewer.scene.requestRender();
};

// 选择投射点
const selectProjection = (index) => {
  currentProjectionIndex.value = index;
};

// 定位到投射点
const zoomToProjection = (index) => {
  if (index < 0 || index >= videoProjections.value.length) return;
  const projection = videoProjections.value[index];
  const position = projection.position;
  try {
    props.viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        position[0],
        position[1],
        position[2] + projection.style.far * 2
      ),
      orientation: {
        heading: Cesium.Math.toRadians(projection.style.heading),
        pitch: Cesium.Math.toRadians(projection.style.pitch - 15), // 相机略低于视锥体朝向
        roll: 0,
      },
      duration: 1,
    });
  } catch (error) {
    console.error('定位到投射点失败:', error);
    errorMessage.value = '定位到投射点失败: ' + error.message;
  }
};

// 移除投射点
const removeProjection = (index) => {
  if (index < 0 || index >= videoProjections.value.length) return;
  try {
    const projection = videoProjections.value[index];
    if (projection.frustumEditor) {
      projection.frustumEditor.clear();
    }
    if (projection.polygonEntity) {
      props.viewer.entities.remove(projection.polygonEntity);
    }
    projection.controlPoints.forEach(point => {
      props.viewer.entities.remove(point);
    });
    projection.dragHandlers.forEach(handler => {
      if (handler) handler.destroy();
    });
    if (projection.videoElement) {
      projection.videoElement.pause();
      projection.videoElement.src = '';
      if (projection.videoElement.parentNode) {
        projection.videoElement.parentNode.removeChild(projection.videoElement);
      }
    }
    if (projection.frameId) {
      cancelAnimationFrame(projection.frameId);
    }
    videoProjections.value.splice(index, 1);
    if (currentProjectionIndex.value === index) {
      currentProjectionIndex.value = videoProjections.value.length > 0 ? 0 : -1;
    } else if (currentProjectionIndex.value > index) {
      currentProjectionIndex.value--;
    }
    console.log(`已移除视频投射点 ${index + 1}`);
    props.viewer.scene.requestRender();
  } catch (error) {
    console.error('移除视频投射点失败:', error);
    errorMessage.value = '移除视频投射点失败: ' + error.message;
  }
};

// 清理所有视频投射
const cleanupVideoProjection = () => {
  for (let i = videoProjections.value.length - 1; i >= 0; i--) {
    removeProjection(i);
  }
  videoProjections.value = [];
  currentProjectionIndex.value = -1;
  if (handler.value) {
    handler.value.destroy();
    handler.value = null;
  }
  isPickingLocation.value = false;
  console.log('已清理所有视频投射');
  if (props.viewer) {
    props.viewer.scene.requestRender();
  }
};

// 组件卸载时清理
onBeforeUnmount(() => {
  cleanupVideoProjection();
});

// 监听查看器变化
watch(() => props.viewer, (newViewer, oldViewer) => {
  if (oldViewer && !oldViewer.isDestroyed()) {
    cleanupVideoProjection();
  }
  if (newViewer && videoProjectionEnabled.value) {
    initVideoProjection();
    videoProjections.value.forEach((_, index) => {
      updateProjectionWithPosition(videoProjections.value[index]);
    });
  }
});

// 监听视频预览错误
watch(previewVideo, (video) => {
  if (video) {
    video.onerror = () => {
      errorMessage.value = `视频预览加载失败: ${video.error?.message || '未知错误'}`;
      console.error(errorMessage.value);
    };
    video.addEventListener(
      'canplay',
      () => {
        errorMessage.value = null;
        console.log('视频预览可播放');
      },
      { once: true }
    );
  }
});

// 调试 Viewer 初始化
onMounted(() => {
  console.log('Cesium Viewer:', props.viewer);
  if (!props.viewer || props.viewer.isDestroyed()) {
    console.error('Cesium Viewer 未正确初始化');
    errorMessage.value = 'Cesium Viewer 未正确初始化';
  } else {
    props.viewer.scene.globe.depthTestAgainstTerrain = true;
    props.viewer.scene.requestRenderMode = false;
    props.viewer.scene.requestRender();
  }
  initVideoProjection();
});
</script>

<style scoped>
/* 与RouteAnalysisPanel相同的基础样式 */
.analysis-panel {
  position: fixed;
  top: 50%;
  right: 20px;
  transform: translateY(-50%);
  width: 380px;
  max-height: 80vh;
  background: rgba(30, 30, 40, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  z-index: 1000;
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  color: white;
  font-size: 13px;
  overflow: hidden;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(0, 0, 0, 0.2);
}

.panel-title {
  font-weight: 600;
  font-size: 14px;
  color: #7cffcb;
}

.close-btn {
  background: none;
  border: none;
  color: #ff6b6b;
  font-size: 16px;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.2s;
}

.close-btn:hover {
  background: rgba(255, 107, 107, 0.2);
}

.panel-content {
  padding: 16px;
  max-height: calc(80vh - 60px);
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.3) transparent;
}

.panel-content::-webkit-scrollbar {
  width: 6px;
}

.panel-content::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.3);
  border-radius: 3px;
}

/* 表单组 */
.form-group {
  margin-bottom: 16px;
  padding: 12px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
  color: white;
  font-size: 13px;
}

/* 错误消息 */
.error-message {
  background: rgba(255, 77, 79, 0.2);
  color: #ff4d4f;
  border: 1px solid rgba(255, 77, 79, 0.3);
  border-radius: 4px;
  padding: 10px 12px;
  margin-bottom: 16px;
  font-size: 12px;
}

/* 视频选择 */
.video-select {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.1);
  color: white;
  font-size: 13px;
}

.video-select option {
  background: #2a2a3a;
  color: white;
}

/* 视频预览 */
.video-preview {
  border-radius: 6px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.3);
}

.video-preview video {
  width: 100%;
  max-height: 200px;
  display: block;
}

/* 按钮 */
.action-btn {
  width: 100%;
  padding: 10px 12px;
  background: linear-gradient(135deg, #7cffcb, #5fb3d4);
  color: #1a1a1a;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.2s;
}

.action-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(124, 255, 203, 0.4);
}

.action-btn:disabled {
  background: rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.5);
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

/* 选择提示 */
.picking-hint {
  margin-top: 8px;
  padding: 8px;
  background: rgba(124, 255, 203, 0.1);
  border: 1px solid rgba(124, 255, 203, 0.3);
  border-radius: 4px;
  font-size: 12px;
  color: #7cffcb;
}

/* 参数控制 */
.parameter-controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.param-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.param-item label {
  font-size: 12px;
  margin: 0;
  color: rgba(255, 255, 255, 0.8);
}

.param-item input[type="range"] {
  width: 100%;
  height: 20px;
  background: transparent;
  outline: none;
}

.param-item input[type="range"]::-webkit-slider-track {
  width: 100%;
  height: 4px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 2px;
}

.param-item input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  height: 16px;
  width: 16px;
  border-radius: 50%;
  background: #7cffcb;
  cursor: pointer;
  margin-top: -6px;
}

/* 预设按钮 */
.preset-section {
  margin-top: 16px;
}

.preset-section label {
  margin-bottom: 8px;
}

.preset-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.preset-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 10px 6px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  cursor: pointer;
  font-size: 11px;
  transition: all 0.2s;
  gap: 4px;
}

.preset-btn:hover {
  background: rgba(255, 255, 255, 0.2);
  border-color: #7cffcb;
}

.preset-btn .emoji {
  font-size: 16px;
}

/* 复选框 */
.checkbox-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.checkbox-item input[type="checkbox"] {
  width: auto;
  margin: 0;
}

.checkbox-item label {
  margin: 0;
  font-size: 12px;
  cursor: pointer;
}

/* 投射点列表 */
.projection-list {
  max-height: 180px;
  overflow-y: auto;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  padding: 4px;
}

.projection-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px;
  border-radius: 4px;
  margin-bottom: 4px;
  background: rgba(255, 255, 255, 0.05);
  cursor: pointer;
  transition: all 0.2s;
}

.projection-item:hover {
  background: rgba(255, 255, 255, 0.1);
}

.projection-item.active {
  background: rgba(124, 255, 203, 0.2);
  border: 1px solid rgba(124, 255, 203, 0.4);
}

.projection-name {
  font-size: 12px;
  font-weight: 500;
}

.item-actions {
  display: flex;
  gap: 4px;
}

.mini-btn {
  width: 24px;
  height: 24px;
  background: transparent;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  transition: all 0.2s;
}

.mini-btn.zoom:hover {
  background: rgba(52, 152, 219, 0.6);
}

.mini-btn.delete:hover {
  background: rgba(231, 76, 60, 0.6);
}

/* 面板操作 */
.panel-actions {
  margin-top: 16px;
}

.secondary-btn {
  width: 100%;
  padding: 10px;
  background: rgba(255, 255, 255, 0.1);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.2s;
}

.secondary-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.2);
}

.secondary-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.emoji {
  font-style: normal;
}
</style>
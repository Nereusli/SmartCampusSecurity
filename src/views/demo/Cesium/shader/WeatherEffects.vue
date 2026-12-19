<template>
  <div class="weather-control-panel">
    <div class="panel-header">
      <h3>天气效果控制</h3>
      <div class="panel-toggle" @click="collapsed = !collapsed">
        {{ collapsed ? '展开' : '收起' }}
      </div>
    </div>
    
    <div v-show="!collapsed" class="panel-content">
      <!-- 雨效果控制 -->
      <div class="effect-section">
        <div class="effect-header">
          <div class="effect-title">雨</div>
          <el-switch v-model="rainModel.enabled" @change="toggleRain" />
        </div>
        
        <div v-show="rainModel.enabled" class="effect-controls">
          <div class="control-item">
            <span>雨长度:</span>
            <el-slider 
              v-model="rainModel.rainWidth" 
              :min="10" :max="40" :step="1"
              @input="updateRainEffect" />
          </div>
          
          <div class="control-item">
            <span>雨速:</span>
            <el-slider 
              v-model="rainModel.rainSpeed" 
              :min="30" :max="150" :step="10"
              @input="updateRainEffect" />
          </div>
        </div>
      </div>
      
      <!-- 雪效果控制 -->
      <div class="effect-section">
        <div class="effect-header">
          <div class="effect-title">雪</div>
          <el-switch v-model="snowModel.enabled" @change="toggleSnow" />
        </div>
        
        <div v-show="snowModel.enabled" class="effect-controls">
          <div class="control-item">
            <span>雪速:</span>
            <el-slider 
              v-model="snowModel.rainSpeed" 
              :min="30" :max="150" :step="10"
              @input="updateSnowEffect" />
          </div>
        </div>
      </div>
      
      <!-- 雾效果控制 -->
      <div class="effect-section">
        <div class="effect-header">
          <div class="effect-title">雾</div>
          <el-switch v-model="fogModel.enabled" @change="toggleFog" />
        </div>
        
        <div v-show="fogModel.enabled" class="effect-controls">
          <div class="control-item">
            <span>雾颜色:</span>
            <el-color-picker
              v-model="fogModel.fogColor"
              show-alpha
              @change="updateFogEffect" />
          </div>
          
          <div class="control-item">
            <span>雾开始距离:</span>
            <el-slider 
              v-model="fogModel.startDistance" 
              :min="100" :max="3000" :step="100"
              @input="updateFogEffect" />
          </div>
          
          <div class="control-item">
            <span>雾结束距离:</span>
            <el-slider 
              v-model="fogModel.endDistance" 
              :min="1000" :max="10000" :step="100"
              @input="updateFogEffect" />
          </div>
          
          <div class="control-item">
            <span>透明度:</span>
            <el-slider 
              v-model="fogModel.alphaValue" 
              :min="0.1" :max="1" :step="0.1"
              @input="updateFogEffect" />
          </div>
          
          <div class="control-item">
            <span>最大高度(米):</span>
            <el-slider 
              v-model="fogModel.maxHeight" 
              :min="1000" :max="20000" :step="1000"
              @input="updateFogEffect" />
          </div>
        </div>
      </div>
      
      <!-- 重置按钮 -->
      <div class="action-buttons">
        <el-button type="danger" @click="removeAllEffects" size="small">移除所有效果</el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import * as Cesium from 'cesium';

// 接收CesiumViewer作为属性
const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

// 面板折叠状态
const collapsed = ref(false);

// 全局变量跟踪当前效果
let lastStage = null;

// 定义着色器代码（内联到组件中）
// 雨效果着色器
const FS_Rain = `uniform sampler2D colorTexture;
in vec2 v_textureCoordinates;
uniform float tiltAngle;
uniform float rainSize;
uniform float rainWidth;
uniform float rainSpeed;

float hash(float x){
  return fract(sin(x*233.3)*13.13);
}

out vec4 vFragColor;

void main(void){
  float time = czm_frameNumber / rainSpeed;
  vec2 resolution = czm_viewport.zw;
  vec2 uv=(gl_FragCoord.xy*2.-resolution.xy)/min(resolution.x,resolution.y);
  vec3 c=vec3(1.0,1.0,1.0);
  float a= tiltAngle;
  float si=sin(a),co=cos(a);
  uv*=mat2(co,-si,si,co);
  uv*=length(uv+vec2(0,4.9))*rainSize + 1.;
  float v = 1.0 - abs(sin(hash(floor(uv.x * rainWidth)) * 2.0));
  float b=clamp(abs(sin(20.*time*v+uv.y*(5./(2.+v))))-.95,0.,1.)*20.;
  c*=v*b;
  vFragColor = mix(texture(colorTexture, v_textureCoordinates), vec4(c,.3), .3);
}`;

// 雪效果着色器
const FS_Snow = `uniform sampler2D colorTexture;
in vec2 v_textureCoordinates;
uniform float rainSpeed;

float snow(vec2 uv,float scale){
  float time = czm_frameNumber / rainSpeed;
  float w=smoothstep(1.,0.,-uv.y*(scale/10.));if(w<.1)return 0.;
  uv+=time/scale;uv.y+=time*2./scale;uv.x+=sin(uv.y+time*.5)/scale;
  uv*=scale;vec2 s=floor(uv),f=fract(uv),p;float k=3.,d;
  p=.5+.35*sin(11.*fract(sin((s+p+scale)*mat2(7,3,6,5))*5.))-f;d=length(p);k=min(d,k);
  k=smoothstep(0.,k,sin(f.x+f.y)*0.01);
  return k*w;
}

out vec4 vFragColor;

void main(void){
  vec2 resolution = czm_viewport.zw;
  vec2 uv=(gl_FragCoord.xy*2.-resolution.xy)/min(resolution.x,resolution.y);
  vec3 finalColor=vec3(0);
  float c = 0.0;
  c+=snow(uv,50.)*.0;
  c+=snow(uv,30.)*.0;
  c+=snow(uv,10.)*.0;
  c+=snow(uv,5.);
  c+=snow(uv,4.);
  c+=snow(uv,3.);
  c+=snow(uv,2.);
  finalColor=(vec3(c));
  vFragColor = mix(texture(colorTexture, v_textureCoordinates), vec4(finalColor,1), 0.3);
}`;

// 雾效果着色器
const FS_Fog = `
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
uniform vec4 fogByDistance;
uniform vec4 fogColor;
uniform float fogMaxHeight;
in vec2 v_textureCoordinates;
out vec4 vFragColor;

// 获取当前片元的地理高度信息
vec4 getPositionFromDepth(float depth, vec2 texCoords) {
  // 从纹理坐标和深度值计算裁剪空间坐标
  vec4 clipPos = vec4(texCoords * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  
  // 逆投影变换获取视图空间坐标
  vec4 viewPos = czm_inverseProjection * clipPos;
  viewPos /= viewPos.w;
  
  // 视图空间转世界空间
  vec4 worldPos = czm_inverseView * viewPos;
  return worldPos;
}

// 获取深度值对应的距离
float getDistance(sampler2D depthTexture, vec2 texCoords) {
  float depth = czm_unpackDepth(texture(depthTexture, texCoords));
  if (depth == 0.0) {
    return czm_infinity;
  }
  vec4 eyeCoordinate = czm_windowToEyeCoordinates(gl_FragCoord.xy, depth);
  return -eyeCoordinate.z / eyeCoordinate.w;
}

// 基于距离进行插值
float interpolateByDistance(vec4 nearFarScalar, float distance) {
  float startDistance = nearFarScalar.x;
  float startValue = nearFarScalar.y;
  float endDistance = nearFarScalar.z;
  float endValue = nearFarScalar.w;
  float t = clamp((distance - startDistance) / (endDistance - startDistance), 0.0, 1.0);
  return mix(startValue, endValue, t);
}

// 根据高度计算雾的强度因子
float getFogFactorByHeight(float height, float maxHeight) {
  // 地表高度以上，雾强度逐渐减弱，直到maxHeight处完全消失
  return clamp(1.0 - height / maxHeight, 0.0, 1.0);
}

// 混合原始颜色和雾颜色
vec4 alphaBlend(vec4 sourceColor, vec4 destinationColor) {
  return sourceColor * vec4(sourceColor.aaa, 1.0) + destinationColor * (1.0 - sourceColor.a);
}

void main(void) {
  float depth = czm_unpackDepth(texture(depthTexture, v_textureCoordinates));
  
  // 获取当前点距离视点的距离
  float distance = getDistance(depthTexture, v_textureCoordinates);
  
  // 获取当前片元的世界坐标
  vec4 worldPos = getPositionFromDepth(depth, v_textureCoordinates);
  
  // 计算当前点的地表高度因子
  // 地心到地表平均距离约为6371000米
  float earthRadius = 6371000.0;
  float height = length(worldPos.xyz) - earthRadius;
  
  // 判断是否是空域视角
  bool isSpaceView = (height > fogMaxHeight || worldPos.z < -earthRadius * 0.5);
  
  // 获取场景原始颜色
  vec4 sceneColor = texture(colorTexture, v_textureCoordinates);
  
  if (isSpaceView || depth == 0.0) {
    // 太空视角或天空部分不应用雾效果
    vFragColor = sceneColor;
  } else {
    // 基于距离计算雾的混合因子
    float distanceBlendFactor = interpolateByDistance(fogByDistance, distance);
    
    // 根据高度计算高度衰减因子
    float heightFactor = getFogFactorByHeight(height, fogMaxHeight);
    
    // 综合考虑距离和高度的影响
    float blendAmount = distanceBlendFactor * heightFactor;
    
    // 应用透明度
    vec4 finalFogColor = vec4(fogColor.rgb, fogColor.a * blendAmount);
    
    // 混合原始场景和雾效果
    vFragColor = alphaBlend(finalFogColor, sceneColor);
  }
}`;

// 雨效果参数
const rainModel = ref({
  enabled: false,
  rainWidth: 20.0,  // 雨长度
  rainSpeed: 90.0   // 雨速
});

// 雪效果参数
const snowModel = ref({
  enabled: false,
  rainSpeed: 90.0   // 雪速
});

// 雾效果参数
const fogModel = ref({
  enabled: false,
  fogColor: '#FFFFFF',
  startDistance: 500,  // 雾开始距离
  endDistance: 4000,   // 雾结束距离
  alphaValue: 0.8,     // 透明度
  maxHeight: 10000.0   // 最大高度
});

// 添加雨效果
const toggleRain = (enabled) => {
  removeLastStage();
  
  if (enabled) {
    lastStage = new Cesium.PostProcessStage({
      name: "hi_rain",
      fragmentShader: FS_Rain,
      uniforms: {
        tiltAngle: 0.5,      // 倾斜角度
        rainSize: 0.6,       // 雨大小
        rainWidth: () => rainModel.value.rainWidth,
        rainSpeed: () => rainModel.value.rainSpeed
      }
    });
    props.viewer.scene.postProcessStages.add(lastStage);
  }
};

// 更新雨效果参数
const updateRainEffect = () => {
  if (rainModel.value.enabled) {
    // 由于使用了函数作为uniform值，不需要手动更新
    // 效果会自动更新
    props.viewer.scene.requestRender();
  }
};

// 添加雪效果
const toggleSnow = (enabled) => {
  removeLastStage();
  
  if (enabled) {
    lastStage = new Cesium.PostProcessStage({
      name: "hi_snow",
      fragmentShader: FS_Snow,
      uniforms: {
        rainSpeed: () => snowModel.value.rainSpeed
      }
    });
    props.viewer.scene.postProcessStages.add(lastStage);
  }
};

// 更新雪效果参数
const updateSnowEffect = () => {
  if (snowModel.value.enabled) {
    // 由于使用了函数作为uniform值，不需要手动更新
    props.viewer.scene.requestRender();
  }
};

// 添加雾效果
const toggleFog = (enabled) => {
  removeLastStage();
  
  if (enabled) {
    // 根据起始距离和结束距离创建fogByDistance参数
    const fogByDistance = new Cesium.Cartesian4(
      fogModel.value.startDistance,
      0.0,
      fogModel.value.endDistance,
      fogModel.value.alphaValue
    );
    
    lastStage = new Cesium.PostProcessStage({
      name: "hi_fog",
      fragmentShader: FS_Fog,
      uniforms: {
        fogByDistance: () => new Cesium.Cartesian4(
          fogModel.value.startDistance,
          0.0,
          fogModel.value.endDistance,
          fogModel.value.alphaValue
        ),
        fogColor: () => Cesium.Color.fromCssColorString(fogModel.value.fogColor),
        fogMaxHeight: () => fogModel.value.maxHeight // 雾的最大高度
      }
    });
    props.viewer.scene.postProcessStages.add(lastStage);
  }
};

// 更新雾效果参数
const updateFogEffect = () => {
  if (fogModel.value.enabled) {
    // 由于使用了函数作为uniform值，不需要手动更新
    props.viewer.scene.requestRender();
  }
};

// 移除当前效果
const removeLastStage = () => {
  if (lastStage) {
    props.viewer.scene.postProcessStages.remove(lastStage);
    lastStage = null;
  }
};

// 移除所有效果
const removeAllEffects = () => {
  removeLastStage();
  // 重置所有启用状态
  rainModel.value.enabled = false;
  snowModel.value.enabled = false;
  fogModel.value.enabled = false;
};

// 当组件卸载时，确保移除所有效果
onUnmounted(() => {
  removeLastStage();
});

// 组件挂载时初始化
onMounted(() => {
  // 启用抗锯齿
  if (props.viewer && props.viewer.scene) {
    props.viewer.scene.postProcessStages.fxaa.enabled = true;
  }
});
</script>

<style scoped>
.weather-control-panel {
  width: 300px;
  background-color: rgba(38, 38, 38, 0.8);
  border-radius: 8px;
  color: white;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.3);
  padding: 10px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 5px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

.panel-header h3 {
  margin: 0;
  font-size: 16px;
}

.panel-toggle {
  cursor: pointer;
  font-size: 14px;
  color: #409eff;
}

.panel-content {
  padding: 10px 0;
}

.effect-section {
  margin-bottom: 15px;
}

.effect-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.effect-title {
  font-weight: bold;
}

.effect-controls {
  padding-left: 10px;
}

.control-item {
  margin-bottom: 8px;
}

.control-item span {
  display: block;
  margin-bottom: 5px;
  font-size: 14px;
  color: #e6e6e6;
}

.action-buttons {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}
</style>

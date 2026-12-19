<template>
  <div id="skyline-analysis" class="skyline-analysis" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">🏙️</i> 天际线分析
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>
    
    <div class="panel-content">
      <div class="status-message" v-if="statusMessage">
        {{ statusMessage }}
      </div>
      
      <!-- 主控开关 -->
      <div class="control-section">
        <div class="control-group">
          <button 
            class="toggle-btn" 
            :class="{ active: isEnabled }" 
            @click="toggleSkyline">
            <div class="toggle-indicator" :style="{ left: isEnabled ? '24px' : '2px' }"></div>
            <span>{{ isEnabled ? '关闭' : '启用' }}天际线效果</span>
          </button>
        </div>
      </div>
      
      <!-- 参数调整 -->
      <div class="settings-section" v-if="isEnabled">
        <div class="section-title">效果参数调整</div>
        
        <div class="control-group">
          <label>边缘宽度:</label>
          <div class="slider-container">
            <input 
              type="range" 
              min="1" 
              max="10" 
              step="0.1" 
              v-model.number="edgeWidth" 
              @input="updateSkylineEffect">
            <span class="slider-value">{{ edgeWidth }}</span>
          </div>
        </div>
        
        <div class="control-group">
          <label>边缘强度:</label>
          <div class="slider-container">
            <input 
              type="range" 
              min="0.1" 
              max="2" 
              step="0.1" 
              v-model.number="edgeStrength" 
              @input="updateSkylineEffect">
            <span class="slider-value">{{ edgeStrength }}</span>
          </div>
        </div>
        
        <div class="control-group">
          <label>边缘颜色:</label>
          <div class="color-picker">
            <div 
              v-for="color in skylineColors" 
              :key="color.value"
              :class="['color-option', { active: edgeColor === color.value }]"
              :style="{ backgroundColor: color.value }"
              @click="selectColor(color.value)">
            </div>
            <div 
              class="color-option custom-color"
              :style="{ backgroundColor: customColor }"
              @click="showColorPicker = !showColorPicker">
              <span v-if="showColorPicker">×</span>
              <span v-else>+</span>
            </div>
          </div>
          
          <!-- 自定义颜色选择器 -->
          <div v-if="showColorPicker" class="custom-color-picker">
            <div class="color-sliders">
              <div class="color-slider">
                <span>红 (R):</span>
                <input 
                  type="range" 
                  min="0" 
                  max="255" 
                  v-model.number="customColorR" 
                  @input="updateCustomColor">
                <span>{{ customColorR }}</span>
              </div>
              <div class="color-slider">
                <span>绿 (G):</span>
                <input 
                  type="range" 
                  min="0" 
                  max="255" 
                  v-model.number="customColorG" 
                  @input="updateCustomColor">
                <span>{{ customColorG }}</span>
              </div>
              <div class="color-slider">
                <span>蓝 (B):</span>
                <input 
                  type="range" 
                  min="0" 
                  max="255" 
                  v-model.number="customColorB" 
                  @input="updateCustomColor">
                <span>{{ customColorB }}</span>
              </div>
            </div>
            <button class="apply-color-btn" @click="applyCustomColor">应用颜色</button>
          </div>
        </div>
        
        <div class="control-group">
          <label>深度检测阈值:</label>
          <div class="slider-container">
            <input 
              type="range" 
              min="0.0000001" 
              max="0.001" 
              step="0.0000001" 
              v-model.number="depthThreshold" 
              @input="updateSkylineEffect">
            <span class="slider-value">{{ depthThreshold.toExponential(7) }}</span>
          </div>
        </div>
      </div>
      
      <!-- 预设效果 -->
      <div class="presets-section" v-if="isEnabled">
        <div class="section-title">预设效果</div>
        <div class="preset-buttons">
          <button 
            v-for="preset in presets" 
            :key="preset.name"
            class="preset-btn"
            @click="applyPreset(preset)">
            {{ preset.name }}
          </button>
        </div>
      </div>
      
      <!-- 截图按钮 -->
      <div class="screenshot-section" v-if="isEnabled">
        <button class="screenshot-btn" @click="captureScreenshot">
          <i class="btn-icon">📷</i> 截取当前视图
        </button>
      </div>
      
      <!-- 帮助信息 -->
      <div class="help-section">
        <div class="help-toggle" @click="showHelp = !showHelp">
          <i class="help-icon">❓</i>
          <span>{{ showHelp ? '隐藏帮助' : '显示帮助' }}</span>
        </div>
        <div v-if="showHelp" class="help-content">
          <p>天际线分析可用于突出显示建筑物轮廓，帮助城市规划和景观分析。</p>
          <p>使用方法：</p>
          <ul>
            <li>启用天际线效果开关</li>
            <li>调整参数以获得理想效果</li>
            <li>可以尝试不同的预设方案</li>
            <li>满意后可截图保存</li>
          </ul>
        </div>
      </div>
    </div>
    
    <!-- 全屏加载状态 -->
    <LoadingSpinner 
      v-if="isProcessing" 
      overlay 
      text="天际线分析计算中，请稍候..." 
      spinnerStyle="rhombus"
    />
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import * as Cesium from 'cesium';
import LoadingSpinner from '@/views/demo/Cesium/components/common/LoadingSpinner.vue';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// 状态变量
const isEnabled = ref(false);
const statusMessage = ref('');
const edgeWidth = ref(2.0);
const edgeStrength = ref(1.0);
const edgeColor = ref('#FF4500');
const customColor = ref('#FF4500');
const customColorR = ref(255);
const customColorG = ref(69);
const customColorB = ref(0);
const depthThreshold = ref(0.000001);
const showColorPicker = ref(false);
const showHelp = ref(false);
const skylineEffect = ref(null);
const isProcessing = ref(false); // 添加处理状态变量

// 预设颜色选项
const skylineColors = [
  { value: '#FF4500' }, // 橙红色
  { value: '#00BFFF' }, // 深天蓝
  { value: '#FFD700' }, // 金色
  { value: '#32CD32' }, // 酸橙绿
  { value: '#FF1493' }, // 深粉色
  { value: '#9932CC' }  // 暗兰花紫
];

// 预设效果配置
const presets = [
  { 
    name: '经典橙红色',
    edgeWidth: 2.0,
    edgeStrength: 1.0,
    edgeColor: '#FF4500',
    depthThreshold: 0.000001
  },
  {
    name: '霓虹蓝',
    edgeWidth: 3.0,
    edgeStrength: 1.5,
    edgeColor: '#00BFFF',
    depthThreshold: 0.0000005
  },
  {
    name: '金色轮廓',
    edgeWidth: 1.5,
    edgeStrength: 0.8,
    edgeColor: '#FFD700',
    depthThreshold: 0.0000008
  },
  {
    name: '科技绿',
    edgeWidth: 1.8,
    edgeStrength: 1.2,
    edgeColor: '#32CD32',
    depthThreshold: 0.0000003
  }
];

// 更新自定义颜色
const updateCustomColor = () => {
  customColor.value = `rgb(${customColorR.value}, ${customColorG.value}, ${customColorB.value})`;
};

// 应用自定义颜色
const applyCustomColor = () => {
  edgeColor.value = customColor.value;
  showColorPicker.value = false;
  updateSkylineEffect();
};

// 选择预设颜色
const selectColor = (color) => {
  edgeColor.value = color;
  updateSkylineEffect();
  
  // 更新自定义颜色滑块
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  
  customColorR.value = r;
  customColorG.value = g;
  customColorB.value = b;
  customColor.value = color;
};

// 应用预设效果
const applyPreset = (preset) => {
  edgeWidth.value = preset.edgeWidth;
  edgeStrength.value = preset.edgeStrength;
  edgeColor.value = preset.edgeColor;
  depthThreshold.value = preset.depthThreshold;
  
  // 更新自定义颜色值
  const r = parseInt(preset.edgeColor.slice(1, 3), 16);
  const g = parseInt(preset.edgeColor.slice(3, 5), 16);
  const b = parseInt(preset.edgeColor.slice(5, 7), 16);
  
  customColorR.value = r;
  customColorG.value = g;
  customColorB.value = b;
  customColor.value = preset.edgeColor;
  
  updateSkylineEffect();
};

// 开关天际线效果
const toggleSkyline = async () => {
  isProcessing.value = true;
  
  try {
    isEnabled.value = !isEnabled.value;
    
    // 添加短暂延迟，确保加载动画有时间显示
    await new Promise(resolve => setTimeout(resolve, 50));
    
    if (isEnabled.value) {
      await createSkylineEffect();
      statusMessage.value = '天际线效果已启用';
    } else {
      removeSkylineEffect();
      statusMessage.value = '天际线效果已关闭';
    }
  } finally {
    isProcessing.value = false;
  }
};

// 创建天际线效果
const createSkylineEffect = async () => {
  // 检查是否已经存在天际线效果
  if (skylineEffect.value) {
    skylineEffect.value.enabled = true;
    return;
  }
  
  try {
    // 创建边缘检测后处理阶段
    const edgeDetection = Cesium.PostProcessStageLibrary.createEdgeDetectionStage();
    
    // 深度检测着色器 - 检测深度边界
    const depthThresholdValue = depthThreshold.value.toFixed(10);
    const depthDetectionFS = `
      uniform sampler2D colorTexture;
      uniform sampler2D depthTexture;
      in vec2 v_textureCoordinates;
      out vec4 fragColor;

      void main(void) {
        float depth = czm_readDepth(depthTexture, v_textureCoordinates);
        vec4 color = texture(colorTexture, v_textureCoordinates);
        if (depth < 1.0 - ${depthThresholdValue}) {
          fragColor = color;
        } else {
          fragColor = vec4(1.0, 0.0, 0.0, 1.0);
        }
      }
    `;
    
    // 创建深度检测阶段
    const depthDetectionStage = new Cesium.PostProcessStage({
      name: 'depth-detection',
      fragmentShader: depthDetectionFS,
      uniforms: {}
    });
    
    // 获取颜色RGB值并确保是浮点数
    const r = (parseInt(edgeColor.value.slice(1, 3), 16) / 255).toFixed(6);
    const g = (parseInt(edgeColor.value.slice(3, 5), 16) / 255).toFixed(6);
    const b = (parseInt(edgeColor.value.slice(5, 7), 16) / 255).toFixed(6);
    const colorMultiplier = 5.0;
    const edgeStrengthValue = edgeStrength.value.toFixed(6);
    
    // 混合颜色着色器 - 将边缘与原始图像混合
    const blendFS = `
      uniform sampler2D colorTexture;
      uniform sampler2D redTexture;
      uniform sampler2D silhouetteTexture;
      in vec2 v_textureCoordinates;
      out vec4 fragColor;

      void main(void) {
        vec4 redcolor = texture(redTexture, v_textureCoordinates);
        vec4 silhouetteColor = texture(silhouetteTexture, v_textureCoordinates);
        vec4 color = texture(colorTexture, v_textureCoordinates);
        if (redcolor.r == 1.0) {
          fragColor = mix(color, vec4(${r} * ${colorMultiplier}, ${g} * ${colorMultiplier}, ${b} * ${colorMultiplier}, 1.0), silhouetteColor.a * ${edgeStrengthValue});
        } else {
          fragColor = color;
        }
      }
    `;
    
    // 创建混合阶段
    const blendStage = new Cesium.PostProcessStage({
      name: 'blend-skyline',
      fragmentShader: blendFS,
      uniforms: {
        redTexture: depthDetectionStage.name,
        silhouetteTexture: edgeDetection.name
      }
    });
    
    // 设置边缘宽度
    edgeDetection.uniforms.width = edgeWidth.value;
    
    // 创建后处理组合
    skylineEffect.value = new Cesium.PostProcessStageComposite({
      stages: [edgeDetection, depthDetectionStage, blendStage],
      inputPreviousStageTexture: false,
      name: 'skyline-effect'
    });
    
    // 添加到场景的后处理阶段
    props.viewer.scene.postProcessStages.add(skylineEffect.value);
    
  } catch (error) {
    console.error('创建天际线效果失败:', error);
    statusMessage.value = '启用天际线效果失败: ' + error.message;
    isEnabled.value = false;
  }
};

// 移除天际线效果
const removeSkylineEffect = () => {
  if (skylineEffect.value) {
    skylineEffect.value.enabled = false;
  }
};

// 更新天际线效果参数
const updateSkylineEffect = async () => {
  if (!isEnabled.value || !skylineEffect.value) return;
  
  isProcessing.value = true;
  
  try {
    // 添加短暂延迟，确保加载动画有时间显示
    await new Promise(resolve => setTimeout(resolve, 50));
    
    // 移除旧的效果
    removeSkylineEffect();
    props.viewer.scene.postProcessStages.remove(skylineEffect.value);
    skylineEffect.value = null;
    
    // 创建新的效果
    createSkylineEffect();
    
    // 请求渲染更新
    props.viewer.scene.requestRender();
    
  } catch (error) {
    console.error('更新天际线效果失败:', error);
    statusMessage.value = '更新天际线效果失败: ' + error.message;
  } finally {
    isProcessing.value = false;
  }
};

// 截取当前视图
const captureScreenshot = () => {
  try {
    const canvas = props.viewer.scene.canvas;
    
    // 创建下载链接
    const link = document.createElement('a');
    link.download = `天际线分析_${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    
    // 将画布内容转换为blob URL
    canvas.toBlob(blob => {
      link.href = URL.createObjectURL(blob);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
      
      statusMessage.value = '截图已保存';
      setTimeout(() => {
        statusMessage.value = '';
      }, 3000);
    });
    
  } catch (error) {
    console.error('截图失败:', error);
    statusMessage.value = '截图失败: ' + error.message;
  }
};

// 清理资源
onBeforeUnmount(() => {
  if (skylineEffect.value) {
    props.viewer.scene.postProcessStages.remove(skylineEffect.value);
    skylineEffect.value = null;
  }
});
</script>

<style scoped>
.skyline-analysis {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 360px;
  max-width: 95vw;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  overflow: hidden;
  color: white;
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
  z-index: 1000;
  display: flex;
  flex-direction: column;
}

.panel-header {
  display: flex;
  align-items: center;
  padding: 15px;
  background-color: rgba(0, 0, 0, 0.2);
  cursor: move;
  user-select: none;
}

.drag-indicator {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  margin-right: 5px;
  letter-spacing: -2px;
}

.panel-title {
  flex: 1;
  font-size: 16px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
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
  margin-left: 5px;
  transition: color 0.2s;
}

.panel-close:hover {
  color: white;
}

.panel-content {
  padding: 15px;
  overflow-y: auto;
  max-height: calc(80vh - 60px);
}

.status-message {
  background-color: rgba(0, 0, 0, 0.2);
  padding: 10px;
  border-radius: 6px;
  text-align: center;
  margin-bottom: 15px;
  font-size: 14px;
  font-weight: 500;
  color: #7cffcb;
}

.control-section,
.settings-section,
.presets-section,
.screenshot-section,
.help-section {
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 10px;
  color: rgba(124, 255, 203, 0.9);
}

.control-group {
  margin-bottom: 12px;
}

.control-group:last-child {
  margin-bottom: 0;
}

.control-group label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.9);
}

.toggle-btn {
  width: 100%;
  padding: 10px 15px;
  background-color: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  color: white;
  font-size: 14px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s;
}

.toggle-btn.active {
  background-color: rgba(124, 255, 203, 0.3);
  border-color: rgba(124, 255, 203, 0.5);
}

.toggle-indicator {
  position: absolute;
  left: 2px;
  top: 50%;
  transform: translateY(-50%);
  width: 20px;
  height: 20px;
  background-color: white;
  border-radius: 50%;
  transition: left 0.3s ease;
}

.toggle-btn.active .toggle-indicator {
  left: calc(100% - 22px);
  background-color: #7cffcb;
}

.toggle-btn span {
  margin-left: 15px;
}

.slider-container {
  display: flex;
  align-items: center;
}

.slider-container input {
  flex: 1;
  -webkit-appearance: none;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.2);
  outline: none;
  margin-right: 10px;
}

.slider-container input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: rgba(124, 255, 203, 0.8);
  cursor: pointer;
}

.slider-value {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
  min-width: 40px;
  text-align: right;
}

.color-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 5px;
}

.color-option {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  border: 2px solid transparent;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.color-option:hover {
  transform: scale(1.1);
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.3);
}

.color-option.active {
  border-color: white;
  box-shadow: 0 0 8px rgba(255, 255, 255, 0.7);
}

.custom-color {
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  color: white;
  font-size: 16px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
}

.custom-color-picker {
  margin-top: 10px;
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  padding: 10px;
}

.color-sliders {
  margin-bottom: 10px;
}

.color-slider {
  display: flex;
  align-items: center;
  margin-bottom: 5px;
  font-size: 12px;
}

.color-slider span:first-child {
  width: 50px;
}

.color-slider input {
  flex: 1;
  margin: 0 10px;
  -webkit-appearance: none;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.2);
}

.color-slider input::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: white;
  cursor: pointer;
}

.apply-color-btn {
  width: 100%;
  padding: 6px;
  background-color: rgba(124, 255, 203, 0.3);
  border: 1px solid rgba(124, 255, 203, 0.5);
  border-radius: 4px;
  color: white;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s;
}

.apply-color-btn:hover {
  background-color: rgba(124, 255, 203, 0.5);
}

.preset-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.preset-btn {
  flex: 1;
  min-width: calc(50% - 8px);
  padding: 8px 12px;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.2s;
}

.preset-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.screenshot-btn {
  width: 100%;
  padding: 10px;
  background: linear-gradient(135deg, #4a6cfd, #2851f8);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s;
  display: flex;
  justify-content: center;
  align-items: center;
}

.screenshot-btn:hover {
  background: linear-gradient(135deg, #5a7cff, #3861ff);
  transform: translateY(-1px);
}

.btn-icon {
  margin-right: 5px;
  font-style: normal;
}

.help-toggle {
  display: flex;
  align-items: center;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.7);
  transition: color 0.2s;
}

.help-toggle:hover {
  color: white;
}

.help-icon {
  margin-right: 5px;
  font-style: normal;
}

.help-content {
  margin-top: 10px;
  font-size: 13px;
  line-height: 1.4;
  color: rgba(255, 255, 255, 0.8);
}

.help-content p {
  margin-bottom: 8px;
}

.help-content ul {
  margin: 0;
  padding-left: 20px;
}

.help-content li {
  margin-bottom: 4px;
}

@media (max-width: 500px) {
  .skyline-analysis {
    width: 90vw;
    left: 5vw;
    right: 5vw;
  }
}
</style>

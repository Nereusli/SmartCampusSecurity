<template>
  <div id="ui-env-checker" class="ui-env-checker" :class="{ 'open': isOpen }" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle" @click="toggleOpen">
      <i class="header-icon">🧪</i>
      <span class="header-title">环境检测</span>
      <span class="toggle-icon">{{ isOpen ? '▼' : '▲' }}</span>
    </div>

    <div v-if="isOpen" class="content">
      <div class="section">
        <div class="status-item">
          <span class="status-label">项目版本:</span>
          <span class="status-value">{{ packageInfo.version }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">运行模式:</span>
          <span class="status-value">{{ mode }}</span>
        </div>
      </div>
      
      <div class="section">
        <h3 class="section-title">
          <i class="section-icon">🌐</i>
          核心依赖
        </h3>
        <div class="status-item">
          <span class="status-label">
            <i class="dep-icon cesium-icon"></i>Cesium:
          </span>
          <span class="status-value">{{ dependencies.cesium }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">
            <i class="dep-icon vue-icon"></i>Vue:
          </span>
          <span class="status-value">{{ dependencies.vue }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">
            <i class="dep-icon tailwind-icon"></i>Tailwind CSS:
          </span>
          <span class="status-value">{{ dependencies.tailwind }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">
            <i class="dep-icon inspira-icon"></i>Inspira UI:
          </span>
          <span class="status-value">{{ dependencies.inspira }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">
            <i class="dep-icon vite-icon"></i>Vite:
          </span>
          <span class="status-value">{{ dependencies.vite }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">
            <i class="dep-icon turf-icon"></i>Turf.js:
          </span>
          <span class="status-value">{{ dependencies.turf }}</span>
          <span class="status-badge" :class="turfStatus.class">{{ turfStatus.text }}</span>
        </div>
      </div>
      
      <div class="section">
        <h3 class="section-title">
          <i class="section-icon">🧩</i>
          Turf.js 地理空间分析库
        </h3>
        <div class="status-grid">
          <div class="status-grid-item" 
               v-for="(status, name) in turfModules" 
               :key="name"
               :class="{ 'status-success': status.loaded, 'status-error': !status.loaded }">
            <i class="module-icon" :class="status.loaded ? 'check-icon' : 'error-icon'"></i>
            <span class="module-name">{{ name }}</span>
          </div>
        </div>

        <div v-if="turfTestResults.length > 0" class="turf-test-results">
          <h4 class="test-title">功能测试结果</h4>
          <div class="test-result-item" 
               v-for="(result, index) in turfTestResults" 
               :key="index"
               :class="{ 'test-success': result.success, 'test-error': !result.success }">
            <i class="test-icon" :class="result.success ? 'check-icon' : 'error-icon'"></i>
            <div class="test-content">
              <div class="test-name">{{ result.name }}</div>
              <div class="test-message">{{ result.message }}</div>
            </div>
          </div>
        </div>
        
        <button class="test-turf-btn" @click="testTurfFunctions">
          <i class="btn-icon">🔍</i>
          测试 Turf.js 功能
        </button>
      </div>
      
      <div class="section">
        <h3 class="section-title">
          <i class="section-icon">🎨</i>
          Tailwind CSS
        </h3>
        <div class="status-item">
          <span class="status-label">基础样式:</span>
          <span class="status-value" :class="{ 'success': tailwindBase, 'error': !tailwindBase }">
            {{ tailwindBase ? '✅ 已加载' : '❌ 未加载' }}
          </span>
        </div>
        <div class="status-item">
          <span class="status-label">组件样式:</span>
          <span class="status-value" :class="{ 'success': tailwindComponents, 'error': !tailwindComponents }">
            {{ tailwindComponents ? '✅ 已加载' : '❌ 未加载' }}
          </span>
        </div>
        <div class="status-item">
          <span class="status-label">工具样式:</span>
          <span class="status-value" :class="{ 'success': tailwindUtilities, 'error': !tailwindUtilities }">
            {{ tailwindUtilities ? '✅ 已加载' : '❌ 未加载' }}
          </span>
        </div>
      </div>
      
      <div class="section">
        <h3 class="section-title">
          <i class="section-icon">⚙️</i>
          Inspira UI 预设
        </h3>
        <div class="status-item">
          <span class="status-label">预设状态:</span>
          <span class="status-value" :class="{ 'success': inspiraPreset, 'error': !inspiraPreset }">
            {{ inspiraPreset ? '✅ 已加载' : '❌ 未加载' }}
          </span>
        </div>
      </div>
      
      <div class="section">
        <h3 class="section-title">
          <i class="section-icon">🛠️</i>
          工具函数
        </h3>
        <div class="status-item">
          <span class="status-label">cn() 函数:</span>
          <span class="status-value" :class="{ 'success': cnFunction, 'error': !cnFunction }">
            {{ cnFunction ? '✅ 可用' : '❌ 不可用' }}
          </span>
        </div>
      </div>
      
      <div class="section">
        <h3 class="section-title">
          <i class="section-icon">💻</i>
          运行环境
        </h3>
        <div class="status-item">
          <span class="status-label">浏览器:</span>
          <span class="status-value">{{ environment.browser }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">系统平台:</span>
          <span class="status-value">{{ environment.platform }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">当前分辨率:</span>
          <span class="status-value">{{ environment.resolution }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">语言:</span>
          <span class="status-value">{{ environment.language }}</span>
        </div>
      </div>
      
      <div class="section">
        <h3 class="section-title">
          <i class="section-icon">🎭</i>
          样式测试
        </h3>
        <p class="text-xs">xs 文本尺寸</p>
        <p class="text-sm">sm 文本尺寸</p>
        <p class="text-base">base 文本尺寸</p>
        <p class="text-lg">lg 文本尺寸</p>
        <p class="text-xl">xl 文本尺寸</p>
        
        <div class="flex gap-2 mt-4">
          <div class="w-8 h-8 bg-blue-500 rounded-md"></div>
          <div class="w-8 h-8 bg-green-500 rounded-md"></div>
          <div class="w-8 h-8 bg-red-500 rounded-md"></div>
          <div class="w-8 h-8 bg-yellow-500 rounded-md"></div>
        </div>
      </div>
      
      <div class="mt-4 flex justify-between">
        <button @click="copyConfigInfo" class="action-button copy-button">
          <i class="btn-icon">📋</i>
          复制配置信息
        </button>
        <button @click="generateReport" class="action-button report-button">
          <i class="btn-icon">📊</i>
          生成完整报告
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import { cn } from '../../utils/cn';
import * as Cesium from 'cesium';
import { version as vueVersion } from 'vue';
import { projectInfo, libraryStatus } from '../../utils/version-info';
import * as turf from '@turf/turf';

// 加载package.json信息
const packageInfo = ref({
  name: projectInfo.name,
  version: projectInfo.version
});

// 运行模式
const mode = import.meta.env.MODE || 'development';

// 依赖版本信息
const dependencies = ref({
  cesium: Cesium.VERSION || '未知',
  vue: vueVersion || '未知',
  tailwind: projectInfo.dependencies.tailwind,
  inspira: projectInfo.dependencies.inspira,
  vite: projectInfo.dependencies.vite,
  turf: projectInfo.dependencies.turf
});

// 环境信息
const environment = ref({
  browser: '加载中...',
  platform: '加载中...',
  resolution: '加载中...',
  language: '加载中...'
});

// UI检查状态
const isOpen = ref(false);
const tailwindBase = ref(false);
const tailwindComponents = ref(false);
const tailwindUtilities = ref(false);
const inspiraPreset = ref(false);
const cnFunction = ref(false);

// Turf.js 检测结果
const turfLoaded = ref(false);
const turfTestResults = ref([]);
const turfModules = ref({
  '距离计算': { loaded: false },
  '缓冲区分析': { loaded: false },
  '多边形处理': { loaded: false },
  '点集操作': { loaded: false },
  '坐标变换': { loaded: false },
  '空间关系': { loaded: false },
});

// Turf.js 状态计算
const turfStatus = computed(() => {
  const loadedCount = Object.values(turfModules.value).filter(m => m.loaded).length;
  const totalCount = Object.keys(turfModules.value).length;
  
  if (loadedCount === 0) {
    return { text: '未加载', class: 'status-error' };
  } else if (loadedCount < totalCount) {
    return { text: '部分可用', class: 'status-warning' };
  } else {
    return { text: '正常', class: 'status-success' };
  }
});

const toggleOpen = () => {
  isOpen.value = !isOpen.value;
};

// 检测浏览器和系统环境
const detectEnvironment = () => {
  const ua = navigator.userAgent;
  let browserInfo = 'Unknown Browser';
  
  if (ua.includes('Chrome')) browserInfo = 'Chrome';
  else if (ua.includes('Firefox')) browserInfo = 'Firefox';
  else if (ua.includes('Safari') && !ua.includes('Chrome')) browserInfo = 'Safari';
  else if (ua.includes('Edge')) browserInfo = 'Microsoft Edge';
  else if (ua.includes('MSIE') || ua.includes('Trident/')) browserInfo = 'Internet Explorer';
  
  // 添加版本信息
  const matches = ua.match(/(Chrome|Firefox|Safari|Edge|MSIE|Trident)\/?(\S+)/);
  if (matches && matches[2]) {
    browserInfo += ` ${matches[2]}`;
  }
  
  let platformInfo = 'Unknown OS';
  if (ua.includes('Windows')) platformInfo = 'Windows';
  else if (ua.includes('Mac')) platformInfo = 'macOS';
  else if (ua.includes('Linux')) platformInfo = 'Linux';
  else if (ua.includes('Android')) platformInfo = 'Android';
  else if (ua.includes('iOS')) platformInfo = 'iOS';
  
  environment.value = {
    browser: browserInfo,
    platform: platformInfo,
    resolution: `${window.innerWidth}x${window.innerHeight}`,
    language: navigator.language || 'unknown'
  };
};

// 测试Turf.js功能
const testTurfFunctions = () => {
  turfTestResults.value = [];
  
  try {
    // 测试距离计算
    const point1 = turf.point([114.3, 30.5]);
    const point2 = turf.point([114.4, 30.6]);
    const distance = turf.distance(point1, point2);
    
    turfModules.value['距离计算'].loaded = true;
    turfTestResults.value.push({
      name: '距离计算',
      success: true,
      message: `两点之间距离: ${distance.toFixed(2)} 公里`
    });
    
    // 测试缓冲区分析
    try {
      const buffered = turf.buffer(point1, 5, { units: 'kilometers' });
      turfModules.value['缓冲区分析'].loaded = true;
      turfTestResults.value.push({
        name: '缓冲区分析',
        success: true,
        message: `创建了半径为5公里的缓冲区`
      });
    } catch (e) {
      turfTestResults.value.push({
        name: '缓冲区分析',
        success: false,
        message: `缓冲区创建失败: ${e.message}`
      });
    }
    
    // 测试多边形处理
    try {
      const polygon = turf.polygon([[
        [114.3, 30.5],
        [114.4, 30.5],
        [114.4, 30.6],
        [114.3, 30.6],
        [114.3, 30.5]
      ]]);
      const area = turf.area(polygon);
      turfModules.value['多边形处理'].loaded = true;
      turfTestResults.value.push({
        name: '多边形处理',
        success: true,
        message: `多边形面积: ${(area / 1000000).toFixed(2)} 平方公里`
      });
    } catch (e) {
      turfTestResults.value.push({
        name: '多边形处理',
        success: false,
        message: `多边形计算失败: ${e.message}`
      });
    }
    
    // 测试点集操作
    try {
      const points = turf.randomPoint(5, { bbox: [114.3, 30.5, 114.4, 30.6] });
      turfModules.value['点集操作'].loaded = true;
      turfTestResults.value.push({
        name: '点集操作',
        success: true,
        message: `成功生成 ${points.features.length} 个随机点`
      });
    } catch (e) {
      turfTestResults.value.push({
        name: '点集操作',
        success: false,
        message: `点集生成失败: ${e.message}`
      });
    }
    
    // 测试坐标变换
    try {
      const transformed = turf.transformTranslate(point1, 10, 45, { units: 'kilometers' });
      turfModules.value['坐标变换'].loaded = true;
      turfTestResults.value.push({
        name: '坐标变换',
        success: true,
        message: `点位成功平移10公里`
      });
    } catch (e) {
      turfTestResults.value.push({
        name: '坐标变换',
        success: false,
        message: `坐标变换失败: ${e.message}`
      });
    }
    
    // 测试空间关系
    try {
      const polygon = turf.polygon([[
        [114.3, 30.5],
        [114.4, 30.5],
        [114.4, 30.6],
        [114.3, 30.6],
        [114.3, 30.5]
      ]]);
      const point = turf.point([114.35, 30.55]);
      const isInside = turf.booleanPointInPolygon(point, polygon);
      turfModules.value['空间关系'].loaded = true;
      turfTestResults.value.push({
        name: '空间关系',
        success: true,
        message: `点${isInside ? '在' : '不在'}多边形内部`
      });
    } catch (e) {
      turfTestResults.value.push({
        name: '空间关系',
        success: false,
        message: `空间关系检测失败: ${e.message}`
      });
    }
    
    // 更新整体状态
    turfLoaded.value = true;
    
  } catch (error) {
    turfLoaded.value = false;
    console.error('Turf.js 功能测试失败:', error);
    turfTestResults.value.push({
      name: 'Turf.js加载',
      success: false,
      message: `Turf.js库加载失败: ${error.message}`
    });
  }
};

// 复制配置信息到剪贴板
const copyConfigInfo = () => {
  const configInfo = {
    project: packageInfo.value,
    environment: environment.value,
    dependencies: dependencies.value,
    turf: {
      loaded: turfLoaded.value,
      modules: Object.entries(turfModules.value).map(([name, status]) => {
        return `${name}: ${status.loaded ? '可用' : '不可用'}`;
      }).join('\n')
    }
  };
  
  try {
    navigator.clipboard.writeText(JSON.stringify(configInfo, null, 2));
    alert('配置信息已复制到剪贴板');
  } catch (e) {
    console.error('无法复制到剪贴板', e);
    alert('复制失败，请检查浏览器权限');
  }
};

// 生成完整报告
const generateReport = () => {
  // 这里可以实现更详细的报告生成逻辑
  const reportData = {
    timestamp: new Date().toISOString(),
    project: packageInfo.value,
    environment: environment.value,
    dependencies: dependencies.value,
    tailwind: {
      base: tailwindBase.value,
      components: tailwindComponents.value,
      utilities: tailwindUtilities.value
    },
    inspira: {
      preset: inspiraPreset.value
    },
    turf: {
      version: dependencies.value.turf,
      loaded: turfLoaded.value,
      modules: turfModules.value,
      testResults: turfTestResults.value
    }
  };
  
  const reportBlob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(reportBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `env-report-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

onMounted(() => {
  checkEnvironment();
  detectEnvironment();
  checkTurfJS();
});

// 检查环境
const checkEnvironment = () => {
  // 检查Tailwind CSS是否正确加载
  const styles = document.styleSheets;
  let tailwindFound = false;
  
  for (let i = 0; i < styles.length; i++) {     
    try {
      const cssRules = styles[i].cssRules || styles[i].rules;
      if (cssRules) {
        for (let j = 0; j < cssRules.length; j++) {
          const cssText = cssRules[j].cssText || '';          
          
          // 检查Tailwind基础样式
          if (cssText.includes('--tw-') || cssText.includes('tailwind')) {
            tailwindFound = true;
            tailwindBase.value = true;
          }
          
          // 检查组件样式
          if (cssText.includes('container') && cssText.includes('margin-left') && cssText.includes('margin-right')) {
            tailwindComponents.value = true;
          }
          
          // 检查工具样式
          if ((cssText.includes('.bg-') || cssText.includes('.text-')) && cssText.includes('--tw-')) {
            tailwindUtilities.value = true;
          }
        }
      }
    } catch (e) {
      // 跳过跨域样式表
      continue;
    }
  }
  
  // 检查Inspira预设
  // 这里我们间接检测，如果Tailwind加载了且cn函数可用，我们假设预设也加载了
  if (tailwindFound) {
    inspiraPreset.value = true;
  }
  
  // 检查cn函数
  try {
    if (typeof cn === 'function') {
      const testResult = cn('test', { 'conditional-class': true });
      if (testResult === 'test conditional-class') {
        cnFunction.value = true;
      }
    }
  } catch (e) {
    cnFunction.value = false;
  }
};

// 检查Turf.js是否可用
const checkTurfJS = () => {
  try {
    if (turf && typeof turf === 'object') {
      turfLoaded.value = true;
      
      // 检查核心模块
      if (turf.distance) turfModules.value['距离计算'].loaded = true;
      if (turf.buffer) turfModules.value['缓冲区分析'].loaded = true;
      if (turf.polygon && turf.area) turfModules.value['多边形处理'].loaded = true;
      if (turf.randomPoint) turfModules.value['点集操作'].loaded = true;
      if (turf.transformTranslate) turfModules.value['坐标变换'].loaded = true;
      if (turf.booleanPointInPolygon) turfModules.value['空间关系'].loaded = true;
    }
  } catch (e) {
    console.error('Turf.js检测失败:', e);
    turfLoaded.value = false;
  }
};
</script>

<style scoped>
.ui-env-checker {
  position: absolute;
  bottom: 90px;
  right: 10px;
  background: linear-gradient(135deg, rgba(32, 32, 46, 0.95), rgba(25, 25, 38, 0.9));
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);
  color: white;
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
  z-index: 1000;
  border: 1px solid rgba(255, 255, 255, 0.1);
  max-height: 80vh;
  overflow: hidden;
  backdrop-filter: blur(10px);
  transition: all 0.3s ease;
  width: auto;
}

.ui-env-checker.open {
  max-height: 80vh;
  overflow-y: auto;
}

.panel-header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  cursor: pointer;
  user-select: none;
  background: linear-gradient(90deg, rgba(42, 42, 64, 0.9), rgba(48, 48, 74, 0.9));
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  border-top-left-radius: 12px;
  border-top-right-radius: 12px;
}

.header-icon {
  margin-right: 8px;
  font-size: 16px;
}

.header-title {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.5px;
}

.toggle-icon {
  font-size: 10px;
  opacity: 0.7;
}

.content {
  padding: 16px;
  width: 450px;
  max-width: 90vw;
}

.section {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 16px;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.section-title {
  display: flex;
  align-items: center;
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 12px;
  color: #7cffcb;
  letter-spacing: 0.5px;
}

.section-icon {
  margin-right: 8px;
  font-style: normal;
}

.status-item {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
  font-size: 12px;
}

.status-label {
  flex: 0 0 120px;
  color: rgba(255, 255, 255, 0.7);
  display: flex;
  align-items: center;
}

.status-value {
  flex: 1;
  color: white;
}

.success {
  color: #4ade80;
}

.error {
  color: #f87171;
}

.status-badge {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 10px;
  margin-left: 8px;
  font-weight: 500;
}

.status-success {
  background-color: rgba(74, 222, 128, 0.2);
  color: #4ade80;
}

.status-warning {
  background-color: rgba(250, 204, 21, 0.2);
  color: #facc15;
}

.status-error {
  background-color: rgba(248, 113, 113, 0.2);
  color: #f87171;
}

/* 依赖图标样式 */
.dep-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
  margin-right: 6px;
  background-size: contain;
  background-position: center;
  background-repeat: no-repeat;
}

.cesium-icon {
  background-image: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iIzJGQjdGRiI+PHBhdGggZD0iTTEyIDJDNi41IDIgMiA2LjUgMiAxMnM0LjUgMTAgMTAgMTAgMTAtNC41IDEwLTEwUzE3LjUgMiAxMiAyek0xMiAyMGMtNC40IDAtOC0zLjYtOC04czMuNi04IDgtOCA4IDMuNiA4IDgtMy42IDgtOCA4eiIvPjwvc3ZnPg==');
}

.vue-icon {
  background-image: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iIzQxQjg4MyI+PHBhdGggZD0iTTI0LDEuNjFIMTQuMDZMMTIsMi40NUw5Ljk0LDEuNjFIMEwxMiwxMi45TDI0LDEuNjFaTTEyLDE3LDBMMy40LDYuNTFIMYAyFsySIyNUw5LjBKVzguOUwxMiwxMi45TDE0LjU0LDkuMjZMMTgsMy43N0gxNi4yTDEyLDEwLjI5TDcuOCwzLjc3SDUuMkwxMiwxNC4xMkwxOCw2LjUxSDIwLjZMMTIsMTdaIi8+PC9zdmc+');
}

.tailwind-icon {
  background-image: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iIzA2QjZENCI+PHBhdGggZD0iTTEyLjAwMSw0LjhjLTMuMiwwLTUuMiwxLjYtNiw0LjhjMS4yLTEuNiwyLjYtMi4yLDQuMi0xLjhjMC45MSwwLjIyLDEuNTYsMC44NiwyLjI4LDEuNTdDMTMuNjYsMTAuNjMsMTUuMDcsMTIsMTgsMTJjMy4yLDAsNS4yLTEuNiw2LTQuOGMtMS4yLDEuNi0yLjYsMi4yLTQuMiwxLjhjLTAuOTEtMC4yMi0xLjU2LTAuODYtMi4yOC0xLjU3QzE2LjM0LDYuMTcsMTQuOTMsNC44LDEyLjAwMSw0Ljh6TTYsMTJjLTMuMiwwLTUuMiwxLjYtNiw0LjhjMS4yLTEuNiwyLjYtMi4yLDQuMi0xLjhjMC45LDAuMjIsMS41NiwwLjg2LDIuMjgsMS41N0M3LjY2LDE3LjgzLDkuMDcsMTkuMiwxMiwxMjlzNS4yLTEuNiw2LTQuOGMtMS4yLDEuNi0yLjYsMi4yLTQuMiwxLjhjLTAuOTEtMC4yMi0xLjU2LTAuODYtMi4yOC0xLjU3QzEwLjM0LDEzLjM3LDguOTMsMTIsNiwxMnoiLz48L3N2Zz4=');
}

.inspira-icon {
  background-image: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iIzhCNUNGRiI+PHBhdGggZD0iTTEyLDJBMTAsMTAgMCAxLDEgMiwxMkExMC4wMSwxMC4wMSAwIDAsMSAxMiwyTTEyLDRDNy41OCw0IDQsNy41OCA0LDEyQzQsMTYuNDIgNy41OCwyMCAxMiwyMEMxNi40MiwyMCAyMCwxNi40MiAyMCwxMkMyMCw3LjU4IDE2LjQyIDQgMTIgNE0xMC45Nyw1LjFjLTAuMDksMS43NCAwLjE4LDMuMjYgMC44MSw0LjU1IDAuNjMsMS4zIDEuMzMsMS42OSwxLjE4LDMuNjEgMC4zNCwwLjA5IDAuNjYsMC4zNSAwLjk3LDAuODJDMTUuMzMsMTEuOCAxMy44OCw5LjU1IDEyLjg0LDguNiAxMi4xOSw3Ljk3IDEyLjEsNi41OSAxMi40NCw2LjA3IDE4LjEzLDggMTcuMSwxNS41IDE0LjIsMTcuNzEgMTQuMjcsMTYuMTUgMTMuNjksMTQuNzUgMTIuODIsMTIuOUMxMiwxMS4zNCAxMC45NSw5LjIgMTIuNSw3LjE5IDExLjIyLDYuNTUgMTAuMDQsNS44OSAxMC45Nyw1LjFNOC4zNiw4LjJDOC4xOCw4LjIgOCw4LjI0IDcuODIsOC4zIDYuNDMsOS4yOCA2LjMxLDEyLjk1IDguMDMsMTQuODggOC41NCwxMy43IDkuMTUsMTEuODUgMTAuMjMsMTAuMzIgOS4zNyw5LjU1IDguNzMsOC4yIDguMzYsOC4yWiIvPjwvc3ZnPg==');
}

.vite-icon {
  background-image: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI0ZGQTBFQiI+PHBhdGggZD0iTTguMjgsMTkuOEMzLjcsMTkuODMsMC40NCwxOC4yNywwLjQzLDE0LjMxczMuMzUtNi4yOSw3LjQ1LTYuMzJhMTUuNDEsMTUuNDEsMCwwLDEsNC4yNS4zN2wxLjA3LTIuMTYsMi42OSw1TDExLDEzLjM3bDEuMTUtMi4yMmEyLjczLDIuNzMsMCwwLDAtLjItMC4xN0MxMSwxMC43OCw4LjQ1LDEwLjcyLDUuODQsMTIuMjVjLTEuNzIsMS0yLjQsMi41Ni0yLjQsMy45NHMwLjYzLDIuOTIsMy4xMiwyLjkyYzEuMTgsMCwxLjctMC4yMiwzLjE4LTAuOTVMMTAuMjgsMTlDOS44MSwxOS4zNyw4LjkxLDE5LjgxLDguMjgsMTkuOFptMTQuNDQtNi4yMWEyLDIsMCwwLDAtLjgxLTEuNjNDMjAuODgsMTEuMTUsMTkuNjMsMTAuODYsMTgsMTAuODZIMTcuNnYtMC43NGEzLjI2LDMuMjYsMCwwLDEsMi42MS0zLjJoMC41NkwyMC4zNiw1LjVIMjAuMzFjLTIuOTIsMC00LjE4LDIuMTUtNC4xOCw0LjQ2djAuOTFIMTUuNjd2MS41NWgwLjQ2djYuNzVoMS40NnYtNi43NUgxN0gxOGMxLjg4LDAsMi4zLDAuMjIsMi4zLDEuMTZ2NS41OWgxLjVWMTcuMTZjMC0wLjIzLDAtMC40LDAtMC41OGgwQTIuMjgsMi4yOCwwLDAsMCwyMi44LDE1Ljc2VjE0Ljg5QTMuMjcsMy4yNywwLDAsMCwyMi43MywxMy41OVoiLz48L3N2Zz4=');
}

.turf-icon {
  background-image: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iIzYwQTVGQSI+PHBhdGggZD0iTTEyLDExLjVBMi41LDIuNSAwIDAsMSA5LjUsOSAyLjUsMi41IDAgMCwxIDEyLDYuNSAyLjUsMi41IDAgMCwxIDE0LjUsOSAyLjUsMi41IDAgMCwxIDEyLDExLjVNMTIsNDEuNUMxNS41OCwxLjUgMTIuOSwxLjUgMTQsMi42MSAyLjUgMTcuMywyLjUgMjAsMi41IDIwLDQuNSAyMCw2LjUgMTkuNSw4LjE1QTEwLjM1LDEwLjM1IDAgMCwwIDEyLDEzQ3gsMTMuNSAyMCwyMi41IDEyLDIyLjVaIi8+PC9zdmc+');
}

/* Turf.js模块展示 */
.status-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 12px;
}

.status-grid-item {
  display: flex;
  align-items: center;
  padding: 8px;
  font-size: 12px;
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  border: 1px solid transparent;
}

.status-grid-item.status-success {
  background-color: rgba(74, 222, 128, 0.1);
  border-color: rgba(74, 222, 128, 0.3);
}

.status-grid-item.status-error {
  background-color: rgba(248, 113, 113, 0.1);
  border-color: rgba(248, 113, 113, 0.3);
}

.module-icon {
  margin-right: 6px;
  font-size: 14px;
}

.check-icon::before {
  content: '✓';
  color: #4ade80;
}

.error-icon::before {
  content: '×';
  color: #f87171;
}

.module-name {
  font-size: 11px;
}

/* 测试结果样式 */
.turf-test-results {
  margin-top: 12px;
  margin-bottom: 12px;
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  padding: 8px;
}

.test-title {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 8px;
  color: rgba(255, 255, 255, 0.8);
}

.test-result-item {
  display: flex;
  padding: 8px;
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  margin-bottom: 6px;
  font-size: 11px;
}

.test-result-item:last-child {
  margin-bottom: 0;
}

.test-result-item.test-success {
  background-color: rgba(74, 222, 128, 0.1);
}

.test-result-item.test-error {
  background-color: rgba(248, 113, 113, 0.1);
}

.test-icon {
  margin-right: 8px;
  font-size: 14px;
  line-height: 1;
}

.test-content {
  flex: 1;
}

.test-name {
  font-weight: 500;
  margin-bottom: 2px;
}

.test-message {
  color: rgba(255, 255, 255, 0.7);
  font-size: 10px;
}

/* 操作按钮 */
.test-turf-btn {
  width: 100%;
  background-color: rgba(96, 165, 250, 0.2);
  color: #60a5fa;
  border: 1px solid rgba(96, 165, 250, 0.4);
  border-radius: 6px;
  padding: 8px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.test-turf-btn:hover {
  background-color: rgba(96, 165, 250, 0.3);
}

.btn-icon {
  margin-right: 6px;
  font-style: normal;
}

.action-button {
  flex: 0 0 48%;
  background-color: rgba(255, 255, 255, 0.1);
  color: white;
  border: none;
  border-radius: 6px;
  padding: 8px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.copy-button {
  background-color: rgba(79, 70, 229, 0.2);
  color: #818cf8;
}

.copy-button:hover {
  background-color: rgba(79, 70, 229, 0.3);
}

.report-button {
  background-color: rgba(168, 85, 247, 0.2);
  color: #c084fc;
}

.report-button:hover {
  background-color: rgba(168, 85, 247, 0.3);
}
</style>
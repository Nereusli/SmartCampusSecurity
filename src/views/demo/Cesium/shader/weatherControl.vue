<template>
  <div id="weather-control-panel" class="weather-control-panel" v-draggable="{ handle: '.panel-header' }">
    <div class="panel-header drag-handle">
      <div class="drag-indicator">::::</div>
      <div class="panel-title">
        <i class="title-icon">🌦️</i> 天气效果控制
      </div>
      <button class="panel-close" @click="$emit('close')">×</button>
    </div>
    
    <div class="panel-content">
      <div class="status-message" v-if="statusMessage">
        {{ statusMessage }}
      </div>
      
      <!-- 天气效果组件 -->
      <WeatherEffects :viewer="viewer" />
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import WeatherEffects from './WeatherEffects.vue';

const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['close']);

// 状态变量
const statusMessage = ref('');

</script>

<style scoped>
.weather-control-panel {
  position: absolute;
  top: 70px;
  right: 10px;
  width: 360px;
  max-width: 95vw;
  background: linear-gradient(135deg, rgba(30, 31, 48, 0.94), rgba(25, 26, 38, 0.92));
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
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

@media (max-width: 500px) {
  .weather-control-panel {
    width: 90vw;
    left: 5vw;
    right: 5vw;
  }
}
</style>
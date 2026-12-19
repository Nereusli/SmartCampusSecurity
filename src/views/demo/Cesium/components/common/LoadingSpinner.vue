<template>
  <div :class="['loading-spinner', { 'overlay-spinner': overlay }]">
    <!-- 圆形加载动画 -->
    <div v-if="spinnerStyle === 'circle'" class="circle-spinner">
      <div class="circle"></div>
    </div>
    
    <!-- 点状加载动画 -->
    <div v-else-if="spinnerStyle === 'dots'" class="dots-spinner">
      <div class="dot dot1"></div>
      <div class="dot dot2"></div>
      <div class="dot dot3"></div>
    </div>
    
    <!-- 菱形加载动画 -->
    <div v-else-if="spinnerStyle === 'rhombus'" class="rhombus-spinner">
      <div class="rhombus"></div>
      <div class="rhombus"></div>
      <div class="rhombus"></div>
      <div class="rhombus"></div>
    </div>
    
    <!-- 方块交换加载动画 -->
    <div v-else-if="spinnerStyle === 'squares'" class="swapping-squares-spinner" :style="{ width: `${size}px`, height: `${size}px` }">
      <div class="square"></div>
      <div class="square"></div>
      <div class="square"></div>
      <div class="square"></div>
    </div>
    
    <!-- 轨道加载动画 -->
    <div v-else-if="spinnerStyle === 'orbit'" class="orbit-spinner">
      <div class="orbit"></div>
      <div class="orbit"></div>
      <div class="orbit"></div>
    </div>
    
    <div v-if="text" class="spinner-text">{{ text }}</div>
  </div>
</template>

<script setup>
defineProps({
  size: {
    type: [Number, String],
    default: 40
  },
  color: {
    type: String,
    default: '#7cffcb'
  },
  text: {
    type: String,
    default: '加载中...'
  },
  overlay: {
    type: Boolean,
    default: false
  },
  spinnerStyle: {
    type: String,
    default: 'circle', // circle, dots, rhombus, squares, orbit
    validator: (value) => ['circle', 'dots', 'rhombus', 'squares', 'orbit'].includes(value)
  }
});
</script>

<style scoped>
.loading-spinner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.overlay-spinner {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.6);
  z-index: 9999;
  backdrop-filter: blur(5px);
}

.spinner-text {
  margin-top: 15px;
  color: v-bind('color');
  font-size: 14px;
  font-weight: 500;
}

/* 圆形加载动画 */
.circle-spinner {
  width: v-bind('`${size}px`');
  height: v-bind('`${size}px`');
  display: flex;
  justify-content: center;
  align-items: center;
}

.circle {
  width: 100%;
  height: 100%;
  border: 4px solid rgba(255, 255, 255, 0.1);
  border-radius: 50%;
  border-top-color: v-bind('color');
  animation: spin 1s ease-in-out infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* 点状加载动画 */
.dots-spinner {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  width: v-bind('`${size}px`');
  height: v-bind('`${size}px`');
}

.dot {
  width: calc(v-bind('size') / 5);
  height: calc(v-bind('size') / 5);
  background-color: v-bind('color');
  border-radius: 50%;
  display: inline-block;
  animation: bounce 1.4s infinite ease-in-out both;
}

.dot1 {
  animation-delay: -0.32s;
}

.dot2 {
  animation-delay: -0.16s;
}

@keyframes bounce {
  0%, 80%, 100% { 
    transform: scale(0);
  } 40% { 
    transform: scale(1.0);
  }
}

/* 菱形加载动画 */
.rhombus-spinner {
  width: v-bind('`${size}px`');
  height: v-bind('`${size}px`');
  position: relative;
  transform: rotateZ(45deg);
  display: flex;
  justify-content: center;
  align-items: center;
}

.rhombus {
  position: absolute;
  width: 30%;
  height: 30%;
  background-color: v-bind('color');
  border-radius: 2px;
  animation: rhombusAnim 2s infinite linear both;
}

.rhombus:nth-child(1) {
  top: 0;
  left: 0;
  animation-delay: -1.5s;
}

.rhombus:nth-child(2) {
  top: 0;
  right: 0;
  animation-delay: -1.0s;
}

.rhombus:nth-child(3) {
  bottom: 0;
  right: 0;
  animation-delay: -0.5s;
}

.rhombus:nth-child(4) {
  bottom: 0;
  left: 0;
  animation-delay: 0s;
}

@keyframes rhombusAnim {
  0%, 80%, 100% {
    transform: scale(0);
    opacity: 0;
  }
  40% {
    transform: scale(1);
    opacity: 1;
  }
}

/* 方块交换加载动画 */
.swapping-squares-spinner, .swapping-squares-spinner * {
  box-sizing: border-box;
}

.swapping-squares-spinner {
  position: relative;
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
}

.swapping-squares-spinner .square {
  height: calc(v-bind('size') * 0.25 / 1.3);
  width: calc(v-bind('size') * 0.25 / 1.3);
  animation-duration: 1000ms;
  border: calc(v-bind('size') * 0.04 / 1.3) solid v-bind('color');
  margin-right: auto;
  margin-left: auto;
  position: absolute;
  animation-iteration-count: infinite;
}

.swapping-squares-spinner .square:nth-child(1) {
  animation-name: swapping-squares-animation-child-1;
  animation-delay: 500ms;
}

.swapping-squares-spinner .square:nth-child(2) {
  animation-name: swapping-squares-animation-child-2;
  animation-delay: 0ms;
}

.swapping-squares-spinner .square:nth-child(3) {
  animation-name: swapping-squares-animation-child-3;
  animation-delay: 500ms;
}

.swapping-squares-spinner .square:nth-child(4) {
  animation-name: swapping-squares-animation-child-4;
  animation-delay: 0ms;
}

@keyframes swapping-squares-animation-child-1 {
  50% {
    transform: translate(150%, 150%) scale(2, 2);
  }
}

@keyframes swapping-squares-animation-child-2 {
  50% {
    transform: translate(-150%, 150%) scale(2, 2);
  }
}

@keyframes swapping-squares-animation-child-3 {
  50% {
    transform: translate(-150%, -150%) scale(2, 2);
  }
}

@keyframes swapping-squares-animation-child-4 {
  50% {
    transform: translate(150%, -150%) scale(2, 2);
  }
}

/* 轨道加载动画 */
.orbit-spinner, .orbit-spinner * {
  box-sizing: border-box;
}

.orbit-spinner {
  height: 55px;
  width: 55px;
  border-radius: 50%;
  perspective: 800px;
}

.orbit-spinner .orbit {
  position: absolute;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.orbit-spinner .orbit:nth-child(1) {
  left: 0%;
  top: 0%;
  animation: orbit-spinner-orbit-one-animation 1200ms linear infinite;
  border-bottom: 3px solid v-bind('color');
}

.orbit-spinner .orbit:nth-child(2) {
  right: 0%;
  top: 0%;
  animation: orbit-spinner-orbit-two-animation 1200ms linear infinite;
  border-right: 3px solid v-bind('color');
}

.orbit-spinner .orbit:nth-child(3) {
  right: 0%;
  bottom: 0%;
  animation: orbit-spinner-orbit-three-animation 1200ms linear infinite;
  border-top: 3px solid v-bind('color');
}

@keyframes orbit-spinner-orbit-one-animation {
  0% {
    transform: rotateX(35deg) rotateY(-45deg) rotateZ(0deg);
  }
  100% {
    transform: rotateX(35deg) rotateY(-45deg) rotateZ(360deg);
  }
}

@keyframes orbit-spinner-orbit-two-animation {
  0% {
    transform: rotateX(50deg) rotateY(10deg) rotateZ(0deg);
  }
  100% {
    transform: rotateX(50deg) rotateY(10deg) rotateZ(360deg);
  }
}

@keyframes orbit-spinner-orbit-three-animation {
  0% {
    transform: rotateX(35deg) rotateY(55deg) rotateZ(0deg);
  }
  100% {
    transform: rotateX(35deg) rotateY(55deg) rotateZ(360deg);
  }
}
</style>

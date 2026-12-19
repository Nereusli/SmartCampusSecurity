<template>
  <div
    class="atom-spinner"
    :style="spinnerStyle">
    <div class="spinner-inner">
      <div
        class="spinner-line"
        v-for="line in lines"
        :key="line"
        :style="lineStyle"
      />
      <div class="spinner-circle" :style="circleStyle">
        &#9679;
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

// 组件属性定义
const props = defineProps({
  animationDuration: {
    type: Number,
    default: 1000
  },
  size: {
    type: Number,
    default: 60
  },
  color: {
    type: String,
    default: '#7cffcb'
  }
});

// 计算属性
const spinnerStyle = computed(() => {
  return {
    height: `${props.size}px`,
    width: `${props.size}px`
  }
});

const circleStyle = computed(() => {
  return {
    color: props.color,
    fontSize: `${props.size * 0.24}px`
  }
});

const lineStyle = computed(() => {
  return {
    borderLeftWidth: `${props.size / 25}px`,
    borderTopWidth: `${props.size / 25}px`,
    borderLeftColor: props.color,
    animationDuration: `${props.animationDuration}ms`
  }
});

const lines = computed(() => [1, 2, 3]);
</script>

<style scoped>
.atom-spinner {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.atom-spinner .spinner-inner {
  position: relative;
  display: block;
  height: 100%;
  width: 100%;
}

.atom-spinner .spinner-circle {
  display: block;
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.atom-spinner .spinner-line {
  position: absolute;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border-left-style: solid;
  border-top-style: solid;
  border-top-color: transparent;
}

.atom-spinner .spinner-line:nth-child(1) {
  animation: atom-spinner-animation-1 linear infinite;
  transform: rotateZ(120deg) rotateX(66deg) rotateZ(0deg);
}

.atom-spinner .spinner-line:nth-child(2) {
  animation: atom-spinner-animation-2 linear infinite;
  transform: rotateZ(240deg) rotateX(66deg) rotateZ(0deg);
}

.atom-spinner .spinner-line:nth-child(3) {
  animation: atom-spinner-animation-3 linear infinite;
  transform: rotateZ(360deg) rotateX(66deg) rotateZ(0deg);
}

@keyframes atom-spinner-animation-1 {
  100% {
    transform: rotateZ(120deg) rotateX(66deg) rotateZ(360deg);
  }
}

@keyframes atom-spinner-animation-2 {
  100% {
    transform: rotateZ(240deg) rotateX(66deg) rotateZ(360deg);
  }
}

@keyframes atom-spinner-animation-3 {
  100% {
    transform: rotateZ(360deg) rotateX(66deg) rotateZ(360deg);
  }
}
</style>

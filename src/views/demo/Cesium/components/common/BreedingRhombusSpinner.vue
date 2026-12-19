<template>
  <div class="breeding-rhombus-spinner" :style="spinnerStyle">
    <div class="rhombus child-1" :style="rhombusStyle"></div>
    <div class="rhombus child-2" :style="rhombusStyle"></div>
    <div class="rhombus child-3" :style="rhombusStyle"></div>
    <div class="rhombus child-4" :style="rhombusStyle"></div>
    <div class="rhombus child-5" :style="rhombusStyle"></div>
    <div class="rhombus child-6" :style="rhombusStyle"></div>
    <div class="rhombus child-7" :style="rhombusStyle"></div>
    <div class="rhombus child-8" :style="rhombusStyle"></div>
    <div class="rhombus big" :style="bigRhombusStyle"></div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

// 组件属性定义
const props = defineProps({
  animationDuration: {
    type: Number,
    default: 2000
  },
  size: {
    type: Number,
    default: 65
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
  };
});

const rhombusStyle = computed(() => {
  return {
    backgroundColor: props.color,
    height: `calc(${props.size}px / 7.5)`,
    width: `calc(${props.size}px / 7.5)`,
    animationDuration: `${props.animationDuration}ms`
  };
});

const bigRhombusStyle = computed(() => {
  return {
    backgroundColor: props.color,
    height: `calc(${props.size}px / 3)`,
    width: `calc(${props.size}px / 3)`,
    animationDuration: `${props.animationDuration}ms`
  };
});
</script>

<style scoped>
.breeding-rhombus-spinner {
  position: relative;
  transform: rotate(45deg);
}

.breeding-rhombus-spinner, .breeding-rhombus-spinner * {
  box-sizing: border-box;
}

.breeding-rhombus-spinner .rhombus {
  top: calc(v-bind('props.size') / 2.3077);
  left: calc(v-bind('props.size') / 2.3077);
  position: absolute;
  animation-iteration-count: infinite;
}

.breeding-rhombus-spinner .rhombus:nth-child(2n+0) {
  margin-right: 0;
}

.breeding-rhombus-spinner .rhombus.child-1 {
  animation-name: breeding-rhombus-spinner-animation-child-1;
  animation-delay: calc(100ms * 1);
}

.breeding-rhombus-spinner .rhombus.child-2 {
  animation-name: breeding-rhombus-spinner-animation-child-2;
  animation-delay: calc(100ms * 2);
}

.breeding-rhombus-spinner .rhombus.child-3 {
  animation-name: breeding-rhombus-spinner-animation-child-3;
  animation-delay: calc(100ms * 3);
}

.breeding-rhombus-spinner .rhombus.child-4 {
  animation-name: breeding-rhombus-spinner-animation-child-4;
  animation-delay: calc(100ms * 4);
}

.breeding-rhombus-spinner .rhombus.child-5 {
  animation-name: breeding-rhombus-spinner-animation-child-5;
  animation-delay: calc(100ms * 5);
}

.breeding-rhombus-spinner .rhombus.child-6 {
  animation-name: breeding-rhombus-spinner-animation-child-6;
  animation-delay: calc(100ms * 6);
}

.breeding-rhombus-spinner .rhombus.child-7 {
  animation-name: breeding-rhombus-spinner-animation-child-7;
  animation-delay: calc(100ms * 7);
}

.breeding-rhombus-spinner .rhombus.child-8 {
  animation-name: breeding-rhombus-spinner-animation-child-8;
  animation-delay: calc(100ms * 8);
}

.breeding-rhombus-spinner .rhombus.big {
  top: calc(v-bind('props.size') / 3);
  left: calc(v-bind('props.size') / 3);
  animation: breeding-rhombus-spinner-animation-child-big 2s infinite;
  animation-delay: 0.5s;
}

@keyframes breeding-rhombus-spinner-animation-child-1 {
  50% {
    transform: translate(-325%, -325%);
  }
}

@keyframes breeding-rhombus-spinner-animation-child-2 {
  50% {
    transform: translate(0, -325%);
  }
}

@keyframes breeding-rhombus-spinner-animation-child-3 {
  50% {
    transform: translate(325%, -325%);
  }
}

@keyframes breeding-rhombus-spinner-animation-child-4 {
  50% {
    transform: translate(325%, 0);
  }
}

@keyframes breeding-rhombus-spinner-animation-child-5 {
  50% {
    transform: translate(325%, 325%);
  }
}

@keyframes breeding-rhombus-spinner-animation-child-6 {
  50% {
    transform: translate(0, 325%);
  }
}

@keyframes breeding-rhombus-spinner-animation-child-7 {
  50% {
    transform: translate(-325%, 325%);
  }
}

@keyframes breeding-rhombus-spinner-animation-child-8 {
  50% {
    transform: translate(-325%, 0);
  }
}

@keyframes breeding-rhombus-spinner-animation-child-big {
  50% {
    transform: scale(0.5);
  }
}
</style>

<template>
  <div class="wh-full flex">
    <aside
      class="flex-col flex-shrink-0 transition-width-300"
      :class="appStore.collapsed ? 'w-64' : 'w-220'"
      border-r="1px solid light_border dark:dark_border"
    >
      <SideBar />
    </aside>
    <article class="flex flex-col flex-1 min-w-0 min-h-0 h-full">
      <AppHeader class="h-60 flex-shrink-0" />
      <div class="flex-1 min-h-0 min-w-0 flex flex-col items-stretch justify-stretch relative overflow-hidden">
        <div
          class="content-wrapper"
          ref="wrapperRef"
          :style="wrapperStyle"
        >
          <div
            v-if="scaleMode"
            class="scale-box"
            :style="scaleStyle"
          >
            <slot />
          </div>
          <div
            v-else
            class="adaptive-box"
          >
            <slot />
          </div>
        </div>
      </div>
    </article>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, nextTick } from 'vue'
import { useAppStore } from '@/store'
import AppHeader from './header/index.vue'
import SideBar from './sidebar/index.vue'

// 设计稿分辨率（16:9 可改 1920/1080 或其它）
const designWidth = 1920
const designHeight = 1080
const minScale = 0.85 // 最小缩放比例，低于此则切自适应

const appStore = useAppStore()
const wrapperRef = ref(null)
const scale = ref(1)
const offsetTop = ref(0)
const offsetLeft = ref(0)
const scaleMode = ref(true) // true=缩放，false=自适应

function resize() {
  nextTick(() => {
    const wrapper = wrapperRef.value
    if (!wrapper) return
    const { width, height } = wrapper.getBoundingClientRect()
    // 保证内容始终填满且为16:9
    const scaleW = width / designWidth
    const scaleH = height / designHeight
    const minCurrentScale = Math.min(scaleW, scaleH)
    // 是否进入缩放模式
    scaleMode.value = minCurrentScale > minScale
    if (scaleMode.value) {
      scale.value = minCurrentScale
      offsetLeft.value = (width - designWidth * scale.value) / 2
      offsetTop.value = (height - designHeight * scale.value) / 2
    }
  })
}

onMounted(() => {
  // 挂载时立即resize，且nextTick再来一次确保首次渲染正确
  resize()
  nextTick(resize)
  window.addEventListener('resize', resize)
})
onUnmounted(() => {
  window.removeEventListener('resize', resize)
})

const wrapperStyle = {
  width: '100%',
  height: '100%',
  position: 'relative',
  overflow: 'hidden'
}
const scaleStyle = computed(() => ({
  width: `${designWidth}px`,
  height: `${designHeight}px`,
  transform: `scale(${scale.value})`,
  transformOrigin: 'top left',
  position: 'absolute',
  left: `${offsetLeft.value}px`,
  top: `${offsetTop.value}px`,
}))
</script>

<style scoped>
.collapsed {
  width: 64px;
}
.content-wrapper {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: transparent;
}

.adaptive-box {
  width: 100%;
  height: 100%;
  /* slot内容用flex/grid/百分比宽高自适应 */
  /* 这里可以加padding、字体等自适应优化 */
}
</style>
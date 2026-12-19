<template>
  <div class="wh-full flex">
    <aside
      class="flex-col flex-shrink-0 transition-width-300"
      :class="appStore.collapsed ? 'w-64' : 'w-220'"
      border-r="1px solid light_border dark:dark_border"
    >
      <SideBar />
    </aside>
    <article class="flex-col flex-1 min-w-0 min-h-0 h-full">
      <div class="flex-1 min-h-0 min-w-0 flex flex-col items-stretch justify-stretch relative overflow-hidden">
        <div class="adaptive-box">
          <slot />
        </div>
      </div>
    </article>
  </div>
</template>

<script setup>
import { useAppStore } from '@/store'
import SideBar from './sidebar/index.vue'

const appStore = useAppStore()
</script>

<style>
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
  display: flex;
  flex-direction: row;
}
</style>
<template>
  <div class="wh-full flex">
    <aside
      class="flex-col flex-shrink-0 transition-width-300"
      :class="appStore.collapsed ? 'w-64' : 'w-220'"
      border-r="1px solid light_border dark:dark_border"
    >
      <SideBar />
    </aside>
    <article class="w-0 flex-col flex-1 min-w-0 min-h-0 h-full flex">
      <AppHeader class="h-60 flex-shrink-0" />
      <div class="p-12 flex-shrink-0" border-b="1px solid light_border dark:dark_border">
        <AppTab />
      </div>
      <div class="flex-1 min-h-0 min-w-0 overflow-hidden">
        <div class="content-wrapper">
          <slot />
        </div>
      </div>
    </article>
  </div>
</template>

<script setup>
import { useAppStore } from '@/store'
import AppHeader from './header/index.vue'
import SideBar from './sidebar/index.vue'
import AppTab from '../components/tab/index.vue'

const appStore = useAppStore()
</script>

<style>
.collapsed {
  width: 0px;
}

.content-wrapper {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: transparent;
  box-sizing: border-box;
}

/* 确保槽内容填满整个容器 */
.content-wrapper > * {
  width: 100% !important;
  height: 100% !important;
  position: relative;
  box-sizing: border-box;
  overflow: hidden;
}
</style>
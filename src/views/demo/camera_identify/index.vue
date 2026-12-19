<template>
  <div id="app">
    <CameraDetection />
  </div>
</template>

<script>
import CameraDetection from './CameraDetection.vue'

export default {
  name: 'App',
  components: {
    CameraDetection
  }
}
</script>

<style scoped>
#app {
  overflow: auto;
  justify-content: center;
  align-items: center;
  height: 100vh;
}
</style>
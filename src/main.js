

import { createApp } from 'vue'
import App from './App.vue'

import { setupDirectives } from './directives'
import { setupRouter } from './router'
import { setupStore } from './store'

import { setupNaiveDiscreteApi } from './utils'
// 更新DraggableDirective导入路径
import draggable from './views/demo/Cesium/components/base/interactions/draggable.js'
// 导入naive-ui插件
import naiveUI from './views/demo/Cesium/plugins/naive-ui.js'
import ElementPlus from 'element-plus'
// import 'element-plus/dist/index.css'

import '@/styles/reset.css'
import '@/styles/global.css'
import 'uno.css'

async function bootstrap() {
  const app = createApp(App)

  app.directive('draggable', draggable)
  app.use(ElementPlus)
  app.use(naiveUI)

  setupStore(app)
  setupDirectives(app)
  await setupRouter(app)
  app.mount('#app')
  setupNaiveDiscreteApi()
}

bootstrap()

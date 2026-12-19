import { createApp } from 'vue'
import App from './CesiumApp.vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'

// 只导入Tailwind CSS
import './input.css'

// 更新DraggableDirective导入路径
import draggable from './components/base/interactions/draggable.js'

// 导入naive-ui插件
import naiveUI from './plugins/naive-ui.js'

// 创建并挂载应用
const app = createApp(App)

// 注册全局指令
app.directive('draggable', draggable)

// 使用Element Plus
app.use(ElementPlus)

// 使用Naive UI
app.use(naiveUI)

app.mount('#app')

// 处理错误
app.config.errorHandler = (err) => {
  console.error('Vue应用错误:', err)
}

console.log('样式导入完成，应用初始化')

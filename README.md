# 智慧校园安防系统 · Smart Campus Security

基于 Vue 3 + Cesium 的三维 GIS 可视化与视频监控平台（课程实践项目，本仓库仅含前端部分）。把三维地图、摄像头点位、空间分析工具箱与安防数据看板整合进一个工作台。

## 功能特性

- **三维场景**：Cesium 三维地球，影像 / 地形图层切换，俯视、第一人称、侧面视角，视场角调节，3D Tiles 与 glTF 模型加载，GeoJSON 数据加载
- **空间分析**：可视域、通视、缓冲区、路径规划、洪水淹没、天际线、坡度、日照阴影、地形剖面等分析工具
- **视频监控**：摄像头点位管理、参数控制、视频投影、天气与环境效果
- **安防看板**：校园概览、监控点位列表、在线状态、时间与天气信息
- **数据图表**：ECharts 统计图表与滚动排行列表
- **交互**：坐标拾取（双击）、图层选择器、工具栏、可拖拽面板

## 技术栈

Vue 3 · Vite 6 · Pinia · Vue Router · Naive UI · UnoCSS · ECharts · Cesium · vite-plugin-cesium · axios

## 快速开始

```bash
npm install        # 或 pnpm install
npm run dev        # 默认 http://localhost:3200
npm run build      # 生产构建
```

需 Node.js 18+。首次启动会由 vite-plugin-cesium 自动注入 Cesium 静态资源。

## 开发模式免登录（默认开启）

**不需要启动后端服务**即可完整体验所有页面：

- `src/router/guards/permission-guard.js` 中的 `SKIP_LOGIN` 在无 token 时自动注入本地 token，进入系统不再经过登录页；
- `src/utils/http/index.js` 中的 `USE_MOCK` 使用本地 Mock adapter 接管请求，为登录、用户信息、菜单树和业务接口返回本地数据，**不发出任何真实网络请求**；
- 侧边栏菜单由本地菜单树生成，包含三维地图、摄像头识别、文件上传、个人中心等页面。

需要接入真实后端时：把 `SKIP_LOGIN` 与 `USE_MOCK` 改为 `false`，在 `.env.development` 中配置 `VITE_PROXY_TARGET`，再启动后端服务。

> `SKIP_LOGIN = true` 时点「退出登录」会被自动重新登录，属预期行为。

## 目录结构

```
├─ src/
│  ├─ views/          页面（home 看板、demo/Cesium 三维地图、pms 等）
│  ├─ layouts/        布局
│  ├─ router/         路由与权限守卫
│  ├─ store/          Pinia 状态
│  ├─ api/ utils/     接口封装、请求与工具
│  └─ assets/         图标、图片
├─ public/            静态资源（模型、影像、示例视频、图片）
├─ build/             Vite 插件
├─ server/ data/      本地辅助脚本与示例数据
└─ vite.config.js     开发服务器与代理配置
```

## 注意事项

- `.env.local`、`*.local` 等含 API Key 的文件已在 `.gitignore` 中排除，**请勿提交密钥**；仓库内仅保留不含密钥的环境配置。
- 本地 Mock 数据仅用于演示与开发，不适用于生产环境。
- `public/` 内含示例模型与视频资源，体积约 100 MB，首次克隆需要一点时间。

import * as Cesium from 'cesium';

class CesiumManager {
  constructor() {
    // 从环境变量中读取 Cesium Token
    const cesiumToken = import.meta.env.VITE_CESIUM_ION_TOKEN || '';
    
    // 配置Cesium Token
    Cesium.Ion.defaultAccessToken = cesiumToken;
    
    if (!cesiumToken) {
      console.warn('Cesium Ion Token 未设置，请在 .env.local 文件中配置 VITE_CESIUM_ION_TOKEN');
    }
    
    // 记录Cesium版本
    console.log(`Cesium.VERSION: ${Cesium.VERSION}`);
    
    this.viewer = null;
  }

  /**
   * 初始化Cesium Viewer
   * @param {string} containerId - Cesium容器的DOM ID
   * @returns {Cesium.Viewer} - 初始化的Viewer实例
   */
  initViewer(containerId) {
    if (this.viewer) {
      return this.viewer;
    }

    // 初始化Viewer 
    this.viewer = new Cesium.Viewer(containerId, {
      baseLayerPicker: false,          // 关闭底图选择器
      geocoder: false,                 // 关闭搜索工具
      infoBox: false,                  // 禁用infoBox以避免沙箱警告
      navigationHelpButton: false,     // 关闭帮助按钮
      sceneModePicker: false,          // 关闭场景模式选择器
      timeline: false,                 // 关闭时间线
      animation: false,                // 关闭动画控制
      fullscreenButton: false,         // 关闭全屏按钮
      homeButton: false,               // 关闭home按钮
      shouldAnimate: true,             // 启用动画
      requestRenderMode: true,         // 仅在需要时渲染场景
      maximumRenderTimeChange: Infinity // 避免一些不必要的渲染
    });
    
    // 优化性能设置
    this.viewer.scene.logarithmicDepthBuffer = true;// 使用对数深度缓冲区
    this.viewer.scene.globe.depthTestAgainstTerrain = true; // 深度测试
    this.viewer.scene.globe.enableLighting = false; // 启用光照
    this.viewer.scene.globe.showGroundAtmosphere = true; // 启用地面大气
    this.viewer.scene.fxaa = true; // 启用抗锯齿
    
    // 增加地形瓦片缓存大小，提高性能，减少卡顿
    this.viewer.scene.globe.tileCacheSize = 100; // 默认值是100
    
    // 降低地形细节层级，可以提高性能
    this.viewer.scene.globe.maximumScreenSpaceError = 2; // 默认值是2，增大以降低细节
  
    console.log('Cesium初始化成功!');
    
    return this.viewer;
  }

  /**
   * 销毁Cesium Viewer实例
   */
  destroyViewer() {
    if (this.viewer && !this.viewer.isDestroyed()) {
      this.viewer.destroy();
      this.viewer = null;
    }
  }
}

// 创建单例实例
const cesiumManager = new CesiumManager();

export default cesiumManager;

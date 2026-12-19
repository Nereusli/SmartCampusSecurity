// 从package.json中提取的版本信息
export const projectInfo = {
  name: 'Cesium Vue Application',
  version: '1.0.0',
  dependencies: {
    tailwind: '3.4.17',
    inspira: '@inspira-ui/plugins 0.0.1',
    vite: '6.2.0',
    turf: '7.2.0'  // 添加turf版本信息
  }
};

// 添加库及功能状态检测状态码
export const libraryStatus = {
  LOADED: 'loaded',
  MISSING: 'missing',
  ERROR: 'error',
  PARTIAL: 'partial'
};

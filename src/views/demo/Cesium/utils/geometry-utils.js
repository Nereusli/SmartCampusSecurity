import * as Cesium from 'cesium';

/**
 * 几何计算工具类
 */
export default {
  /**
   * 计算多边形的中心点
   * @param {Cesium.Entity} polygonEntity - 多边形实体
   * @returns {Cesium.Cartesian3|null} - 中心点坐标，如果计算失败则返回null
   */
  computePolygonCenter(polygonEntity) {
    try {
      if (!polygonEntity || !polygonEntity.polygon || !polygonEntity.polygon.hierarchy) {
        return null;
      }
      
      // 获取多边形的层次结构
      const hierarchy = polygonEntity.polygon.hierarchy.getValue();
      if (!hierarchy || !hierarchy.positions || hierarchy.positions.length === 0) {
        return null;
      }
      
      // 获取位置数组
      const positions = hierarchy.positions;
      
      // 1. 尝试计算笛卡尔坐标系下的质心
      let centroid = this.computeCentroid(positions);
      
      // 2. 如果质心计算失败，尝试计算边界框中心
      if (!centroid) {
        centroid = this.computeBoundingBoxCenter(positions);
      }
      
      return centroid;
    } catch (error) {
      console.error('计算多边形中心失败:', error);
      return null;
    }
  },
  
  /**
   * 计算位置数组的质心
   * @param {Array<Cesium.Cartesian3>} positions - 笛卡尔坐标数组
   * @returns {Cesium.Cartesian3} - 质心坐标
   */
  computeCentroid(positions) {
    if (!positions || positions.length === 0) return null;
    
    // 简单平均法计算质心
    let sumX = 0, sumY = 0, sumZ = 0;
    for (let i = 0; i < positions.length; i++) {
      sumX += positions[i].x;
      sumY += positions[i].y;
      sumZ += positions[i].z;
    }
    
    return new Cesium.Cartesian3(
      sumX / positions.length,
      sumY / positions.length,
      sumZ / positions.length
    );
  },
  
  /**
   * 计算位置数组的边界框中心
   * @param {Array<Cesium.Cartesian3>} positions - 笛卡尔坐标数组
   * @returns {Cesium.Cartesian3} - 边界框中心坐标
   */
  computeBoundingBoxCenter(positions) {
    if (!positions || positions.length === 0) return null;
    
    // 找出位置数组的经纬度范围
    let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
    
    for (let i = 0; i < positions.length; i++) {
      const cartographic = Cesium.Cartographic.fromCartesian(positions[i]);
      const lon = Cesium.Math.toDegrees(cartographic.longitude);
      const lat = Cesium.Math.toDegrees(cartographic.latitude);
      
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }
    
    // 计算中心的经纬度
    const centerLon = (minLon + maxLon) / 2;
    const centerLat = (minLat + maxLat) / 2;
    
    // 转换回笛卡尔坐标
    return Cesium.Cartesian3.fromDegrees(centerLon, centerLat);
  }
};

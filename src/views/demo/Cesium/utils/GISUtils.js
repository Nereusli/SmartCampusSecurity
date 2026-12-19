/**
 * 地理空间工具类
 * 提供通用的GIS相关功能
 */
export class GISUtils {
  /**
   * 加载Turf.js库
   * 用于地理空间分析
   * @returns {Promise<any>} 加载完成的promise
   */
  static loadTurfJs() {
    return new Promise((resolve, reject) => {
      // 如果已经加载过，直接返回
      if (window.turf) {
        console.log('Turf.js已经加载');
        resolve(window.turf);
        return;
      }

      try {
        // 创建script标签动态加载
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/@turf/turf@6/turf.min.js';
        script.async = true;
        
        script.onload = () => {
          console.log('Turf.js加载成功');
          resolve(window.turf);
        };
        
        script.onerror = (error) => {
          console.error('加载Turf.js失败:', error);
          reject(new Error('无法加载Turf.js地理空间分析库'));
        };
        
        document.head.appendChild(script);
      } catch (error) {
        console.error('动态加载Turf.js失败:', error);
        reject(error);
      }
    });
  }
  
  /**
   * 将GeoJSON多边形坐标转换为Cesium可用的坐标数组
   * @param {Object} geoJsonPolygon GeoJSON多边形对象
   * @returns {Array} Cesium坐标数组
   */
  static geoJsonToCartesianArray(geoJsonPolygon) {
    if (!geoJsonPolygon || !geoJsonPolygon.geometry || 
        !geoJsonPolygon.geometry.coordinates || 
        geoJsonPolygon.geometry.coordinates.length === 0) {
      return [];
    }
    
    const coordinates = geoJsonPolygon.geometry.coordinates[0];
    return coordinates.map(coord => Cesium.Cartesian3.fromDegrees(coord[0], coord[1]));
  }
  
  /**
   * 计算GeoJSON多边形的面积（平方米）
   * @param {Object} polygon GeoJSON多边形对象
   * @returns {Number} 面积（平方米）
   */
  static calculateArea(polygon) {
    if (!window.turf) {
      console.warn('未加载Turf.js，无法计算面积');
      return 0;
    }
    
    try {
      return window.turf.area(polygon);
    } catch (error) {
      console.error('计算多边形面积失败:', error);
      return 0;
    }
  }
  
  /**
   * 计算两个坐标点之间的距离(米)
   */
  static calculateDistance(lon1, lat1, lon2, lat2) {
    if (window.turf) {
      try {
        const from = window.turf.point([lon1, lat1]);
        const to = window.turf.point([lon2, lat2]);
        return window.turf.distance(from, to, {units: 'meters'});
      } catch (error) {
        console.warn('使用Turf.js计算距离失败，回退到Haversine公式', error);
      }
    }
    
    // 使用Haversine公式计算球面距离
    const R = 6371000; // 地球半径，单位米
    const dLat = this._toRadians(lat2 - lat1);
    const dLon = this._toRadians(lon2 - lon1);
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(this._toRadians(lat1)) * Math.cos(this._toRadians(lat2)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }
  
  /**
   * 角度转弧度
   * @private
   */
  static _toRadians(degrees) {
    return degrees * Math.PI / 180;
  }
}

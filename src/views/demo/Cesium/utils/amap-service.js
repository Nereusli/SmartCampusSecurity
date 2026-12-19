/**
 * 高德地图API服务工具类
 * 用于封装对高德API的调用
 */

// 定义高德地图API基础URL
const AMAP_API_BASE = 'https://restapi.amap.com/v3';

// 从环境变量读取 API 密钥（更安全的方式）
// 使用 import.meta.env 访问 Vite 环境变量
const AMAP_KEY = import.meta.env.VITE_AMAP_KEY || '';

// 检查 API 密钥是否存在
if (!AMAP_KEY) {
  console.error('高德地图 API 密钥未设置，请在 .env.local 文件中配置 VITE_AMAP_KEY');
}

/**
 * 高德地图API服务类
 */
class AmapService {
  /**
   * 地理编码 - 将地址转换为经纬度坐标
   * @param {string} address 地址
   * @returns {Promise<Object>} 返回结果对象
   */
  async geocode(address) {
    try {
      const url = `${AMAP_API_BASE}/geocode/geo?address=${encodeURIComponent(address)}&key=${AMAP_KEY}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === '1' && data.geocodes && data.geocodes.length > 0) {
        const location = data.geocodes[0].location.split(',');
        return {
          success: true,
          longitude: parseFloat(location[0]),
          latitude: parseFloat(location[1]),
          formatted_address: data.geocodes[0].formatted_address,
          province: data.geocodes[0].province,
          city: data.geocodes[0].city,
          district: data.geocodes[0].district,
          township: data.geocodes[0].township
        };
      } else {
        return {
          success: false,
          message: data.info || '地理编码失败'
        };
      }
    } catch (error) {
      console.error('地理编码请求失败:', error);
      return {
        success: false,
        message: '网络请求失败'
      };
    }
  }
  
  /**
   * 逆地理编码 - 将经纬度坐标转换为地址
   * @param {number} longitude 经度
   * @param {number} latitude 纬度
   * @returns {Promise<Object>} 返回结果对象
   */
  async regeocode(longitude, latitude) {
    try {
      const url = `${AMAP_API_BASE}/geocode/regeo?location=${longitude},${latitude}&extensions=all&key=${AMAP_KEY}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === '1' && data.regeocode) {
        return {
          success: true,
          address: data.regeocode.formatted_address,
          addressComponent: data.regeocode.addressComponent,
          pois: data.regeocode.pois || []
        };
      } else {
        return {
          success: false,
          message: data.info || '逆地理编码失败'
        };
      }
    } catch (error) {
      console.error('逆地理编码请求失败:', error);
      return {
        success: false,
        message: '网络请求失败'
      };
    }
  }
  
  /**
   * 路径规划
   * @param {string} origin 起点坐标 (经度,纬度)
   * @param {string} destination 终点坐标 (经度,纬度)
   * @param {string} type 出行方式: driving(驾车)、walking(步行)、bicycling(骑行)、transit(公交)
   * @returns {Promise<Object>} 返回结果对象
   */
  async route(origin, destination, type = 'driving') {
    try {
      let url;
      
      // 根据出行方式选择不同的API端点
      switch(type) {
        case 'driving':
          url = `${AMAP_API_BASE}/direction/driving?origin=${origin}&destination=${destination}&extensions=all&key=${AMAP_KEY}`;
          break;
        case 'walking':
          url = `${AMAP_API_BASE}/direction/walking?origin=${origin}&destination=${destination}&key=${AMAP_KEY}`;
          break;
        case 'bicycling':
          url = `${AMAP_API_BASE}/direction/bicycling?origin=${origin}&destination=${destination}&key=${AMAP_KEY}`;
          break;
        case 'transit':
          url = `${AMAP_API_BASE}/direction/transit/integrated?origin=${origin}&destination=${destination}&extensions=all&key=${AMAP_KEY}`;
          break;
        default:
          url = `${AMAP_API_BASE}/direction/driving?origin=${origin}&destination=${destination}&extensions=all&key=${AMAP_KEY}`;
      }
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === '1') {
        // 处理不同类型路径规划的返回结果
        let processedData = {
          type: type,
          paths: []
        };
        
        if (type === 'driving') {
          if (data.route && data.route.paths && data.route.paths.length > 0) {
            const path = data.route.paths[0];
            const steps = path.steps || [];
            
            // 处理路径点
            const points = [];
            steps.forEach(step => {
              const polyline = step.polyline;
              if (polyline) {
                const coords = polyline.split(';');
                coords.forEach(coord => {
                  const [lng, lat] = coord.split(',');
                  points.push({
                    longitude: parseFloat(lng),
                    latitude: parseFloat(lat)
                  });
                });
              }
            });
            
            // 处理交通状况
            const trafficInfo = {
              status: 'unknown',
              congestionRatio: 0
            };
            
            let congestionLength = 0;
            let totalLength = 0;
            
            steps.forEach(step => {
              totalLength += parseFloat(step.distance);
              if (step.traffic_condition && step.traffic_condition !== '未知') {
                if (['拥堵', '严重拥堵'].includes(step.traffic_condition)) {
                  congestionLength += parseFloat(step.distance);
                }
              }
            });
            
            if (totalLength > 0) {
              trafficInfo.congestionRatio = congestionLength / totalLength;
            }
            
            processedData = {
              type: type,
              distance: parseFloat(path.distance),
              duration: parseFloat(path.duration),
              paths: points,
              steps: steps.map(step => ({
                instruction: step.instruction,
                distance: parseFloat(step.distance),
                duration: parseFloat(step.duration),
                roadName: step.road_name || '未命名道路',
                trafficStatus: step.traffic_condition || '未知'
              })),
              trafficInfo: trafficInfo
            };
          }
        } else if (type === 'walking' || type === 'bicycling') {
          // 处理步行或骑行结果
          const pathKey = type === 'walking' ? 'route.paths' : 'data';
          const pathData = type === 'walking' ? data.route.paths[0] : data.data.paths[0];
          
          if (pathData) {
            const steps = pathData.steps || [];
            
            // 处理路径点
            const points = [];
            steps.forEach(step => {
              const polyline = step.polyline;
              if (polyline) {
                const coords = polyline.split(';');
                coords.forEach(coord => {
                  const [lng, lat] = coord.split(',');
                  points.push({
                    longitude: parseFloat(lng),
                    latitude: parseFloat(lat)
                  });
                });
              }
            });
            
            processedData = {
              type: type,
              distance: parseFloat(pathData.distance),
              duration: parseFloat(pathData.duration),
              paths: points,
              steps: steps.map(step => ({
                instruction: step.instruction,
                distance: parseFloat(step.distance),
                duration: parseFloat(step.duration),
                roadName: step.road_name || '未命名道路'
              }))
            };
          }
        } else if (type === 'transit') {
          // 处理公交结果
          if (data.route && data.route.transits && data.route.transits.length > 0) {
            const transit = data.route.transits[0];
            const segments = transit.segments || [];
            
            // 处理路径点和换乘段
            const points = [];
            const processedSegments = [];
            
            segments.forEach(segment => {
              if (segment.walking && segment.walking.steps) {
                segment.walking.steps.forEach(step => {
                  const polyline = step.polyline;
                  if (polyline) {
                    const coords = polyline.split(';');
                    coords.forEach(coord => {
                      const [lng, lat] = coord.split(',');
                      points.push({
                        longitude: parseFloat(lng),
                        latitude: parseFloat(lat)
                      });
                    });
                  }
                });
                
                processedSegments.push({
                  type: 'walking',
                  distance: parseFloat(segment.walking.distance),
                  duration: parseFloat(segment.walking.duration)
                });
              }
              
              if (segment.bus && segment.bus.buslines && segment.bus.buslines.length > 0) {
                const busline = segment.bus.buslines[0];
                
                const polyline = busline.polyline;
                if (polyline) {
                  const coords = polyline.split(';');
                  coords.forEach(coord => {
                    const [lng, lat] = coord.split(',');
                    points.push({
                      longitude: parseFloat(lng),
                      latitude: parseFloat(lat)
                    });
                  });
                }
                
                processedSegments.push({
                  type: 'bus',
                  name: busline.name,
                  distance: parseFloat(busline.distance),
                  duration: parseFloat(busline.duration),
                  departure: busline.departure_stop.name,
                  arrival: busline.arrival_stop.name
                });
              }
            });
            
            processedData = {
              type: type,
              distance: parseFloat(transit.distance),
              duration: parseFloat(transit.duration),
              paths: points,
              segments: processedSegments
            };
          }
        }
        
        return {
          success: true,
          data: processedData
        };
      } else {
        return {
          success: false,
          message: data.info || '路径规划失败'
        };
      }
    } catch (error) {
      console.error('路径规划请求失败:', error);
      return {
        success: false,
        message: '网络请求失败'
      };
    }
  }
  
  /**
   * 处理路径规划返回的数据
   * @private
   * @param {Object} data 原始API返回数据
   * @param {string} type 出行方式
   * @returns {Object} 处理后的路径数据
   */
  _processRouteData(data, type) {
    const result = {
      distance: 0,  // 总距离(米)
      duration: 0,  // 总时间(秒)
      paths: [],    // 路径点集合
      trafficInfo: {
        status: 'unknown',    // 总体交通状况
        congestionRatio: 0,   // 拥堵比例
        congestionDistance: 0 // 拥堵路段总长度
      }
    };
    
    try {
      if (type === 'driving') {
        // 处理驾车路径
        const route = data.route;
        result.distance = parseInt(route.paths[0].distance);
        result.duration = parseInt(route.paths[0].duration);
        
        // 提取交通状况信息
        let congestionDistance = 0;
        let unknownDistance = 0;
        let hasTrafficData = false;
        
        // 提取路径坐标点和交通状况
        route.paths[0].steps.forEach(step => {
          // 交通状况处理
          if (step.traffic_condition) {
            hasTrafficData = true;
            if (step.traffic_condition === '拥堵' || step.traffic_condition === '严重拥堵') {
              congestionDistance += parseInt(step.distance);
            }
          } else if (step.tmcs && step.tmcs.length > 0) {
            hasTrafficData = true;
            // TMC是更细粒度的交通信息
            step.tmcs.forEach(tmc => {
              if (tmc.status === '拥堵' || tmc.status === '严重拥堵') {
                congestionDistance += parseInt(tmc.distance);
              } else if (tmc.status === '未知') {
                unknownDistance += parseInt(tmc.distance);
              }
            });
          }
          
          // 添加路段信息，保留原有转义方式
          const polyline = step.polyline.split(';');
          const points = [];
          
          polyline.forEach(point => {
            const [lng, lat] = point.split(',');
            const pointObj = {
              longitude: parseFloat(lng),
              latitude: parseFloat(lat)
            };
            
            // 添加该点所在路段的交通状况
            if (step.traffic_condition) {
              pointObj.trafficStatus = step.traffic_condition;
            }
            
            points.push(pointObj);
            result.paths.push(pointObj);
          });
          
          // 添加到单独的路段数组
          if (!result.segments) {
            result.segments = [];
          }
          
          result.segments.push({
            points,
            instruction: step.instruction,
            roadName: step.road_name || '未命名道路',
            distance: parseInt(step.distance),
            duration: parseInt(step.duration),
            trafficStatus: step.traffic_condition || '未知',
            action: step.action || '',
            assistantAction: step.assistant_action || ''
          });
        });
        
        // 计算拥堵比例
        if (hasTrafficData) {
          const validDistance = result.distance - unknownDistance;
          result.trafficInfo.congestionRatio = validDistance > 0 ? 
            congestionDistance / validDistance : 0;
          result.trafficInfo.congestionDistance = congestionDistance;
          
          // 设置整体交通状况
          if (result.trafficInfo.congestionRatio > 0.5) {
            result.trafficInfo.status = '严重拥堵';
          } else if (result.trafficInfo.congestionRatio > 0.2) {
            result.trafficInfo.status = '拥堵';
          } else if (result.trafficInfo.congestionRatio > 0.1) {
            result.trafficInfo.status = '轻微拥堵';
          } else {
            result.trafficInfo.status = '畅通';
          }
        }
        
        // 添加路段信息
        result.steps = route.paths[0].steps.map(step => ({
          instruction: step.instruction,
          roadName: step.road_name || '未命名道路',
          distance: parseInt(step.distance),
          duration: parseInt(step.duration),
          trafficStatus: step.traffic_condition || '未知',
          action: step.action || '',
          assistantAction: step.assistant_action || ''
        }));
        
      } else if (type === 'walking' || type === 'bicycling') {
        // 处理步行和骑行路径
        const route = data.route;
        result.distance = parseInt(route.paths[0].distance);
        result.duration = parseInt(route.paths[0].duration);
        
        // 提取路径坐标点
        route.paths[0].steps.forEach(step => {
          const polyline = step.polyline.split(';');
          polyline.forEach(point => {
            const [lng, lat] = point.split(',');
            result.paths.push({
              longitude: parseFloat(lng),
              latitude: parseFloat(lat)
            });
          });
        });
        
        // 添加路段信息
        result.steps = route.paths[0].steps.map(step => ({
          instruction: step.instruction,
          distance: parseInt(step.distance),
          duration: parseInt(step.duration)
        }));
        
      } else if (type === 'transit') {
        // 处理公交路径
        const route = data.route;
        result.distance = parseInt(route.distance);
        result.duration = parseInt(route.duration);
        
        // 提取路径坐标点 (公交API结构不同)
        const segments = route.transits[0].segments;
        segments.forEach(segment => {
          // 步行部分
          if (segment.walking && segment.walking.steps) {
            segment.walking.steps.forEach(step => {
              const polyline = step.polyline.split(';');
              polyline.forEach(point => {
                const [lng, lat] = point.split(',');
                result.paths.push({
                  longitude: parseFloat(lng),
                  latitude: parseFloat(lat),
                  type: 'walking'
                });
              });
            });
          }
          
          // 公交/地铁部分
          if (segment.bus && segment.bus.buslines && segment.bus.buslines.length > 0) {
            const busline = segment.bus.buslines[0];
            const polyline = busline.polyline.split(';');
            polyline.forEach(point => {
              const [lng, lat] = point.split(',');
              result.paths.push({
                longitude: parseFloat(lng),
                latitude: parseFloat(lat),
                type: 'bus',
                name: busline.name
              });
            });
          }
        });
        
        // 添加换乘信息
        result.segments = segments.map(segment => {
          const segmentInfo = {
            distance: 0,
            duration: 0,
            type: 'unknown'
          };
          
          if (segment.walking) {
            segmentInfo.type = 'walking';
            segmentInfo.distance = parseInt(segment.walking.distance);
            segmentInfo.duration = parseInt(segment.walking.duration);
          }
          
          if (segment.bus && segment.bus.buslines && segment.bus.buslines.length > 0) {
            const busline = segment.bus.buslines[0];
            segmentInfo.type = 'bus';
            segmentInfo.name = busline.name;
            segmentInfo.departure = busline.departure_stop.name;
            segmentInfo.arrival = busline.arrival_stop.name;
            segmentInfo.distance = parseInt(busline.distance);
            segmentInfo.duration = parseInt(busline.duration);
          }
          
          return segmentInfo;
        });
      }
    } catch (error) {
      console.error('处理路径数据时出错:', error);
    }
    
    return result;
  }
  
  /**
   * 搜索POI
   * @param {string} keywords 关键词
   * @param {string} city 城市名
   * @param {Object} options 其他选项
   * @returns {Promise<Object>} 返回结果对象
   */
  async searchPOI(keywords, city = '', options = {}) {
    try {
      // 构建参数
      const params = new URLSearchParams({
        keywords: keywords,
        key: AMAP_KEY,
        offset: options.limit || 20, // 默认返回20条结果
        page: options.page || 1,     // 默认第1页
        extensions: 'all'            // 返回详细信息
      });
      
      // 添加可选参数
      if (city) params.append('city', city);
      if (options.types) params.append('types', options.types);
      if (options.cityLimit) params.append('citylimit', options.cityLimit);
      if (options.children) params.append('children', options.children);
      if (options.radius) params.append('radius', options.radius);
      if (options.sortrule) params.append('sortrule', options.sortrule);
      
      // 发送请求
      const url = `${AMAP_API_BASE}/place/text?${params.toString()}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === '1' && data.pois && data.pois.length > 0) {
        // 处理和改进POI数据
        const enhancedPois = data.pois.map(poi => ({
          id: poi.id,
          name: poi.name,
          type: poi.type,
          address: poi.address || '无详细地址',
          location: poi.location,
          tel: poi.tel || '无联系电话',
          website: poi.website || '',
          email: poi.email || '',
          province: poi.pname || '',
          city: poi.cityname || '',
          district: poi.adname || '',
          distance: poi.distance ? parseInt(poi.distance) : null,
          photos: poi.photos || [],
          business_area: poi.business_area || '',
          tag: poi.tag || '',
          postcode: poi.postcode || '',
          timestamp: new Date().getTime()
        }));
        
        return {
          success: true,
          pois: enhancedPois,
          total: parseInt(data.count) || enhancedPois.length,
          page: parseInt(options.page) || 1
        };
      } else {
        return {
          success: false,
          message: data.info || 'POI搜索失败',
          pois: []
        };
      }
    } catch (error) {
      console.error('POI搜索请求失败:', error);
      return {
        success: false,
        message: '网络请求失败',
        pois: []
      };
    }
  }
  
  /**
   * 周边搜索 - 搜索指定坐标周边的POI
   * @param {number} longitude 中心点经度
   * @param {number} latitude 中心点纬度
   * @param {number} radius 搜索半径(米)，默认3000米
   * @param {string} types POI类型
   * @param {Object} options 其他选项
   * @returns {Promise<Object>} 返回结果对象
   */
  async searchNearby(longitude, latitude, radius = 3000, types = '', options = {}) {
    try {
      // 构建参数
      const params = new URLSearchParams({
        key: AMAP_KEY,
        location: `${longitude},${latitude}`,
        radius: radius,
        offset: options.limit || 20,
        page: options.page || 1,
        extensions: 'all'
      });
      
      // 添加可选参数
      if (types) params.append('types', types);
      if (options.sortrule) params.append('sortrule', options.sortrule);
      
      // 发送请求
      const url = `${AMAP_API_BASE}/place/around?${params.toString()}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === '1' && data.pois && data.pois.length > 0) {
        // 处理POI数据
        const enhancedPois = data.pois.map(poi => ({
          id: poi.id,
          name: poi.name,
          type: poi.type,
          address: poi.address || '无详细地址',
          location: poi.location,
          tel: poi.tel || '无联系电话',
          distance: poi.distance ? parseInt(poi.distance) : null,
          province: poi.pname || '',
          city: poi.cityname || '',
          district: poi.adname || '',
          photos: poi.photos || [],
          business_area: poi.business_area || '',
          timestamp: new Date().getTime()
        }));
        
        return {
          success: true,
          pois: enhancedPois,
          total: parseInt(data.count) || enhancedPois.length,
          page: parseInt(options.page) || 1
        };
      } else {
        return {
          success: false,
          message: data.info || '周边搜索失败',
          pois: []
        };
      }
    } catch (error) {
      console.error('周边搜索请求失败:', error);
      return {
        success: false,
        message: '网络请求失败',
        pois: []
      };
    }
  }
  
  /**
   * 获取行政区划信息
   * @param {string} keywords 关键词
   * @param {string} subdistrict 子行政区级别
   * @returns {Promise<Object>} 返回结果对象
   */
  async district(keywords, subdistrict = '1') {
    try {
      const url = `${AMAP_API_BASE}/config/district?keywords=${encodeURIComponent(keywords)}&subdistrict=${subdistrict}&key=${AMAP_KEY}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === '1' && data.districts && data.districts.length > 0) {
        return {
          success: true,
          districts: data.districts
        };
      } else {
        return {
          success: false,
          message: data.info || '获取行政区划失败'
        };
      }
    } catch (error) {
      console.error('获取行政区划失败:', error);
      return {
        success: false,
        message: '网络请求失败'
      };
    }
  }
  
  /**
   * 获取IP定位
   * @returns {Promise<Object>} 返回结果对象
   */
  async getIpLocation() {
    try {
      const url = `${AMAP_API_BASE}/ip?key=${AMAP_KEY}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === '1') {
        return {
          success: true,
          province: data.province,
          city: data.city,
          rectangle: data.rectangle,
          adcode: data.adcode
        };
      } else {
        return {
          success: false,
          message: data.info || 'IP定位失败'
        };
      }
    } catch (error) {
      console.error('IP定位请求失败:', error);
      return {
        success: false,
        message: '网络请求失败'
      };
    }
  }

  /**
   * 处理错误
   * @private
   * @param {Error} error - 错误对象
   * @param {string} operation - 操作描述
   * @returns {Object} 处理结果
   */
  _handleError(error, operation) {
    console.error(`高德地图 ${operation} 失败:`, error);
    
    // 检查是否是网络或权限错误
    if (error.message && (
        error.message.includes('Failed to fetch') || 
        error.message.includes('NetworkError') ||
        error.message.includes('404')
    )) {
      return {
        success: false,
        message: `API请求失败，请检查网络连接或API密钥权限 (${error.message})`
      };
    }
    
    return {
      success: false,
      message: error.message || `${operation}失败`
    };
  }
}

// 导出服务实例
export default new AmapService();

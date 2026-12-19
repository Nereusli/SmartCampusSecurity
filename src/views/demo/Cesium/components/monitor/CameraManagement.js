import * as Cesium from 'cesium';
import CameraViewshedAnalysis from './CameraViewshedAnalysis';
// 导入新模块
import { createCameraEntity } from './cameraEntityCreator';
import { createViewshed } from './cameraViewshedCreator';
import { getCameraDataFromEntity } from './cameraUtils';


/**
 * 摄像头管理类，负责处理摄像头的可视化和监控范围显示
 */
export class CameraManagement {
  constructor(viewer) {
    this.viewer = viewer;
    this.cameras = new Map(); // 存储摄像头ID和对应的实体
    this.viewsheds = new Map(); // 存储摄像头ID和对应的可视域分析实例或简化对象

    // 摄像头图标和颜色配置
    this.cameraConfig = {
      // modelScale: 0.5, // model 不再使用，保留以防万一
      labelOffset: new Cesium.Cartesian2(0, -30),
      visibleColor: Cesium.Color.fromCssColorString('#4CAF50').withAlpha(0.5),
      invisibleColor: Cesium.Color.fromCssColorString('#F44336').withAlpha(0.3),
    };
  }

  /**
   * 添加摄像头
   * @param {Object} camera 摄像头对象
   */
  addCamera(camera) {
    if (!camera || !camera.id) return false; // 添加返回值

    try {
      // 使用导入的函数创建摄像头实体
      const cameraEntity = createCameraEntity(this.viewer, camera, this.cameraConfig);
      if (!cameraEntity) {
          throw new Error("创建摄像头实体失败");
      }
      this.cameras.set(camera.id, cameraEntity);

      // 创建可视域
      if (camera.visible) {
        this.createAndStoreViewshed(camera); // 调用封装的创建和存储方法
      }

      return true;
    } catch (error) {
      console.error(`添加摄像头 ${camera.id} 失败:`, error);
      // 清理可能已部分创建的资源
      this.removeCamera(camera.id);
      return false;
    }
  }

  /**
   * 更新摄像头
   * @param {Object} camera 摄像头对象
   */
  updateCamera(camera) {
    if (!camera || !camera.id) return false;

    try {
      // 移除旧实体和可视域
      const oldEntity = this.cameras.get(camera.id);
      if (oldEntity) {
          this.viewer.entities.remove(oldEntity);
      }
      this.removeViewshed(camera.id); // 移除旧的可视域

      // 创建新实体
      const cameraEntity = createCameraEntity(this.viewer, camera, this.cameraConfig);
       if (!cameraEntity) {
          throw new Error("更新时创建摄像头实体失败");
      }
      this.cameras.set(camera.id, cameraEntity); // 更新 Map 中的实体

      // 更新可视域
      if (camera.visible) {
        this.createAndStoreViewshed(camera); // 调用封装的创建和存储方法
      }

      return true;
    } catch (error) {
      console.error(`更新摄像头 ${camera.id} 失败:`, error);
      // 尝试恢复到之前的状态或标记为错误状态可能比较复杂，这里仅记录错误
      return false;
    }
  }

  /**
   * 移除摄像头
   * @param {string} cameraId 摄像头ID
   * @param {boolean} removeFromMap 是否从Map中移除 (内部调用时可能为 false)
   */
  removeCamera(cameraId, removeFromMap = true) {
    try {
      // 移除摄像头实体
      const cameraEntity = this.cameras.get(cameraId);
      if (cameraEntity) {
        this.viewer.entities.remove(cameraEntity);
      }

      // 移除可视域
      this.removeViewshed(cameraId); // 确保可视域也被移除

      // 从Map中移除
      if (removeFromMap) {
        this.cameras.delete(cameraId);
        this.viewsheds.delete(cameraId); // 确保 viewsheds Map 也清理
      }

      return true;
    } catch (error) {
      console.error(`移除摄像头 ${cameraId} 失败:`, error);
      return false;
    }
  }

  /**
   * 切换摄像头可见性 (只控制可视域的显示/隐藏)
   * @param {string} cameraId 摄像头ID
   * @param {boolean} visible 是否可见
   */
  toggleCamera(cameraId, visible) {
    try {
      // 获取摄像头实体，主要为了获取数据
      const cameraEntity = this.cameras.get(cameraId);
      if (!cameraEntity) {
          console.warn(`切换可见性时未找到摄像头实体: ${cameraId}`);
          return false;
      }

      // 切换可视域
      if (visible) {
        // 如果可视域已存在，则不重新创建，避免闪烁
        if (!this.viewsheds.has(cameraId)) {
            // 获取摄像头数据
            const cameraData = getCameraDataFromEntity(cameraEntity); // 使用导入的工具函数
            if (cameraData) {
                this.createAndStoreViewshed(cameraData); // 调用封装的创建和存储方法
            } else {
                 console.error(`无法从实体 ${cameraId} 获取摄像头数据`);
                 return false;
            }
        }
      } else {
        this.removeViewshed(cameraId); // 隐藏即移除可视域
      }

      // 更新实体中的 visible 属性 (如果需要的话)
      // 注意：这可能与 cameraData.visible 不同步，取决于业务逻辑
      if (cameraEntity.properties) {
          // 检查 properties 是否存在且可修改
          // cameraEntity.properties.visible = visible; // 这种方式可能无效，因为 properties 不是响应式的
      }


      return true;
    } catch (error) {
      console.error(`切换摄像头 ${cameraId} 可见性失败:`, error);
      return false;
    }
  }

  // ----------------------------------------------------
  // 内部辅助方法
  // ----------------------------------------------------

  /**
   * 创建并存储可视域到 Map
   * @param {Object} camera 摄像头数据
   */
  createAndStoreViewshed(camera) {
      // 先移除旧的，确保不会重复
      this.removeViewshed(camera.id);

      // 获取当前启用的摄像头数量和索引
      const activeCameras = this.getActiveCameras();
      const cameraIndex = activeCameras.findIndex(cam => cam.id === camera.id);
      const totalCameras = activeCameras.length;

      // 使用导入的函数创建可视域
      const viewshedObject = createViewshed(this.viewer, camera, {
          ...this.cameraConfig,
          visibleColor: Cesium.Color.GREEN.withAlpha(0.5), // 可见区域绿色
          invisibleColor: Cesium.Color.WHITE.withAlpha(0.5), // 不可见区域白色
          cameraIndex: cameraIndex >= 0 ? cameraIndex : 0,
          totalCameras: totalCameras > 0 ? totalCameras : 1
      });

      if (viewshedObject) {
          this.viewsheds.set(camera.id, viewshedObject);
      } else {
          console.error(`为摄像头 ${camera.id} 创建可视域彻底失败`);
      }
  }

  /**
   * 获取所有当前启用显示可视域的摄像头
   * @returns {Array} 活动摄像头数组
   */
  getActiveCameras() {
    const activeCameras = [];
    this.cameras.forEach((entity, id) => {
      // 检查该摄像头是否有对应的可视域
      if (this.viewsheds.has(id)) {
        // 从实体获取摄像头数据
        const cameraData = getCameraDataFromEntity(entity);
        if (cameraData) {
          activeCameras.push(cameraData);
        }
      }
    });
    return activeCameras;
  }

  /**
   * 移除摄像头可视域 (保留在主类中，因为它操作 this.viewsheds)
   * @param {string} cameraId 摄像头ID
   */
  removeViewshed(cameraId) {
    try {
      const viewshed = this.viewsheds.get(cameraId);
      if (!viewshed) return true; // 不存在视为成功移除

      if (viewshed instanceof CameraViewshedAnalysis) {
        // 是基于阴影贴图的高级可视域
        viewshed.clear();
      } else if (viewshed.type === 'simple' && typeof viewshed.clear === 'function') {
        // 是简化版的可视域 (有 clear 方法)
        viewshed.clear();
      } else if (viewshed.type === 'simple' && Array.isArray(viewshed.entities)) {
         // 兼容旧的简化版（无 clear 方法，直接移除实体）
         viewshed.entities.forEach(entity => {
            if (entity) {
                this.viewer.entities.remove(entity);
            }
         });
      } else {
          console.warn(`未知的可视域类型或结构，无法清理: ${cameraId}`, viewshed);
      }

      this.viewsheds.delete(cameraId); // 从 Map 中移除记录
      return true;
    } catch (error) {
      console.error(`移除摄像头 ${cameraId} 可视域失败:`, error);
      // 即使清理失败，也尝试从 Map 中删除，避免留下无效引用
      this.viewsheds.delete(cameraId);
      return false;
    }
  }


  // ----------------------------------------------------
  // 清理方法
  // ----------------------------------------------------

  /**
   * 清理所有资源
   */
  cleanup() {
    // 移除所有摄像头和可视域
    // 使用 Map 的 keys 或 values 进行迭代更安全
    const cameraIds = Array.from(this.cameras.keys());
    cameraIds.forEach(id => {
      this.removeCamera(id, true); // 确保从 Map 中移除
    });

    // 再次确认 Map 已清空
    this.cameras.clear();
    this.viewsheds.clear();
    console.log("CameraManagement 已清理");
  }

  // ----------------------------------------------------
  // 以下方法已被提取到其他模块，保留注释或移除
  // ----------------------------------------------------
  // createCameraEntity(camera) { ... } // 已提取到 cameraEntityCreator.js
  // computeEndPoint(startPosition, headingRadians, pitchRadians, distance) { ... } // 已提取到 cameraEntityCreator.js (或 cameraViewshedCreator.js)
  // createViewshed(camera) { ... } // 已提取到 cameraViewshedCreator.js
  // createSimpleViewshed(camera) { ... } // 已提取到 cameraViewshedCreator.js
  // createViewFrustum(...) { ... } // 已提取到 cameraViewshedCreator.js
  // createTriangle(...) { ... } // 已提取到 cameraViewshedCreator.js
  // createRectangle(...) { ... } // 已提取到 cameraViewshedCreator.js
  // createLine(...) { ... } // 已提取到 cameraViewshedCreator.js
  // computeCirclePositions(...) { ... } // 已提取到 cameraViewshedCreator.js
  // getCameraDataFromEntity(entity) { ... } // 已提取到 cameraUtils.js
}
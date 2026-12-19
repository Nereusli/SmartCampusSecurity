import * as Cesium from 'cesium';
import CameraViewshedAnalysis from './CameraViewshedAnalysis'; // 引入高级可视域分析类

// --- 几何图形创建辅助函数 ---

/**
 * 计算圆周上的点
 */
function computeCirclePositions(radius, segments) {
    const positions = [];
    for (let i = 0; i < segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        const x = radius * Math.cos(angle);
        const y = radius * Math.sin(angle);
        positions.push(new Cesium.Cartesian2(x, y));
    }
    return positions;
}

/**
 * 创建线实体
 */
function createLine(viewer, start, end, color = Cesium.Color.WHITE.withAlpha(0.7)) {
    return viewer.entities.add({
        polyline: {
            positions: [start, end],
            width: 1.5,
            material: color
        }
    });
}

/**
 * 创建四边形实体 (使用 PolylineVolume 模拟面)
 */
function createRectangle(viewer, topLeft, topRight, bottomRight, bottomLeft, material) {
    return viewer.entities.add({
        polygon: {
            hierarchy: new Cesium.PolygonHierarchy([topLeft, topRight, bottomRight, bottomLeft]),
            material: material,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND // 或者 NONE，取决于需求
        }
        // 使用 PolylineVolume 可能导致性能问题或视觉效果不佳，改用 Polygon
        // polylineVolume: {
        //   positions: [topLeft, topRight, bottomRight, bottomLeft, topLeft],
        //   shape: computeCirclePositions(0.1, 10), // 使用非常小的半径模拟面
        //   material: material
        // }
    });
}

/**
 * 创建三角形实体 (使用 Polygon 模拟面)
 */
function createTriangle(viewer, point1, point2, point3, material) {
     return viewer.entities.add({
        polygon: {
            hierarchy: new Cesium.PolygonHierarchy([point1, point2, point3]),
            material: material,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND // 或者 NONE
        }
        // 使用 PolylineVolume 可能导致性能问题或视觉效果不佳，改用 Polygon
        // polylineVolume: {
        //   positions: [point1, point2, point3, point1],
        //   shape: computeCirclePositions(0.1, 10), // 使用非常小的半径模拟面
        //   material: material
        // }
    });
}

/**
 * 根据方向和距离计算终点 (与 cameraEntityCreator 中一致，保持独立或共享)
 */
function computeEndPoint(startPosition, headingRadians, pitchRadians, distance) {
    const direction = new Cesium.Cartesian3();
    const cosPitch = Math.cos(pitchRadians);
    direction.x = Math.sin(headingRadians) * cosPitch; // East
    direction.y = Math.cos(headingRadians) * cosPitch; // North
    direction.z = Math.sin(pitchRadians);             // Up

    const transform = Cesium.Transforms.eastNorthUpToFixedFrame(startPosition);
    const worldDirection = Cesium.Matrix4.multiplyByPointAsVector(transform, direction, new Cesium.Cartesian3());
    Cesium.Cartesian3.normalize(worldDirection, worldDirection);

    const endPoint = Cesium.Cartesian3.add(
        startPosition,
        Cesium.Cartesian3.multiplyByScalar(worldDirection, distance, new Cesium.Cartesian3()),
        new Cesium.Cartesian3()
    );
    return endPoint;
}


/**
 * 创建视锥体（简化版可视域）
 */
function createViewFrustum(viewer, position, headingRadians, pitchRadians, distance, horizontalAngle, verticalAngle, cameraConfig) {
    const horizAngleRad = Cesium.Math.toRadians(horizontalAngle * 0.5);
    const vertAngleRad = Cesium.Math.toRadians(verticalAngle * 0.5);
    const entitiesArray = [];
    const apex = position;
    const centerPoint = computeEndPoint(position, headingRadians, pitchRadians, distance);

    // 计算视锥体的四个边缘点
    const topRightPoint = computeEndPoint(position, headingRadians + horizAngleRad, pitchRadians + vertAngleRad, distance);
    const topLeftPoint = computeEndPoint(position, headingRadians - horizAngleRad, pitchRadians + vertAngleRad, distance);
    const bottomRightPoint = computeEndPoint(position, headingRadians + horizAngleRad, pitchRadians - vertAngleRad, distance);
    const bottomLeftPoint = computeEndPoint(position, headingRadians - horizAngleRad, pitchRadians - vertAngleRad, distance);

    const visibleMaterial = cameraConfig.visibleColor; // 使用配置的颜色

    // 创建视锥体的面 (使用 Polygon)
    entitiesArray.push(createTriangle(viewer, apex, topLeftPoint, topRightPoint, visibleMaterial)); // 顶面
    entitiesArray.push(createRectangle(viewer, topLeftPoint, topRightPoint, bottomRightPoint, bottomLeftPoint, visibleMaterial)); // 底面
    entitiesArray.push(createTriangle(viewer, apex, topLeftPoint, bottomLeftPoint, visibleMaterial)); // 左侧面
    entitiesArray.push(createTriangle(viewer, apex, bottomRightPoint, topRightPoint, visibleMaterial)); // 右侧面
    entitiesArray.push(createTriangle(viewer, apex, bottomLeftPoint, bottomRightPoint, visibleMaterial)); // 底部

    // 创建边缘线
    const lineColor = Cesium.Color.WHITE.withAlpha(0.7);
    entitiesArray.push(createLine(viewer, apex, topRightPoint, lineColor));
    entitiesArray.push(createLine(viewer, apex, topLeftPoint, lineColor));
    entitiesArray.push(createLine(viewer, apex, bottomRightPoint, lineColor));
    entitiesArray.push(createLine(viewer, apex, bottomLeftPoint, lineColor));
    entitiesArray.push(createLine(viewer, topLeftPoint, topRightPoint, lineColor));
    entitiesArray.push(createLine(viewer, topRightPoint, bottomRightPoint, lineColor));
    entitiesArray.push(createLine(viewer, bottomRightPoint, bottomLeftPoint, lineColor));
    entitiesArray.push(createLine(viewer, bottomLeftPoint, topLeftPoint, lineColor));

    // 创建中心线
    entitiesArray.push(createLine(viewer, apex, centerPoint, Cesium.Color.YELLOW));

    return entitiesArray;
}

/**
 * 创建简化版可视域（作为备选方案）
 * @returns {Object} 包含类型和实体数组的对象
 */
function createSimpleViewshed(viewer, camera, cameraConfig) {
    const position = Cesium.Cartesian3.fromDegrees(
        camera.position.longitude,
        camera.position.latitude,
        camera.position.height
    );
    const headingRadians = Cesium.Math.toRadians(camera.heading || 0);
    const pitchRadians = Cesium.Math.toRadians(camera.pitch || -30);
    const viewDistance = camera.viewDistance || 500;

    // 配置视锥体颜色 - 使用可见为绿色，不可见为白色
    const visibleColor = cameraConfig.visibleColor || Cesium.Color.GREEN.withAlpha(0.5);
    const invisibleColor = Cesium.Color.WHITE.withAlpha(0.5); // 不可见区域使用白色

    const viewFrustumEntities = createViewFrustum(
        viewer,
        position,
        headingRadians,
        pitchRadians,
        viewDistance,
        camera.horizontalViewAngle || 90,
        camera.verticalViewAngle || 60,
        {
            ...cameraConfig,
            invisibleColor: invisibleColor // 确保使用白色
        }
    );

    return {
        type: 'simple',
        entities: viewFrustumEntities,
        clear: () => {
            viewFrustumEntities.forEach(entity => {
                if (entity) {
                    viewer.entities.remove(entity);
                }
            });
        }
    };
}

// --- 主创建函数 ---

/**
 * 创建摄像头可视域 (优先使用高级分析，失败则回退)
 * @param {Cesium.Viewer} viewer Cesium Viewer 实例
 * @param {Object} camera 摄像头数据对象
 * @param {Object} cameraConfig 摄像头配置
 * @returns {CameraViewshedAnalysis | Object | null} 返回创建的可视域实例或对象，失败返回 null
 */
export function createViewshed(viewer, camera, cameraConfig) {
    try {
        // 计算摄像头位置
        const position = Cesium.Cartesian3.fromDegrees(
            camera.position.longitude,
            camera.position.latitude,
            camera.position.height
        );

        // 使用新的可视域分析类
        const viewshedAnalysis = new CameraViewshedAnalysis(viewer, {
            id: camera.id,
            viewPosition: position,
            viewDistance: camera.viewDistance || 500,
            heading: camera.heading || 0,
            pitch: camera.pitch || -30,
            horizontalViewAngle: camera.horizontalViewAngle || 90,
            verticalViewAngle: camera.verticalViewAngle || 60,
            visibleAreaColor: cameraConfig.visibleColor,
            invisibleAreaColor: cameraConfig.invisibleColor
        });

        // 添加可视域
        const success = viewshedAnalysis.add();
        if (success) {
            return viewshedAnalysis; // 返回高级可视域实例
        } else {
            console.warn('高级可视域创建失败，尝试回退到简化版');
            // 如果 add 失败，尝试简化版
            return createSimpleViewshed(viewer, camera, cameraConfig);
        }

    } catch (error) {
        console.error('创建摄像头可视域失败:', error);
        // 如果新方法失败，回退到原始简化版本的方法
        try {
            console.log('回退创建简化可视域');
            return createSimpleViewshed(viewer, camera, cameraConfig);
        } catch (backupError) {
            console.error('回退创建简化可视域也失败:', backupError);
            return null; // 彻底失败
        }
    }
}

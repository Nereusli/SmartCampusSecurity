import * as Cesium from 'cesium';

/**
 * 根据方向和距离计算终点
 * @param {Cesium.Cartesian3} startPosition 起点
 * @param {number} headingRadians 航向角（弧度）
 * @param {number} pitchRadians 俯仰角（弧度）
 * @param {number} distance 距离
 * @returns {Cesium.Cartesian3} 终点
 */
function computeEndPoint(startPosition, headingRadians, pitchRadians, distance) {
    // 创建从起点出发的局部坐标系下的方向向量 (North-East-Down)
    const direction = new Cesium.Cartesian3();
    const cosPitch = Math.cos(pitchRadians);
    direction.x = Math.sin(headingRadians) * cosPitch; // East
    direction.y = Math.cos(headingRadians) * cosPitch; // North
    direction.z = Math.sin(pitchRadians);             // Up (Cesium uses East-North-Up)

    // 获取从局部ENU到世界坐标的变换矩阵
    const transform = Cesium.Transforms.eastNorthUpToFixedFrame(startPosition);

    // 将局部方向向量转换到世界坐标系
    const worldDirection = Cesium.Matrix4.multiplyByPointAsVector(transform, direction, new Cesium.Cartesian3());
    Cesium.Cartesian3.normalize(worldDirection, worldDirection);

    // 计算终点
    const endPoint = Cesium.Cartesian3.add(
        startPosition,
        Cesium.Cartesian3.multiplyByScalar(worldDirection, distance, new Cesium.Cartesian3()),
        new Cesium.Cartesian3()
    );

    return endPoint;
}


/**
 * 创建摄像头实体
 * @param {Cesium.Viewer} viewer Cesium Viewer 实例
 * @param {Object} camera 摄像头数据对象
 * @param {Object} cameraConfig 摄像头配置
 * @returns {Cesium.Entity} 摄像头实体
 */
export function createCameraEntity(viewer, camera, cameraConfig) {
    // 计算摄像头位置
    const position = Cesium.Cartesian3.fromDegrees(
        camera.position.longitude,
        camera.position.latitude,
        camera.position.height
    );

    // 创建摄像头朝向方向
    const headingRadians = Cesium.Math.toRadians(camera.heading || 0);
    const pitchRadians = Cesium.Math.toRadians(camera.pitch || -30);

    // 计算摄像头朝向（方向向量）
    const hpr = new Cesium.HeadingPitchRoll(headingRadians, pitchRadians, 0);
    const orientation = Cesium.Transforms.headingPitchRollQuaternion(position, hpr);

    // 创建摄像头实体
    const entity = viewer.entities.add({
        id: `camera-${camera.id}`,
        name: camera.name || `摄像头 ${camera.id}`,
        position: position,
        orientation: orientation,

        // 摄像头模型 - 使用简单的几何体表示
        box: {
            dimensions: new Cesium.Cartesian3(0.5, 0.8, 0.5),
            material: Cesium.Color.DARKGRAY,
        },

        // 摄像头朝向指示器
        polyline: {
            positions: [
                position,
                computeEndPoint(position, headingRadians, pitchRadians, 2.0) // 使用辅助函数计算终点
            ],
            width: 2,
            material: new Cesium.PolylineArrowMaterialProperty(Cesium.Color.YELLOW),
        },

        // 摄像头标签
        label: {
            text: camera.name || `摄像头 ${camera.id}`,
            font: '14px sans-serif',
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: cameraConfig.labelOffset,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },

        // 存储摄像头属性
        properties: {
            id: camera.id,
            name: camera.name,
            longitude: camera.position.longitude,
            latitude: camera.position.latitude,
            height: camera.position.height,
            heading: camera.heading,
            pitch: camera.pitch,
            viewDistance: camera.viewDistance,
            horizontalViewAngle: camera.horizontalViewAngle,
            verticalViewAngle: camera.verticalViewAngle,
            visible: camera.visible
        }
    });

    return entity;
}

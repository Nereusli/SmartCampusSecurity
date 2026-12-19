/**
 * 从实体中提取摄像头数据
 * @param {Cesium.Entity} entity 摄像头实体
 * @returns {Object | null} 摄像头数据对象或 null
 */
export function getCameraDataFromEntity(entity) {
    if (!entity || !entity.properties) return null;

    try {
        const properties = entity.properties;

        // 确保从 properties 中安全地获取值
        const getValue = (prop) => prop?.getValue ? prop.getValue() : undefined;

        return {
            id: getValue(properties.id),
            name: getValue(properties.name),
            position: {
                longitude: getValue(properties.longitude),
                latitude: getValue(properties.latitude),
                height: getValue(properties.height),
            },
            heading: getValue(properties.heading),
            pitch: getValue(properties.pitch),
            viewDistance: getValue(properties.viewDistance),
            horizontalViewAngle: getValue(properties.horizontalViewAngle),
            verticalViewAngle: getValue(properties.verticalViewAngle),
            visible: getValue(properties.visible) // 确保 visible 属性也被提取
        };
    } catch (error) {
        console.error('从实体获取摄像头数据失败:', error);
        return null;
    }
}

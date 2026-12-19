/**
 * 导出摄像头数据为 JSON 文件
 * @param {Array} camerasData - 摄像头数据数组
 * @returns {boolean} 是否成功触发下载
 */
export function exportCamerasToJson(camerasData) {
  if (!Array.isArray(camerasData)) {
    console.error("导出失败：输入数据必须是数组");
    return false;
  }
  try {
    const dataStr = JSON.stringify(camerasData, null, 2); // 格式化 JSON 输出
    const dataUri = `data:application/json;charset=utf-8,${encodeURIComponent(dataStr)}`;

    // 创建下载链接
    const exportFileDefaultName = `camera-data-${new Date().toISOString().slice(0, 10)}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.style.display = 'none'; // 隐藏元素
    document.body.appendChild(linkElement); // 需要添加到 DOM 才能触发点击
    linkElement.click();
    document.body.removeChild(linkElement); // 点击后移除

    return true;
  } catch (error) {
    console.error('导出摄像头数据失败:', error);
    return false;
  }
}

/**
 * 从文件导入摄像头数据
 * @param {File} file - 用户选择的文件对象
 * @param {Function} onSuccess - 导入成功的回调函数，接收导入的数据数组 (cameras)
 * @param {Function} onError - 导入失败的回调函数，接收错误信息 (errorMessage)
 */
export function importCamerasFromFile(file, onSuccess, onError) {
  if (!file) {
    onError("未选择文件");
    return;
  }

  // 检查文件类型 (可选，但推荐)
  if (!file.type.includes('json') && !file.name.endsWith('.json')) {
     onError("请选择 JSON 格式的文件 (.json)");
     return;
  }


  const reader = new FileReader();

  reader.onload = (e) => {
    try {
      const importedCameras = JSON.parse(e.target.result);

      if (!Array.isArray(importedCameras)) {
        throw new Error('无效的数据格式，期望得到一个数组');
      }

      // 可以在这里添加更详细的数据验证逻辑，检查每个 camera 对象的结构

      // 为没有 ID 的摄像头生成 ID
      const processedCameras = importedCameras.map(camera => {
        if (!camera.id) {
          // 生成一个相对唯一的 ID
          camera.id = Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
        }
        // 可以添加默认值或验证其他字段
        return camera;
      });

      onSuccess(processedCameras); // 调用成功回调

    } catch (error) {
      console.error('解析导入数据失败:', error);
      onError(`解析导入数据失败: ${error.message}`); // 调用失败回调
    }
  };

  reader.onerror = (e) => {
    console.error('读取文件失败:', e);
    onError("读取文件失败");
  };

  reader.readAsText(file); // 读取文件内容为文本
}

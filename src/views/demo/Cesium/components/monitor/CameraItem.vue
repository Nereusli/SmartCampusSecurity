<template>
  <div class="camera-item" ref="rootElement">
    <div class="camera-header" @click="toggleDetails">
      <div class="camera-name">
        <i class="camera-icon">📹</i>
        {{ editableCamera.name || `摄像头 ${editableCamera.id}` }}
      </div>
      <div class="camera-controls">
        <button class="toggle-btn" :class="{ active: editableCamera.visible }" @click.stop="toggleVisibility">
          {{ editableCamera.visible ? '可见' : '隐藏' }}
        </button>
        <span class="expand-icon">{{ isExpanded ? '▼' : '▶' }}</span>
      </div>
    </div>

    <div v-show="isExpanded" class="camera-details">
      <div class="parameter-group">
        <div class="parameter">
          <span class="param-label">ID:</span>
          <span class="param-value">{{ editableCamera.id }}</span>
        </div>
        <div class="parameter">
          <span class="param-label">名称:</span>
          <div class="param-input">
            <input type="text" v-model="editableCamera.name" @change="emitUpdate" />
          </div>
        </div>
      </div>

      <div class="parameter-group">
        <div class="parameter location">
          <span class="param-label">位置:</span>
          <div class="location-values">
            <div class="location-value">
              <span>经度: </span>{{ formatCoordinate(editableCamera.position?.longitude || editableCamera.longitude) }}°
            </div>
            <div class="location-value">
              <span>纬度: </span>{{ formatCoordinate(editableCamera.position?.latitude || editableCamera.latitude) }}°
            </div>
            <div class="location-value">
              <span>高度: </span>{{ formatHeight(editableCamera.position?.height || editableCamera.height) }}米
            </div>
          </div>
        </div>
      </div>

      <!-- 可视距离参数 -->
      <ParameterControl label="可视距离" unit="米" :min="50" :max="5000" :step="10" v-model="editableCamera.viewDistance"
        @update:modelValue="emitUpdate" />

      <!-- 水平视角参数 -->
      <ParameterControl label="水平视角" unit="°" :min="1" :max="360" :step="1" v-model="editableCamera.horizontalViewAngle"
        @update:modelValue="emitUpdate" />

      <!-- 垂直视角参数 -->
      <ParameterControl label="垂直视角" unit="°" :min="1" :max="179" :step="1" v-model="editableCamera.verticalViewAngle"
        @update:modelValue="emitUpdate" />

      <!-- 朝向角度参数 -->
      <ParameterControl label="朝向角度" unit="°" :min="0" :max="360" :step="1" v-model="editableCamera.heading"
        @update:modelValue="emitUpdate" />

      <!-- 俯仰角度参数 -->
      <ParameterControl label="俯仰角度" unit="°" :min="-90" :max="90" :step="1" v-model="editableCamera.pitch"
        @update:modelValue="emitUpdate" />

      <div class="camera-actions">
        <button class="action-btn delete-btn" @click="emitDelete">
          <i class="btn-icon">🗑️</i> 删除
        </button> <button class="action-btn save-btn" @click="emitSaveChanges" :disabled="isSaving">
          <i class="btn-icon">{{ isSaving ? '⏳' : '📇' }}</i>
          {{ isSaving ? '保存中...' : '保存修改' }}
        </button>
        <button class="action-btn focus-btn" @click="emitFocus">
          <i class="btn-icon">🔍</i> 定位
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, defineAsyncComponent, getCurrentInstance } from 'vue';
import { useMessage } from 'naive-ui';
import api from '@/api';

const message = useMessage();
const { proxy } = getCurrentInstance();
// 异步加载 ParameterControl 组件，避免循环依赖或提高性能
const ParameterControl = defineAsyncComponent(() =>
  import('./ParameterControl.vue')
);

const props = defineProps({
  camera: {
    type: Object,
    required: true
  },
  expanded: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['update', 'delete', 'toggle-visibility', 'focus', 'toggle-expand', 'save-success']);

const rootElement = ref(null); // Ref for the root element, useful for scrolling
const isExpanded = ref(props.expanded);
const isSaving = ref(false); // 保存状态

// 创建响应式副本以在组件内部修改，避免直接修改 prop
const editableCamera = reactive({ ...props.camera });

// 监听外部传入的 camera prop 变化，同步更新内部状态
watch(() => props.camera, (newCamera) => {
  Object.assign(editableCamera, newCamera);
}, { deep: true });

// 监听外部传入的 expanded prop 变化
watch(() => props.expanded, (newVal) => {
  isExpanded.value = newVal;
});

// 切换详情展开/收起
const toggleDetails = () => {
  isExpanded.value = !isExpanded.value;
  emit('toggle-expand', editableCamera.id, isExpanded.value);
};

// 触发更新事件
const emitUpdate = () => {
  // 可以在这里添加防抖逻辑
  emit('update', { ...editableCamera }); // 传递副本
};

// 安全的消息提示函数
const showMessage = (type, content) => {
  if (proxy && proxy.$message) {
    proxy.$message[type](content);
  } else if (window.$message) {
    window.$message[type](content);
  } else {
    console.log(`${type.toUpperCase()}: ${content}`);
  }
};

// 安全的对话框函数
const showDialog = (options) => {
  return new Promise((resolve, reject) => {
    if (proxy && proxy.$dialog) {
      proxy.$dialog.confirm(options);
    } else if (window.$dialog) {
      window.$dialog.confirm(options);
    } else {
      // 降级到原生 confirm
      const confirmed = window.confirm(options.content || '确认操作？');
      if (confirmed && options.confirm) {
        options.confirm();
      } else if (!confirmed && options.cancel) {
        options.cancel();
      }
    }
  });
};

// 触发删除事件 - 使用安全的对话框
const emitDelete = () => {
  if (editableCamera.id) {
    // 如果摄像头有ID（来自数据库）
    showDialog({
      title: '删除摄像头',
      content: `确定要删除摄像头"${editableCamera.name}"吗？\n\n此操作将同时从数据库中删除该摄像头。`,
      positiveText: '确定删除',
      negativeText: '取消',
      type: 'warning',
      async confirm() {
        try {
          // 尝试从数据库删除
          const result = await api.deleteCamera(editableCamera.id);
          if (result.code === 0) {
            // 数据库删除成功
            showMessage('success', '摄像头删除成功');
            emit('delete', editableCamera.id);
          } else {
            // 数据库删除失败，询问是否只删除本地
            showDialog({
              title: '删除失败',
              content: `数据库删除失败: ${result.message}\n\n是否只删除本地显示的摄像头？`,
              positiveText: '删除本地',
              negativeText: '取消',
              type: 'error',
              confirm() {
                emit('delete', editableCamera.id);
                showMessage('info', '已删除本地摄像头');
              },
              cancel() {
                showMessage('info', '已取消删除');
              }
            });
          }
        } catch (error) {
          console.error('删除摄像头失败:', error);
          // API调用失败，询问是否只删除本地
          showDialog({
            title: '删除失败',
            content: `删除失败: ${error.response?.data?.message || error.message}\n\n是否只删除本地显示的摄像头？`,
            positiveText: '删除本地',
            negativeText: '取消',
            type: 'error',
            confirm() {
              emit('delete', editableCamera.id);
              showMessage('info', '已删除本地摄像头');
            },
            cancel() {
              showMessage('info', '已取消删除');
            }
          });
        }
      },
      cancel() {
        showMessage('info', '已取消删除');
      }
    });
  } else {
    // 没有ID，直接删除本地摄像头
    showDialog({
      title: '删除摄像头',
      content: `确定要删除摄像头"${editableCamera.name}"吗？`,
      positiveText: '确定',
      negativeText: '取消',
      type: 'warning',
      confirm() {
        emit('delete', editableCamera.id || Date.now());
        showMessage('success', '摄像头删除成功');
      },
      cancel() {
        showMessage('info', '已取消删除');
      }
    });
  }
};

// 触发切换可见性事件
const toggleVisibility = () => {
  editableCamera.visible = !editableCamera.visible; // 先更新内部状态
  emit('toggle-visibility', editableCamera.id, editableCamera.visible);
  emitUpdate(); // 同时触发更新以保存状态
};

// 触发定位事件
const emitFocus = () => {
  emit('focus', { ...editableCamera }); // 传递副本
};
// 判断摄像头是否来自数据库
const isFromDatabase = () => {
  // 方法1: 检查是否有 fromDatabase 标记
  if (editableCamera.fromDatabase !== undefined) {
    return editableCamera.fromDatabase;
  }

  // 方法2: 检查是否有数据库特有的字段

  if (editableCamera.description || editableCamera.enable) {
    return true;
  }
  // 默认认为是前端创建的
  return false;
};


// 保存摄像头修改
const emitSaveChanges = async () => {
  if (isSaving.value) return;

  try {
    isSaving.value = true;

    // 构建保存数据，移除不需要的字段
    const saveData = {
      name: editableCamera.name,
      longitude: editableCamera.position?.longitude || editableCamera.longitude,
      latitude: editableCamera.position?.latitude || editableCamera.latitude,
      height: editableCamera.position?.height || editableCamera.height,
      horizontalViewAngle: editableCamera.horizontalViewAngle,
      verticalViewAngle: editableCamera.verticalViewAngle,
      heading: editableCamera.heading,
      pitch: editableCamera.pitch,
      viewDistance: editableCamera.viewDistance,
      enable: editableCamera.enable !== undefined ? editableCamera.enable : true,
      description: editableCamera.description || ''
    };

    let result;
    const fromDB = isFromDatabase();
    console.log('来自数据库:', fromDB);
    if (fromDB) {
      // 更新现有摄像头
      result = await api.updateCamera(editableCamera.id, saveData);
    } else {
      // 创建新摄像头
      result = await api.createCamera(saveData);
    }

    if (result.code === 0) {
      message.success(editableCamera.id ? '摄像头更新成功' : '摄像头创建成功');

      // 更新本地数据
      if (result.data) {
        Object.assign(editableCamera, {
          ...editableCamera,
          ...result.data,
          id: result.data.id
        });
      }

      // 通知父组件保存成功
      emit('save-success', { ...editableCamera });
    } else {
      message.error(result.message || '保存失败');
    }
  } catch (error) {
    console.error('保存摄像头失败:', error);
    message.error(error.response?.data?.message || '保存失败，请检查网络连接');
  } finally {
    isSaving.value = false;
  }
};

// 格式化函数
const formatCoordinate = (value) => (value !== undefined && value !== null ? value.toFixed(6) : 'N/A');
const formatHeight = (value) => (value !== undefined && value !== null ? value.toFixed(2) : 'N/A');

// 暴露根元素给父组件，用于滚动定位
defineExpose({
  rootElement
});
</script>

<style scoped>
/* 仅包含 CameraItem 相关的样式 */
.camera-item {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.camera-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.2s;
}

.camera-header:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.camera-name {
  display: flex;
  align-items: center;
  font-weight: 500;
}

.camera-icon {
  margin-right: 8px;
  font-style: normal;
}

.camera-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toggle-btn {
  background-color: rgba(255, 255, 255, 0.1);
  border: none;
  border-radius: 4px;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  padding: 4px 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.toggle-btn.active {
  background-color: rgba(124, 255, 203, 0.3);
  color: rgba(124, 255, 203, 0.9);
}

.expand-icon {
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  width: 16px;
  text-align: center;
}

.camera-details {
  padding: 15px;
  background-color: rgba(0, 0, 0, 0.15);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.parameter-group {
  margin-bottom: 15px;
}

.parameter {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
  min-height: 34px;
}

.param-label {
  width: 80px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.75);
  flex-shrink: 0;
  margin-right: 10px;
}

.param-value {
  font-size: 14px;
  color: white;
}

.param-input {
  flex: 1;
  display: flex;
  align-items: center;
}

.param-input input[type="text"] {
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  padding: 6px 8px;
  font-size: 14px;
  width: 100%;
}

.location {
  flex-direction: column;
  align-items: flex-start;
}

.location-values {
  margin-left: 90px;
  /* 与 param-label 宽度一致 */
  width: calc(100% - 90px);
}

.location-value {
  font-size: 13px;
  margin-bottom: 4px;
  display: flex;
  justify-content: space-between;
}

.location-value span {
  color: rgba(255, 255, 255, 0.8);
}

.camera-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.action-btn {
  background: rgba(0, 0, 0, 0.2);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  padding: 8px 12px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.action-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.3);
  border-color: rgba(255, 255, 255, 0.3);
}

.delete-btn {
  background: rgba(244, 67, 54, 0.15);
  border-color: rgba(244, 67, 54, 0.3);
}

.delete-btn:hover {
  background: rgba(244, 67, 54, 0.25);
  border-color: rgba(244, 67, 54, 0.5);
}


.focus-btn {
  flex: 1;
}

.save-btn {
  flex: 1;
}

.save-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.save-btn:disabled:hover {
  background: rgba(0, 0, 0, 0.2);
  border-color: rgba(255, 255, 255, 0.2);
}

.btn-icon {
  margin-right: 5px;
  font-style: normal;
}
</style>

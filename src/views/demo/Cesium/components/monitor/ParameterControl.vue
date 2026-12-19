<template>
  <div class="parameter">
    <span class="param-label">{{ label }}:</span>
    <div class="param-control" :class="{ horizontal: layout === 'horizontal' }">
      <div class="slider-container" @wheel.prevent="handleWheel">
        <input
          type="range"
          :min="min"
          :max="max"
          :step="step"
          v-model.number="internalValue"
          @input="updateValue"
        />
        <div class="range-values">
          <span>{{ min }}</span>
          <span>{{ max }}</span>
        </div>
      </div>
      <div class="input-with-unit">
        <input
          class="numeric-input"
          type="number"
          :min="min"
          :max="max"
          :step="step"
          v-model.number="internalValue"
          @change="validateValue"
        />
        <span class="unit">{{ unit }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';

const props = defineProps({
  modelValue: {
    type: Number,
    required: true
  },
  label: {
    type: String,
    required: true
  },
  unit: {
    type: String,
    default: ''
  },
  min: {
    type: Number,
    default: 0
  },
  max: {
    type: Number,
    default: 100
  },
  step: {
    type: Number,
    default: 1
  },
  layout: {
    type: String,
    default: 'vertical' // 'vertical' 或 'horizontal'
  }
});

const emit = defineEmits(['update:modelValue']);

// 内部值，用于双向绑定
const internalValue = ref(props.modelValue);

// 监听props变化，同步内部值
watch(() => props.modelValue, (newValue) => {
  internalValue.value = newValue;
});

// 监听内部值变化，更新到父组件
watch(() => internalValue.value, (newValue) => {
  emit('update:modelValue', Number(newValue));
});

// 定义updateValue函数，用于处理输入事件
const updateValue = () => {
  // 确保值在有效范围内
  if (internalValue.value < props.min) {
    internalValue.value = props.min;
  } else if (internalValue.value > props.max) {
    internalValue.value = props.max;
  }
  
  // 发出更新事件
  emit('update:modelValue', Number(internalValue.value));
};

// 验证输入值
const validateValue = () => {
  // 确保是数字
  if (isNaN(internalValue.value)) {
    internalValue.value = props.min;
  }
  
  // 确保在范围内
  updateValue();
};

// 鼠标滚轮调整值
const handleWheel = (event) => {
  // 根据滚轮方向增加或减少值
  const direction = event.deltaY < 0 ? 1 : -1;
  internalValue.value += direction * props.step;
  
  // 验证并更新值
  updateValue();
};
</script>

<style scoped>
.parameter {
  display: flex;
  align-items: flex-start;
  margin-bottom: 15px;
}

.param-label {
  width: 80px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.75);
  padding-top: 8px;
}

.param-control {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.param-control.horizontal {
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.slider-container {
  position: relative;
  width: 100%;
  padding-bottom: 15px;
  cursor: pointer;
}

.slider-container input[type="range"] {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 3px;
  outline: none;
  cursor: pointer;
  transition: background 0.2s;
}

.slider-container input[type="range"]:hover {
  background: rgba(0, 0, 0, 0.4);
}

.slider-container input[type="range"]::-webkit-slider-runnable-track {
  width: 100%;
  height: 6px;
  cursor: pointer;
  background: linear-gradient(to right, rgba(124, 255, 203, 0.4), rgba(124, 255, 203, 0.8));
  border-radius: 3px;
}

.slider-container input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  height: 16px;
  background: #7cffcb;
  border-radius: 50%;
  cursor: pointer;
  margin-top: -5px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  transition: transform 0.15s ease-in-out, box-shadow 0.15s ease-in-out;
}

.slider-container input[type="range"]::-webkit-slider-thumb:hover {
  transform: scale(1.15);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
}

.slider-container input[type="range"]::-webkit-slider-thumb:active {
  transform: scale(0.95);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.slider-container input[type="range"]::-moz-range-track {
  width: 100%;
  height: 6px;
  cursor: pointer;
  background: linear-gradient(to right, rgba(124, 255, 203, 0.4), rgba(124, 255, 203, 0.8));
  border-radius: 3px;
}

.slider-container input[type="range"]::-moz-range-thumb {
  width: 16px;
  height: 16px;
  background: #7cffcb;
  border-radius: 50%;
  cursor: pointer;
  border: none;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  transition: transform 0.15s ease-in-out, box-shadow 0.15s ease-in-out;
}

.range-values {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.7);
  margin-top: 4px;
  position: absolute;
  width: 100%;
  bottom: 0;
}

.input-with-unit {
  display: flex;
  align-items: center;
  background-color: rgba(0, 0, 0, 0.3);
  border-radius: 4px;
  padding: 5px 8px;
  width: auto;
  min-width: 90px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  transition: border-color 0.2s, background-color 0.2s;
}

.input-with-unit:focus-within {
  background-color: rgba(0, 0, 0, 0.4);
  border-color: rgba(124, 255, 203, 0.5);
}

.numeric-input {
  background: transparent;
  border: none;
  color: white;
  font-size: 13px;
  width: 50px;
  text-align: right;
  padding: 2px 4px;
  outline: none;
  margin: 0;
  -moz-appearance: textfield;
  -webkit-appearance: none;
  appearance: none;
}

.numeric-input::-webkit-inner-spin-button,
.numeric-input::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.unit {
  color: rgba(255, 255, 255, 0.6);
  font-size: 13px;
  margin-left: 3px;
  user-select: none;
  min-width: 12px;
}

@media (max-width: 500px) {
  .param-control.horizontal {
    flex-direction: column;
    align-items: flex-start;
  }

  .slider-container {
    width: 100%;
  }

  .input-with-unit {
    width: 100px;
  }
}
</style>

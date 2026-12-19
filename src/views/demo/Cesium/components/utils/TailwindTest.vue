<template>
  <div class="test-card">
    <h2 class="test-title">Tailwind 测试</h2>
    <div class="flex flex-col gap-2 mb-4">
      <div class="bg-blue-500 text-white p-2 rounded">蓝色背景白色文字</div>
      <div class="bg-green-500 text-white p-2 rounded">绿色背景白色文字</div>
      <div class="bg-red-500 text-white p-2 rounded">红色背景白色文字</div>
    </div>
    <button class="test-button" @click="$emit('close')">
      关闭测试
    </button>
  </div>
</template>

<style scoped>
.test-card {
  position: absolute;
  top: 350px;
  left: 10px;
  background: white;
  padding: 1rem;
  border-radius: 0.5rem;
  box-shadow: 0 4px 6px rgba(0,0,0,0.1);
  width: 220px;
  z-index: 10000;
}

.test-title {
  font-size: 1rem;
  font-weight: bold;
  margin-bottom: 0.5rem;
  color: #333;
}

.test-button {
  background-color: #f3f4f6;
  color: #374151;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 0.25rem;
  font-size: 0.875rem;
  cursor: pointer;
}

.test-button:hover {
  background-color: #e5e7eb;
}
</style>

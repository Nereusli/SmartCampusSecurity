export default {
  mounted(el, binding) {
    const options = binding.value || {}
    const handleSelector = options.handle || null

    let handle = handleSelector ? el.querySelector(handleSelector) : el
    if (!handle)
      handle = el

    handle.style.cursor = 'move'
    handle.style.userSelect = 'none'

    let startX, startY, initialLeft, initialTop
    let isDragging = false

    const startDrag = (e) => {
      // 阻止事件冒泡和默认行为
      e.stopPropagation()

      // 如果点击的是按钮，不启动拖动
      if (e.target.tagName === 'BUTTON' || e.target.closest('button')) {
        return
      }

       // 获取当前元素的计算样式位置
      const computedStyle = window.getComputedStyle(el)
      initialLeft = parseInt(computedStyle.left) || 0
      initialTop = parseInt(computedStyle.top) || 0

      startX = e.clientX
      startY = e.clientY

      isDragging = true

      // 添加全局事件监听
      document.addEventListener('mousemove', doDrag)
      document.addEventListener('mouseup', stopDrag)
    }

    const doDrag = (e) => {
      if (!isDragging)
        return

      // 计算新位置
      const dx = e.clientX - startX
      const dy = e.clientY - startY

      // 设置新位置
      el.style.position = 'absolute'
      el.style.left = `${initialLeft + dx}px`
      el.style.top = `${initialTop + dy}px`
      el.style.right = 'auto'
      el.style.bottom = 'auto'
      el.style.margin = '0'
    }

    const stopDrag = () => {
      isDragging = false
      document.removeEventListener('mousemove', doDrag)
      document.removeEventListener('mouseup', stopDrag)
    }

    // 设置初始位置为绝对定位
    el.style.position = 'absolute'

    // 添加鼠标按下事件监听器
    handle.addEventListener('mousedown', startDrag)

    // 保存移除事件监听器的函数以便清除
    el._draggableCleanup = () => {
      handle.removeEventListener('mousedown', startDrag)
    }
  },

  beforeUnmount(el) {
    // 清理事件监听器
    if (el._draggableCleanup) {
      el._draggableCleanup()
      delete el._draggableCleanup
    }
  },
}

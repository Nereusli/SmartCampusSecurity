<script>
/**
 * Vue自定义指令 - 使元素可拖拽
 * 参数说明：
 *   handle: 可选，指定拖拽句柄的选择器，如果不提供则整个元素可拖拽
 *   zIndex: 可选，设置拖拽时的z-index值，默认为1000
 *   onDragStart: 可选，拖拽开始回调函数
 *   onDragEnd: 可选，拖拽结束回调函数
 */

export default {
  install(app) {
    app.directive('draggable', {
      mounted(el, binding) {
        // 初始化拖拽状态
        initDraggable(el, binding.value || {})
      },
      // 在与元素解绑时调用
      unmounted(el) {
        // 清理事件监听
        removeDraggable(el)
      },
      // 当指令的值更新时调用
      updated(el, binding) {
        // 重新初始化拖拽
        removeDraggable(el)
        initDraggable(el, binding.value || {})
      },
    })
  },
}

// 初始化拖拽
function initDraggable(el, options = {}) {
  // 保存原始样式以便恢复
  const originalStyle = {
    position: el.style.position,
    zIndex: el.style.zIndex,
    transform: el.style.transform,
    transition: el.style.transition,
    // 移除width和height的保存，这样不会在拖拽时重设元素大小
  }

  // 确保元素可以定位，使用absolute而非relative
  if (getComputedStyle(el).position === 'static') {
    el.style.position = 'absolute'
  }

  // 记录元素的初始位置
  const rect = el.getBoundingClientRect()

  el._draggable = {
    options,
    startX: 0,
    startY: 0,
    startLeft: rect.left,
    startTop: rect.top,
    lastX: rect.left,
    lastY: rect.top,
    dragging: false,
    originalStyle,
    originalZIndex: el.style.zIndex || 'auto',
    dragZIndex: options.zIndex || 10000,
    // 添加移动距离追踪
    moved: false,
    moveThreshold: options.moveThreshold || 5, // 移动阈值，小于此值视为点击而非拖拽
  }

  // 设置初始位置
  if (!el.style.left) {
    el.style.left = `${rect.left}px`
  }
  if (!el.style.top) {
    el.style.top = `${rect.top}px`
  }

  // 移除对宽度和高度的设置，让组件使用自己的固定宽高
  // if (!el.style.width) {
  //   el.style.width = rect.width + 'px';
  // }
  // if (!el.style.height) {
  //   el.style.height = rect.height + 'px';
  // }

  // 获取拖拽句柄
  const handle = options.handle ? el.querySelector(options.handle) : el

  if (!handle) {
    console.warn(`Draggable handle not found: ${options.handle}`)
    return
  }

  // 保存原始handle样式并添加标识
  handle.setAttribute('data-draggable-handle', 'true')
  handle._originalCursor = handle.style.cursor
  handle.style.cursor = 'move'
  handle.style.userSelect = 'none'

  try {
    // 尝试从localStorage恢复位置
    restorePosition(el)
  }
  catch (e) {
    console.warn('恢复位置失败:', e)
  }

  // 添加拖拽开始事件
  handle.addEventListener('mousedown', onDragStart.bind(null, el))
}

// 清理拖拽
function removeDraggable(el) {
  if (!el._draggable)
    return

  const handle = el._draggable.options.handle ? el.querySelector(el._draggable.options.handle) : el

  if (handle) {
    handle.removeEventListener('mousedown', onDragStart.bind(null, el))
    handle.removeAttribute('data-draggable-handle')
    // 恢复原始cursor
    if (handle._originalCursor !== undefined) {
      handle.style.cursor = handle._originalCursor
      delete handle._originalCursor
    }
  }

  document.removeEventListener('mousemove', el._draggable.onDragMove)
  document.removeEventListener('mouseup', el._draggable.onDragEnd)

  delete el._draggable
}

// 拖拽开始处理函数
function onDragStart(el, event) {
  if (event.button !== 0)
    return // 只响应左键点击

  // 检查目标元素是否是拖拽句柄或其内部元素
  const handle = el._draggable.options.handle ? el.querySelector(el._draggable.options.handle) : el
  if (!isDescendantOf(event.target, handle)) {
    return // 如果点击的不是句柄区域，则不处理
  }

  // 阻止事件冒泡和默认行为
  event.stopPropagation()

  const draggable = el._draggable
  if (!draggable)
    return

  // 记录起始位置
  draggable.startX = event.clientX
  draggable.startY = event.clientY

  // 获取当前元素的位置
  const rect = el.getBoundingClientRect()
  draggable.startLeft = rect.left
  draggable.startTop = rect.top
  draggable.dragging = true
  draggable.moved = false // 重置移动标志

  // 创建拖动和结束事件处理函数
  draggable.onDragMove = onDragMove.bind(null, el)
  draggable.onDragEnd = onDragEnd.bind(null, el)

  // 添加事件监听
  document.addEventListener('mousemove', draggable.onDragMove)
  document.addEventListener('mouseup', draggable.onDragEnd)

  // 调用拖拽开始回调
  if (typeof draggable.options.onDragStart === 'function') {
    draggable.options.onDragStart(el, event)
  }
}

// 拖拽过程处理函数
function onDragMove(el, event) {
  const draggable = el._draggable
  if (!draggable || !draggable.dragging)
    return

  event.preventDefault()
  event.stopPropagation()

  // 计算移动距离
  const dx = event.clientX - draggable.startX
  const dy = event.clientY - draggable.startY

  // 检查是否达到了拖拽阈值
  const distance = Math.sqrt(dx * dx + dy * dy)
  if (distance >= draggable.moveThreshold) {
    // 如果达到阈值，标记为已移动，并应用拖拽样式
    if (!draggable.moved) {
      draggable.moved = true
      el.classList.add('dragging')
      el.style.zIndex = draggable.dragZIndex
    }

    // 计算新位置
    const newLeft = draggable.startLeft + dx
    const newTop = draggable.startTop + dy

    // 应用新位置
    el.style.left = `${newLeft}px`
    el.style.top = `${newTop}px`

    // 保存最后位置
    draggable.lastX = newLeft
    draggable.lastY = newTop

    // 确保元素不会被拖出可视区域太多
    keepInViewport(el)
  }
}

// 拖拽结束处理函数
function onDragEnd(el, event) {
  const draggable = el._draggable
  if (!draggable)
    return

  // 移除事件监听
  document.removeEventListener('mousemove', draggable.onDragMove)
  document.removeEventListener('mouseup', draggable.onDragEnd)

  // 如果拖拽过程中实际移动了组件
  if (draggable.moved) {
    el.classList.remove('dragging')

    // 保持z-index较高，确保组件可见
    el.style.zIndex = '999'

    // 保存最后位置到localStorage
    try {
      const id = el.id || el.classList[0] || 'draggable-element'
      localStorage.setItem(`draggable-${id}-position`, JSON.stringify({
        left: draggable.lastX,
        top: draggable.lastY,
      }))
    }
    catch (e) {
      console.warn('无法保存组件位置:', e)
    }

    // 调用拖拽结束回调
    if (typeof draggable.options.onDragEnd === 'function') {
      draggable.options.onDragEnd(el, event)
    }
  }
  else {
    // 如果只是点击而非拖拽，不做任何位置处理
    console.log('点击操作，未发生拖拽')
  }

  // 重置拖拽状态
  draggable.dragging = false
  draggable.moved = false
}

// 确保元素不会被拖出可视区域太多
function keepInViewport(el) {
  const rect = el.getBoundingClientRect()
  const viewWidth = window.innerWidth
  const viewHeight = window.innerHeight

  // 保持元素至少有30%在可视区域内
  const minVisiblePercent = 0.3
  const minVisibleWidth = rect.width * minVisiblePercent
  const minVisibleHeight = rect.height * minVisiblePercent

  // 计算左边界
  if (rect.right - minVisibleWidth < 0) {
    el.style.left = `${-rect.width + minVisibleWidth}px`
  }

  // 计算上边界
  if (rect.bottom - minVisibleHeight < 0) {
    el.style.top = `${-rect.height + minVisibleHeight}px`
  }

  // 计算右边界
  if (rect.left + minVisibleWidth > viewWidth) {
    el.style.left = `${viewWidth - minVisibleWidth}px`
  }

  // 计算下边界
  if (rect.top + minVisibleHeight > viewHeight) {
    el.style.top = `${viewHeight - minVisibleHeight}px`
  }
}

// 尝试从localStorage恢复位置
function restorePosition(el) {
  try {
    const id = el.id || el.classList[0] || 'draggable-element'
    const savedPosition = localStorage.getItem(`draggable-${id}-position`)

    if (savedPosition) {
      const { left, top } = JSON.parse(savedPosition)
      el.style.left = `${left}px`
      el.style.top = `${top}px`
    }
  }
  catch (e) {
    console.warn('无法恢复组件位置:', e)
  }
}

// 工具函数：检查一个元素是否是另一个元素的后代或自身
function isDescendantOf(child, parent) {
  if (child === parent)
    return true
  let node = child.parentNode
  while (node !== null) {
    if (node === parent)
      return true
    node = node.parentNode
  }
  return false
}
</script>

<style>
/* 拖拽组件基础样式 */
[v-draggable] {
  /* 保持原始尺寸 */
  box-sizing: border-box !important;
  /* 确保组件不因拖拽而延伸 */
  max-height: 85vh !important;
  overflow: auto !important;
  /* 防止元素被拖拽时拉伸 */
  resize: none !important;
}

/* 拖拽时的样式 */
.dragging {
  opacity: 0.9;
  box-shadow: 0 0 15px rgba(0, 0, 0, 0.3) !important;
  transition: none !important;
  pointer-events: none !important;
}

/* 确保拖拽句柄样式正确 */
[v-draggable] [data-draggable-handle='true'],
[v-draggable] .drag-handle {
  cursor: move !important;
  user-select: none !important;
}

/* 确保按钮在拖拽句柄内部仍然可点击 */
[v-draggable] button,
[v-draggable] select,
[v-draggable] input,
[v-draggable] a {
  cursor: pointer;
  pointer-events: auto !important;
  flex: 0 0 auto !important; /* 防止在flex布局中被拉伸 */
  box-sizing: content-box !important; /* 确保大小计算正确 */
  max-width: 100% !important; /* 限制最大宽度 */
  transform: none !important; /* 防止被变形 */
  display: inline-block !important; /* 保持按钮原有大小 */
}

/* 确保组件内部滚动正常工作 */
[v-draggable] [class*='content'],
[v-draggable] [class*='body'] {
  overflow: auto !important;
}

/* 修复特定组件样式 */
.coordinate-display {
  width: 350px !important; /* 固定宽度 */
  height: auto !important;
  max-height: 300px !important;
  min-width: unset !important; /* 覆盖之前的min-width */
}

.imagery-selector {
  width: 250px !important; /* 固定宽度 */
  height: auto !important; /* 修复：将"重要"改为"important" */
  min-width: unset !important; /* 覆盖之前的min-width */
}

.view-mode-switcher {
  width: auto !important;
  height: auto !important;
}

.ui-env-checker {
  width: auto !important;
  height: auto !important;
}

.ui-env-checker .content {
  width: 450px !important; /* 增加系统信息内容区域宽度 */
  max-width: 450px !important;
}

.data-loader {
  width: 320px !important; /* 固定宽度 */
  max-height: 80vh !important;
  height: auto !important;
}
</style>

<template>
  <!-- 该组件不需要渲染任何内容，只提供指令和样式 -->
</template>

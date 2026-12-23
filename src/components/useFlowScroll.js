import { ref, watch } from 'vue'

// 流程图和轮次选择器共用同一个原生滚动区，触屏和左右触控板手势由浏览器处理。
export function useFlowScroll(view, mode) {
  const root = ref(null)
  const overflow = ref(false)
  const left = ref(false)
  const right = ref(false)
  const arrowTop = ref(0)
  const position = ref(0)
  const limit = ref(0)
  const thumb = ref(0)
  let port
  const behavior = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'

  function seek(event) {
    port.scrollLeft = Number(event.target.value)
  }
  function move(direction) {
    port.scrollBy({ left: direction * Math.max(100, port.clientWidth - 130), behavior: behavior() })
  }

  // 优先定位活动分支矩形，其次定位主线圆环。历史视图没有活动矩形时定位到主线挂接点。
  function center(smooth) {
    const marker = port.querySelector('.hp-map rect[stroke-width="1.5"]') ||
      port.querySelector('.hp-map circle[r="13"]')
    const box = marker?.getBoundingClientRect()
    const x = box ? port.scrollLeft + box.left + box.width / 2 -
      port.getBoundingClientRect().left - port.clientWidth / 2 : 0
    port.scrollTo({ left: x, behavior: smooth ? behavior() : 'instant' })
  }

  watch([root, () => view.value.progress, mode], ([el, p, layout], old, cleanup) => {
    if (!el || !p) {
      overflow.value = false
      return
    }
    port = el.querySelector('.plan-progress > section')
    if (layout !== 'scroll') {
      port.scrollLeft = 0
      overflow.value = false
      return
    }
    const canvas = el.querySelector('.hp-canvas')
    const previous = old[1]
    let focus = old[2] !== layout || !old[0] || !previous || ['planNo', 'currentNode', 'currentRound'].some(k => previous[k] !== p[k])
    let frame
    let lastWidth = 0
    function sync() {
      const max = port.scrollWidth - port.clientWidth
      limit.value = max
      position.value = port.scrollLeft
      thumb.value = Math.max(32, (port.clientWidth - 28) * port.clientWidth / port.scrollWidth)
      overflow.value = max > 1
      left.value = port.scrollLeft > 1
      right.value = port.scrollLeft < max - 1
    }
    function measure() {
      if (!port.clientWidth) return
      const svg = canvas.querySelector('.hp-map')
      const y = svg.viewBox.baseVal.y
      arrowTop.value = svg.getBoundingClientRect().top - el.getBoundingClientRect().top + 40 - y
      // SVG 会在渲染器自身的 ResizeObserver 中重新布局，等待新坐标生效。
      if (focus || (lastWidth && lastWidth !== port.clientWidth)) {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => { center(false); sync() })
      }
      lastWidth = port.clientWidth
      focus = false
      sync()
    }
    const observer = new ResizeObserver(measure)
    observer.observe(port)
    observer.observe(canvas)
    const events = new AbortController()
    const opts = { signal: events.signal }
    port.addEventListener('scroll', sync, opts)
    // 纵向滚轮只在画布还能沿对应方向移动时接管，边界继续滚动页面。
    port.addEventListener('wheel', e => {
      if (e.ctrlKey || e.shiftKey || e.deltaX || !e.target.closest('.hp-map') ||
          !(e.deltaY > 0 ? right.value : left.value)) return
      e.preventDefault()
      port.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? port.clientWidth : 1)
    }, { ...opts, passive: false })
    let drag
    port.addEventListener('pointerdown', e => {
      if (!overflow.value || e.pointerType !== 'mouse' || e.button || !e.target.closest('.hp-map')) return
      port.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, start: e.clientX + port.scrollLeft }
    }, opts)
    port.addEventListener('pointermove', e => {
      if (drag?.id === e.pointerId) port.scrollLeft = drag.start - e.clientX
    }, opts)
    port.addEventListener('lostpointercapture', () => { drag = null }, opts)
    cleanup(() => {
      cancelAnimationFrame(frame)
      events.abort()
      observer.disconnect()
    })
  }, { flush: 'post' })

  return { root, position, limit, thumb, seek, overflow, left, right, arrowTop, move, locate: () => center(true) }
}

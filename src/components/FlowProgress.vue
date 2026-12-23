<script setup>
import { useFlowScroll } from './useFlowScroll.js'
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import FlowDiagramView from './diagram/FlowDiagramView.vue'
import { assembleProgress } from '../api/assemble.js'

// 三个响应直接绑定。组件不请求接口，宿主替换任一参数时重新匹配。
const props = defineProps({
  template: { type: Object, required: true },
  status: { type: Array, required: true },
  data: { type: Object, required: true },
  layout: { type: String, default: 'scroll' },
})
defineEmits(['retry'])
const view = computed(() => {
  try {
    return { progress: assembleProgress(props) }
  } catch (error) {
    return { progress: null, error: error.message }
  }
})

// 自动模式只看宿主的可用宽度，不受内部滚动画布尺寸影响。
const width = ref(0)
let observer
onMounted(() => {
  observer = new ResizeObserver(([entry]) => { width.value = entry.contentRect.width })
  observer.observe(root.value)
})
onBeforeUnmount(() => observer?.disconnect())
const mode = computed(() => {
  const p = view.value.progress
  if (!p) return 'scroll'
  if (props.layout !== 'auto') return ['snake', 'wrap', 'vertical'].includes(props.layout) ? props.layout : 'scroll'
  if (width.value < 600) return 'vertical'
  const capacity = Math.floor((width.value - 56) / 104)
  const ids = p.mainNodes.map(n => n.nodeCode)
  const tooWide = p.branches.some(b =>
    Math.abs(ids.indexOf(b.fromNode) - ids.indexOf(b.returnNode)) + 1 > capacity ||
    b.nodes.length * 100 + 56 > width.value)
  return ids.length <= capacity || tooWide ? 'scroll' : 'snake'
})
const { root, position, limit, thumb, seek, overflow, left, right, move, locate, arrowTop } = useFlowScroll(view, mode)
// 画布至少容纳完整单行，避免底层渲染器在窄屏分行。
const minimum = computed(() => {
  const p = view.value.progress
  if (!p || mode.value !== 'scroll') return '0px'
  return Math.max(p.branches.length && p.mainNodes.length > 3 ? 600 : 0, p.mainNodes.length * 88) + 'px'
})
</script>

<template>
  <div class="flow-scroll" :data-layout="mode" :class="{ overflowing: overflow }" ref="root" :style="{ '--flow-width': minimum }">
    <FlowDiagramView :mode="mode" compact-branch v-bind="view" :aria-label="view.progress?.statusDescr" @retry="$emit('retry')">
      <template #header>
        <button v-if="overflow && view.progress?.currentNode" type="button" class="locate" @click="locate">定位当前</button>
      </template>
      <template #actions>
        <input v-if="overflow" class="track" type="range" aria-label="流程横向位置"
          min="0" :max="limit" :value="position" :style="{ '--thumb': thumb + 'px' }" @input="seek">
      </template>
    </FlowDiagramView>
    <template v-if="overflow">
      <span v-if="left" aria-hidden="true" class="fade start"></span>
      <span v-if="right" aria-hidden="true" class="fade end"></span>
      <button v-for="dir in [-1, 1]" :key="dir" type="button" class="pan"
        :style="{ top: arrowTop + 'px' }" :class="{ back: dir < 0 }"
        :aria-label="dir < 0 ? '向左滚动' : '向右滚动'"
        :disabled="dir < 0 ? !left : !right" @click="move(dir)">
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M6 3l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    </template>
  </div>
</template>

<style scoped>
.flow-scroll { min-width: 0; position: relative; }
.flow-scroll :deep(.plan-progress > section) {
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.flow-scroll :deep(.plan-progress header),
.flow-scroll :deep(.plan-progress footer) {
  position: sticky;
  left: 0;
  background: var(--hp-bg);
  z-index: 1;
}
.flow-scroll :deep(.hp-figure) { min-width: var(--flow-width); overflow: visible; }
.flow-scroll.overflowing :deep(.hp-figure) { padding: 12px 42px 30px; }
.track {
  appearance: none; position: absolute; width: calc(100% - 28px); left: 14px; top: -25px;
  height: 20px; margin: 0; cursor: pointer;
  background: linear-gradient(var(--hp-line), var(--hp-line)) center / 100% 6px no-repeat;
}
.track::-webkit-slider-thumb {
  appearance: none; width: var(--thumb); height: 8px; background: var(--hp-weak); border-radius: 6px;
}
.track::-moz-range-thumb {
  width: var(--thumb); height: 8px; background: var(--hp-weak); border: none; border-radius: 6px;
}
.track:hover::-webkit-slider-thumb { background: var(--hp-bluefill); }
.flow-scroll :deep(.hp-map) { user-select: none; }
.flow-scroll.overflowing :deep(.hp-map) { cursor: grab; }
.flow-scroll.overflowing :deep(.hp-map:active) { cursor: grabbing; }
.flow-scroll .locate {
  margin-left: auto; color: var(--hp-blue); border: 0; padding: 0 2px;
  min-height: 20px; font-size: 12px; background: transparent;
}
.fade {
  position: absolute; top: 54px; bottom: 80px; width: 52px; pointer-events: none;
  background: linear-gradient(to right, light-dark(white, #202225) 32px, transparent);
}
.start { left: 1px; }
.end { right: 1px; transform: rotate(180deg); }
.pan {
  position: absolute; z-index: 2; right: 5px; transform: translateY(-50%);
  display: grid; place-items: center; width: 32px; height: 38px; padding: 0;
  border: 1px solid light-dark(#dbe5f2, #506079); border-radius: 7px;
  color: light-dark(#365b87, #bdd7ff); background: light-dark(#edf4fc, #303e52); cursor: pointer;
}
.pan.back { right: auto; left: 5px; }
.back svg { transform: rotate(180deg); }
.pan:enabled:hover { color: #fff; background: #2183e8; }
.pan:disabled { opacity: .38; cursor: default; }
.flow-scroll:not([data-layout="scroll"]) :deep(.plan-progress > section) { scrollbar-width: auto; }
.flow-scroll[data-layout="vertical"] :deep(.hp-figure) { max-width: 580px; margin: auto; }
</style>

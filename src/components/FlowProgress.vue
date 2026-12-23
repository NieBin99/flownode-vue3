<script setup>
import { computed } from 'vue'
import FlowDiagramView from './diagram/FlowDiagramView.vue'

import { assembleProgress } from '../api/assemble.js'

// 三个响应直接绑定。组件不请求接口，宿主替换任一参数时重新匹配。
const props = defineProps({
  template: { type: Object, required: true },
  status: { type: Array, required: true },
  data: { type: Object, required: true },
})
defineEmits(['retry'])
const view = computed(() => {
  try {
    return { progress: assembleProgress(props) }
  } catch (error) {
    return { progress: null, error: error.message }
  }
})
</script>

<template>
  <FlowDiagramView v-bind="view" :aria-label="view.progress?.statusDescr" @retry="$emit('retry')" />
</template>

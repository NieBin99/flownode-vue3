<script setup>
import { ref } from 'vue'
import { FlowProgress, PlanProgress, validProgress } from './index.js'
import { assembleProgress } from './api/assemble.js'
import order from '../examples/ORDER.json'
import first from '../examples/DOC-01.json'
import second from '../examples/DOC-02.json'
import third from '../examples/DOC-03.json'

const samples = [order, first, second, third]
const progress = ref(order)
const editor = ref(JSON.stringify(order, null, 2))
const error = ref('')
function show(data) {
  progress.value = data
  editor.value = JSON.stringify(data, null, 2)
  error.value = ''
}
// 两种协议共用编辑器。校验失败时保留上次有效快照。
function preview() {
  try {
    const data = JSON.parse(editor.value)
    if (data?.template) assembleProgress(data)
    else if (!validProgress(data)) throw new Error('请检查模板、节点状态与分支轮次。')
    show(data)
  } catch (err) {
    error.value = err instanceof SyntaxError ? 'JSON 语法错误，请检查引号和逗号。' : err.message
  }
}
</script>
<template>
  <button v-for="item in samples" :key="item.data?.planNo ?? item.planKey"
    :aria-pressed="item.data ? !!progress.template : progress.planKey === item.planKey"
    @click="show(item)">{{ item.data?.planName ?? item.planName }}</button>
  <FlowProgress v-if="progress.template" :template="progress.template" :status="progress.status" :data="progress.data" />
  <PlanProgress v-else :progress="progress" />
  <details>
    <summary>编辑 JSON 并预览</summary>
    <textarea v-model="editor" rows="16" aria-label="流程 JSON" spellcheck="false"></textarea>
    <button @click="preview">更新预览</button>
    <output>{{ error }}</output>
  </details>
</template>

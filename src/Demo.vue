<script setup>
import { ref } from 'vue'
import { PlanProgress, validProgress } from './index.js'
import first from '../examples/DOC-01.json'
import second from '../examples/DOC-02.json'
import third from '../examples/DOC-03.json'

const samples = [first, second, third]
const progress = ref(first)
const editor = ref(JSON.stringify(first, null, 2))
const error = ref('')
function show(data) {
  progress.value = data
  editor.value = JSON.stringify(data, null, 2)
  error.value = ''
}
// 编辑内容只在当前浏览器中解析。校验失败时保留上次有效快照。
function preview() {
  try {
    const data = JSON.parse(editor.value)
    if (validProgress(data)) show(data)
    else error.value = '快照不符合 v3 格式，请检查节点状态和分支轮次。'
  } catch {
    error.value = 'JSON 语法错误，请检查引号和逗号。'
  }
}
</script>
<template>
  <button v-for="item in samples" :key="item.planKey"
    :aria-pressed="progress.planKey === item.planKey" @click="show(item)">{{ item.planName }}</button>
  <PlanProgress :progress="progress" />
  <details>
    <summary>编辑 JSON 并预览</summary>
    <textarea v-model="editor" rows="16" aria-label="流程 JSON" spellcheck="false"></textarea>
    <button @click="preview">更新预览</button>
    <output>{{ error }}</output>
  </details>
</template>

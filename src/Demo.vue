<script setup>
import { ref, shallowRef } from 'vue'
import { FlowProgress } from './index.js'
import { assembleProgress } from './api/assemble.js'
import order from '../examples/ORDER.json'
import parts from '../examples/WX20261201.json'
import repair from '../examples/WX20261202.json'
import closed from '../examples/WX20261203.json'
import supplement from '../examples/SC20261204.json'
import finished from '../examples/SC20261208.json'

// 每个示例都是可直接传给 FlowProgress 的完整三参数对象。
const samples = [
  ['ORDER', '订单补件', order],
  ['WX20261201', '备件申领', parts],
  ['WX20261202', '二次返修', repair],
  ['WX20261203', '维修办结', closed],
  ['SC20261204', '补氮中', supplement],
  ['SC20261208', '作业完成', finished],
]
const selected = ref('')
const flow = shallowRef()
const editor = ref('')
const error = ref('')
function show([id, , value]) {
  selected.value = id
  flow.value = value
  editor.value = JSON.stringify(value, null, 2)
  error.value = ''
  history.replaceState(null, '', '?sample=' + id)
}
const id = new URLSearchParams(location.search).get('sample')
show(samples.find(item => item[0] === id) ?? samples[0])

// 只取公开参数，编辑内容仅留在本页。校验失败时保留上次有效图形。
function preview() {
  try {
    const input = JSON.parse(editor.value)
    if (!input?.template || !Array.isArray(input.status) || !input.data) {
      throw new Error('请提供 template、status 数组和 data。')
    }
    assembleProgress(input)
    flow.value = input
    error.value = ''
  } catch (err) {
    error.value = err instanceof SyntaxError ? 'JSON 语法错误，请检查引号和逗号。' : err.message
  }
}
</script>
<template>
  <button v-for="[key, label, sample] in samples" :key="key"
    :aria-pressed="selected === key" @click="show([key, label, sample])">{{ label }}</button>
  <FlowProgress :template="flow.template" :status="flow.status" :data="flow.data" />
  <details>
    <summary>编辑 JSON 并预览</summary>
    <textarea v-model="editor" rows="16" aria-label="流程 JSON" spellcheck="false"></textarea>
    <button @click="preview">更新预览</button>
    <output>{{ error }}</output>
  </details>
</template>

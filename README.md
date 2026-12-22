# FlowNode · Vue 3 流程进度图

用 SVG 展示主线、退回路径和多轮分支。查看历史只改变显示内容。宿主负责请求数据和推进流程。

[在线演示](https://niebin99.github.io/flownode-vue3/) · [源码与示例](https://github.com/NieBin99/flownode-vue3) · [npm](https://www.npmjs.com/package/@niebin_develop/flownode-vue3)

## 快速开始

适用于 Vue 3.5.13 至 3.x、支持 ResizeObserver 和 CSS light-dark 的现代浏览器。在 Vue + Vite 项目中执行

```sh
npm install @niebin_develop/flownode-vue3
```

将以下内容放入 App.vue。样式只需引入一次。

```vue
<script setup>
import { PlanProgress } from '@niebin_develop/flownode-vue3'
import '@niebin_develop/flownode-vue3/style.css'
import progress from '@niebin_develop/flownode-vue3/examples/DOC-01.json'
</script>

<template>
  <PlanProgress :progress="progress" />
</template>
```

切换至 DOC-02.json 可查看退回复核，DOC-03.json 展示并排分支。接入真实接口时用响应对象替换 progress。

## 组件 API

- PlanProgress 接收 progress 对象、loading 布尔值和 error 字符串。监听 @retry 重新请求。header 插槽添加标题操作，actions 插槽提供 nextName。
- PlanProgressPanel 另接收 plans 数组（每项含 planKey 和 label）与 v-model:plan-key。宿主监听选择变化并替换 progress。键不匹配时隐藏旧数据。
- validProgress(snapshot) 返回布尔值。接口异常时可将错误信息传给 error。

## JSON 格式 v3

参考[完整快照](https://github.com/NieBin99/flownode-vue3/blob/main/examples/DOC-01.json)和 [校验源码](https://github.com/NieBin99/flownode-vue3/blob/main/src/components/PlanProgress/validProgress.js)。

| 字段 | 规则 |
| --- | --- |
| schemaVersion、planKey、planNo、planName | 版本固定为数字 3，其余为非空字符串 |
| mainNodes | 按正整数 sort 排序。每项含唯一 nodeCode、nodeName、sort、status、executeTime |
| status | PENDING 时间为 null，RUNNING 或 COMPLETED 使用 YYYY-MM-DD HH:mm:ss |
| branches | 无分支传 []。每支含 branchCode、branchName、fromNode、returnNode、allowRepeat、nodes、path、hints、rounds |
| path、hints | path 依执行顺序列出分支节点编码。hints 包含 enter、exit、empty、running、returned 字符串 |
| rounds | 从 1 连续编号 roundNo。每轮含 status、nodes 和 returnTime。运行中返回时间为 null，已完成填写时间 |
| planStatus | RUNNING 时指定 currentNode、nextNode。主线上 currentBranch、currentRound 为 null，分支中填写分支编码和最新轮号。COMPLETED 时四项均为 null |

## 本地开发

Node 24 和 npm 10 下运行 npm ci、npm test、npm run dev。npm run build 生成静态演示 dist，npm run build:lib 生成独立组件 lib。Vue 由宿主提供。

MIT © 2026 NieBin99

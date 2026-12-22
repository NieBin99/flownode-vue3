# FlowNode · Vue 3 流程进度图

[在线试用](https://niebin99.github.io/flownode-vue3/) · [npm 安装包](https://www.npmjs.com/package/@niebin_develop/flownode-vue3) · [源码](https://github.com/NieBin99/flownode-vue3) · [版本记录](https://github.com/NieBin99/flownode-vue3/blob/main/CHANGELOG.md)

FlowNode 把一份 JSON 快照绘制成 SVG 流程图。以材料审批为例，读者可以沿主线查看申请到了哪一步，展开每条退回路径的历史轮次，核对各环节的执行时间。切换历史不会改变实际进度。业务系统负责保存状态、审批和推进流程。

**0.2.3 的时间显示**保留后端提供的分隔符、时区和精度。已有 v3 数据可直接沿用。组件会根据时间文本宽度调整节点间距，空间不足时可在图内横向滚动。

## 1. 五分钟接入

在已有 Vue 3 项目中安装。宿主需提供 Vue `^3.5.13`，使用支持 ES 模块、ResizeObserver、Array.at 和 CSS light-dark 的现代浏览器。以下示例使用 Vite 和 Vue 单文件组件。

```sh
npm install @niebin_develop/flownode-vue3
```

将以下代码放入 `App.vue`，运行 `npm run dev`。样式在项目中引入一次即可。示例数据随包提供，无需启动后端。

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

运行后应能看到“材料补正”分支，当前环节为“核对材料”。替换最后一条 import 的文件名可以切换场景。

| 示例数据 | 适合验证的行为 |
| --- | --- |
| [DOC-01.json](https://github.com/NieBin99/flownode-vue3/blob/main/examples/DOC-01.json) | 材料补正进行中，从核对材料指向送交审批 |
| [DOC-02.json](https://github.com/NieBin99/flownode-vue3/blob/main/examples/DOC-02.json) | 退回复核后返回主管审批 |
| [DOC-03.json](https://github.com/NieBin99/flownode-vue3/blob/main/examples/DOC-03.json) | 两条分支并排显示，分别切换历史轮次 |

也可以打开[在线演示](https://niebin99.github.io/flownode-vue3/)，展开“编辑 JSON 并预览”，粘贴下节数据并点击“更新预览”。编辑内容仅在浏览器中解析，切换示例或刷新会丢失修改。

## 2. 从一条主线开始

把下面的内容保存为与 App.vue 同目录的 `progress.json`，将上例的数据导入改成 `import progress from './progress.json'`。图中应显示提交已完成、复核进行中、归档待执行。

```json
{
  "schemaVersion": 3,
  "planKey": "A-01",
  "planNo": "2026-001",
  "planName": "文件审批",
  "planStatus": "RUNNING",
  "currentNode": "REVIEW",
  "nextNode": "ARCHIVE",
  "currentBranch": null,
  "currentRound": null,
  "mainNodes": [
    { "nodeCode": "SUBMIT", "nodeName": "提交", "sort": 10, "status": "COMPLETED", "executeTime": "2026/12/23 09:00" },
    { "nodeCode": "REVIEW", "nodeName": "复核", "sort": 20, "status": "RUNNING", "executeTime": "2026/12/23 09:15:03.125" },
    { "nodeCode": "ARCHIVE", "nodeName": "归档", "sort": 30, "status": "PENDING", "executeTime": null }
  ],
  "branches": []
}
```

要展示已结束状态，把 planStatus 和所有节点的 status 改为 COMPLETED，补齐执行时间，把 currentNode、nextNode、currentBranch、currentRound 全部设为 null。注意使用 JSON 的 null，字符串 "null" 会被当作文本。

## 3. 接入后台并切换计划

页面已有选择器时使用 PlanProgress。需要自带下拉框时使用 PlanProgressPanel。下面的完整示例假设 `GET /api/plans/{planKey}/progress` 直接返回 v3 快照。将路径和计划列表替换为项目实际值。如果接口返回 `{ data: ... }`，先取出 data 再校验。

```vue
<script setup>
import { ref, watch } from 'vue'
import { PlanProgressPanel, validProgress } from '@niebin_develop/flownode-vue3'
import '@niebin_develop/flownode-vue3/style.css'

const plans = [
  { planKey: 'DOC-01', label: '材料补正' },
  { planKey: 'DOC-03', label: '并排分支' }
]
const planKey = ref(plans[0].planKey)
const progress = ref(null)
const loading = ref(false)
const error = ref('')
const retryCount = ref(0)

watch([planKey, retryCount], async ([key], _, onCleanup) => {
  // 切换计划、重试或退出页面时取消旧请求，避免旧响应覆盖新图。
  const controller = new AbortController()
  const { signal } = controller
  onCleanup(() => controller.abort())
  loading.value = true
  progress.value = null
  error.value = ''
  try {
    const res = await fetch('/api/plans/' + encodeURIComponent(key) + '/progress', { signal })
    if (!res.ok) throw new Error('请求失败 HTTP ' + res.status)
    const data = await res.json()
    if (!validProgress(data) || data.planKey !== key) {
      throw new Error('请核对计划编号和进度快照')
    }
    if (!signal.aborted) progress.value = data
  } catch (err) {
    if (!signal.aborted) error.value = err.message || '加载失败'
  } finally {
    if (!signal.aborted) loading.value = false
  }
}, { immediate: true })
</script>

<template>
  <PlanProgressPanel
    v-model:plan-key="planKey"
    :plans="plans"
    :progress="progress"
    :loading="loading"
    :error="error"
    @retry="retryCount++"
  />
</template>
```

## 4. 组件 API

| 参数 | 类型 | 行为 |
| --- | --- | --- |
| progress | Object 或 null | 当前完整快照。空值显示“暂无进度数据” |
| loading | Boolean | 默认 false。为 true 时优先显示加载提示 |
| error | String | 非空时显示错误信息和“重新加载”按钮 |
| plans | Array | 仅面板使用。每项包含字符串 planKey 和 label，空数组隐藏下拉框 |
| planKey | String | 仅面板使用。与 progress.planKey 必须一致，否则隐藏旧图 |

两种组件都支持 `@retry`，点击“重新加载”时触发，由父组件重新请求。面板通过 `update:planKey` 返回选中键，可直接用 `v-model:plan-key` 绑定。

两者都提供 `header` 插槽。PlanProgress 还提供 `actions` 插槽，传出下一节点名称 nextName。将快速开始中的组件替换为以下片段即可。

```vue
<PlanProgress :progress="progress">
  <template #header> · {{ progress.planName }}</template>
  <template #actions="{ nextName }">
    <span v-if="nextName">下一步将进入{{ nextName }}</span>
  </template>
</PlanProgress>
```

`validProgress(snapshot)` 返回布尔值，可在赋值前检查结构和状态是否一致。它不解析日期，也不验证业务权限。完整规则见[校验源码](https://github.com/NieBin99/flownode-vue3/blob/main/src/components/PlanProgress/validProgress.js)。

## 5. 后端数据约定 v3

### 快照与节点

| 字段 | 类型与规则 |
| --- | --- |
| schemaVersion | 数字 3。组件版本 0.2.3 与数据版本分开管理 |
| planKey、planNo、planName | 非空字符串，分别表示选择键、业务编号和名称 |
| planStatus | RUNNING 或 COMPLETED |
| mainNodes | 非空节点数组，按 sort 从小到大显示 |
| branches | 分支数组。无分支时也要传空数组 |
| currentNode、nextNode | 执行中的节点编码与下一步编码。RUNNING 时两者均需填写 |
| currentBranch、currentRound | 主线上均为 null，进入分支后填写分支编码与最新轮号 |
| currentTime | 可选的非空显示文本。运行状态栏优先使用它，缺省或 null 时使用当前节点 executeTime |

每个节点包含 nodeCode、nodeName、sort、status 和 executeTime。名称和编码均为非空字符串。同一节点列表内编码不可重复，sort 为唯一的正安全整数，允许跳号。

| 节点状态 | executeTime | 位置 |
| --- | --- | --- |
| COMPLETED | 非空字符串 | 已执行 |
| RUNNING | 非空字符串 | 当前执行 |
| PENDING | null | 尚未执行 |

**时间由后端决定显示格式。** 例如 `2026/12/23 09:15`、`09:15:03.125`、`2026-12-23T09:15:03+08:00` 都可使用。组件不转换时区或截断秒数。节点时间可在第一个空格处分行。需要统一格式时请在生成快照前处理。数字时间戳和纯空白字符串不能直接传入。

### 分支与历史轮次

以 DOC-01 的 DOCS 分支为例，主线在 REVIEW 停留，分支按 UPLOAD → CHECK → SEND 执行，随后回到 APPROVE。当前节点为 CHECK 时，nextNode 应填 SEND。进入 SEND 后，nextNode 应填返回点 APPROVE。

| 分支字段 | 填写方式 |
| --- | --- |
| branchCode、branchName | 唯一分支编码和显示名称 |
| fromNode、returnNode | 主线上的起点和返回点编码。可以相同，也可以返回更早的节点 |
| nodes | 分支模板，每项包含 nodeCode、nodeName、sort。编码不得与主线冲突 |
| path | 每个分支节点编码恰好出现一次。执行顺序由 path 指定，与模板数组顺序无关 |
| allowRepeat | 布尔值。false 时最多一轮，true 时可切换已有轮次 |
| hints | enter、exit、empty、running、returned 均为字符串，分别描述进入、退出、未执行、执行中和已返回。policy 为可选说明 |
| rounds | 未执行时传 []。每轮包含 roundNo、status、nodes、returnTime |

- roundNo 使用从 1 开始的连续整数。每轮节点与模板的编码、名称、排序值须一致，并补齐状态和执行时间。
- 同时最多执行一条分支。执行时主线的 fromNode 保持 RUNNING，分支最新一轮也为 RUNNING，returnTime 为 null。轮次内按 path 排列，当前节点之前已完成，之后待执行。
- 历史轮次的状态及其节点均为 COMPLETED，returnTime 填写非空时间文本。返回主线后清空 currentBranch 和 currentRound，并同步更新主线节点状态。
- 每条分支默认显示最新一轮。切换计划时清除历史选择。某条分支轮数变化时，仅该分支重新定位到最新轮次。

## 6. 常见问题

| 现象 | 检查方法 |
| --- | --- |
| 图形没有样式 | 在应用入口引入包的 style.css，确认宿主 Vue 版本满足要求 |
| 面板提示暂无数据 | 核对选中键和快照 planKey，尤其注意字符串与数字类型 |
| 提示进度数据异常 | 先用上面的最小 JSON 测试，再逐条加回分支。检查 null、类型、轮号、path 和 nextNode |
| 时间显示与预期不符 | 对照接口原文，检查 currentTime 是否覆盖状态栏时间 |
| 手机上需要横向滚动 | 长时间文本和多节点会扩大画布。外层使用 flex 或 grid 时可给所在列设置 min-width: 0 |
| 点击重试没有请求 | 父组件需监听 retry 并执行请求。组件本身不内置接口地址 |

## 7. 本地开发与升级

在仓库根目录使用 Node 24、npm 10。安装包只包含组件、样式、示例和使用文档，宿主自行提供 Vue。

```sh
npm ci
npm test
npm run dev
```

`npm run build` 生成演示站 dist，`npm run build:lib` 生成组件 lib。修改后可用 `npm pack ./lib` 制作本地安装包，在宿主项目中执行 `npm install /path/to/package.tgz` 验证。

从 0.2.1 升级可执行 `npm install @niebin_develop/flownode-vue3@0.2.3`。如需回退，先确认后端仍返回旧版要求的 `YYYY-MM-DD HH:mm:ss` 时间格式，再安装 0.2.1。

MIT © 2026 NieBin99

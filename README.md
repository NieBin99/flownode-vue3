# FlowNode · Vue 3 流程进度图

[在线演示](https://niebin99.github.io/flownode-vue3/) · [npm](https://www.npmjs.com/package/@niebin_develop/flownode-vue3) · [源码与示例](https://github.com/NieBin99/flownode-vue3) · [版本记录](https://github.com/NieBin99/flownode-vue3/blob/main/CHANGELOG.md)

FlowNode 用 SVG 展示主线、退回路径和多轮分支。用户可分别查看每条分支的历史记录。组件只读，切换轮次不会发起请求或改变业务进度。

| 已有数据 | 推荐入口 | 用法 |
| --- | --- | --- |
| 模板、状态字典、扁平记录来自三个接口 | **FlowProgress** | 分别绑定 template、status、data |
| 后端直接返回 v3 完整快照 | PlanProgress | 绑定 progress |
| v3 快照还需切换计划 | PlanProgressPanel | 绑定 plans 和 v-model:plan-key |

## 安装与版本选择

在 Vue 3 项目根目录执行以下命令。宿主提供 Vue ^3.5.13，组件提供 ESM、样式和 TypeScript 声明。使用支持 SVG、ResizeObserver、Array.at 和 CSS light-dark 的现代浏览器。

~~~sh
npm install @niebin_develop/flownode-vue3@^1.0.0
~~~

**从 0.x 升级**时显式指定 1.x。旧项目仍可使用原来的具名导入和 v3 快照，样式路径不变。新组件既可默认导入，也可以具名导入。包版本 1.0.0、业务模板 version 与旧快照 schemaVersion 是三个独立的版本号。

## 快速开始 · 两轮订单补件

将以下完整示例复制到 Vite 项目的 App.vue，执行 npm run dev。不需要额外的接口服务。样式只需在应用中引入一次。

~~~vue
<script setup>
import { FlowProgress } from '@niebin_develop/flownode-vue3'
import '@niebin_develop/flownode-vue3/style.css'
import order from '@niebin_develop/flownode-vue3/examples/ORDER.json'
</script>

<template>
  <FlowProgress :template="order.template" :status="order.status" :data="order.data" />
</template>
~~~

默认显示第 2 次补件，当前环节是“核对凭证”。切换到第 1 次可看到 09:21 已返回审核，当前计划仍处于第 2 次。打开[完整订单数据](https://github.com/NieBin99/flownode-vue3/blob/main/examples/ORDER.json)或在演示站展开“编辑 JSON 并预览”查看三个参数。

## FlowProgress · 不带分支的最小示例

以下示例从零定义一张订单流程图。只传已发生的记录，办结节点将自动显示为待处理。

~~~vue
<script setup>
import { FlowProgress } from '@niebin_develop/flownode-vue3'
import '@niebin_develop/flownode-vue3/style.css'

const flowTemplate = {
  code: 'ORDER', descr: '订单办理', version: 1,
  nodes: [
    { code: 'A', descr: '受理', sort: 10 },
    { code: 'B', descr: '审核', sort: 20 },
    { code: 'C', descr: '办结', sort: 30 },
  ],
  branches: [],
}
const flowStatus = [
  { code: 10, descr: '待处理', type: 'pending', default: true },
  { code: 20, descr: '办理中', type: 'running' },
  { code: 30, descr: '已办结', type: 'completed' },
]
const flowData = {
  planNo: 'D001', planName: '示例订单', flowCode: 'ORDER', version: 1,
  status: 20, current: 'B', next: 'C',
  records: [
    { code: 'A', status: 30, time: '12/23 09:00' },
    { code: 'B', status: 20, time: '12/23 09:30' },
  ],
}
</script>

<template>
  <FlowProgress :template="flowTemplate" :status="flowStatus" :data="flowData" />
</template>
~~~

## 接入后台

组件只读，不会发请求。父页面使用自身的请求封装，以下 get(url, params) 约定直接返回响应体。

~~~js
async function loadFlow(planNo) {
  const data = await get('/api/flow/data', { planNo })
  if (data.planNo !== planNo) throw new Error('计划号不匹配')
  const params = { flowCode: data.flowCode, version: data.version }
  const [template, status] = await Promise.all([
    get('/api/flow/template', params),
    get('/api/flow/status', params),
  ])
  return { template, status, data }
}
~~~

将结果赋给 ref 变量 flow 的 value，模板中使用下列写法。宿主负责加载提示、请求错误和切换编号时取消旧请求。组件校验异常时点击重试将触发 retry 事件，由父页面重新加载。

~~~vue
<FlowProgress v-if="flow" v-bind="flow" @retry="reload" />
~~~

- template 为流程对象。主线和分支节点的 code 全局唯一，按同级 sort 升序。无分支时 branches 传空数组。
- status 为字典数组。状态编码的值和类型均须匹配。唯一默认项为 pending。扩展类型通过 displayAs 使用现有图形角色。
- data 为当前快照。后台给出 current 和 next，完成时二者均为 null。未开始节点可省略。时间按原文显示，分支轮次从 1 开始，已返回轮次在末节点提供 returnTime。
- 替换响应式参数会自动更新。历史轮次仅切换显示，不请求数据或改变实际状态。
- 支持默认导入和具名导入。TypeScript 可按需导入 FlowTemplate、FlowStatus、FlowData、FlowProgressProps 等类型，状态列表类型为 FlowStatus[]。
- 如果样式缺失，请检查 style.css 引入。若出现数据格式异常，请核对版本、状态字典、节点编码、轮次及当前和下一节点。

## 三个参数如何配合

| 参数 | 必填内容 | 校验与更新规则 |
| --- | --- | --- |
| template | code、descr、version、nodes、branches | code 和 version 与 data.flowCode、data.version 一致。version 为正整数 |
| status | 状态对象数组 | code 为安全整数或非空字符串，descr 为名称，type 定义显示角色。必须有且只有一个 default 为 true 的 pending 项 |
| data | planNo、planName、flowCode、version、status、current、next、records | 传入当前完整记录集。planKey 缺省时使用 planNo。currentTime 可覆盖状态栏时间 |

**模板**中的每个节点都需要 code、descr 和正整数 sort。节点编码在所有路径中唯一。同一列表内 sort 不能重复。分支还需要 code、descr、sort、from、to、repeat 和 nodes。from 与 to 都指向主线节点，可以相同。分支提示可用 enterText、returnText、emptyText、runningText、returnedText、policyText 自定义。

**状态字典**把业务状态映射为 pending、running 或 completed。扩展类型 paused、exception、skipped、cancelled、custom 必须通过 displayAs 指定这三个角色之一。例如订单示例用下列定义保留“等待复核”文案并按执行中绘制。

~~~js
const paused = { code: 40, descr: '等待复核', type: 'paused', displayAs: 'running' }
~~~

**执行记录**按节点编码和轮次匹配，数组可以乱序。状态码 20 与字符串 "20" 不等价。

| records 字段 | 填写方法 |
| --- | --- |
| code、status | 节点编码和状态字典中的编码。同节点同轮次只出现一次 |
| round | 主线省略或填 0。分支从 1 连续计数，各分支独立计次 |
| time | 执行中、已完成传非空时间文本，待处理省略或传 null。保留原始精度和时区 |
| returnTime | 仅在已返回的分支末节点提供，填非空时间文本 |

在主线上执行时省略 currentRound 或填 0。进入分支后，主线起点保持执行中，current 指向当前分支节点，currentRound 指定最新轮次。分支末节点的 next 指向返回点。完成后，计划状态映射为 completed，主线节点全部完成，current 和 next 均为 null。

### TypeScript 与错误处理

~~~ts
import type { FlowTemplate, FlowStatus, FlowData, FlowProgressProps } from '@niebin_develop/flownode-vue3'

function bindFlow(template: FlowTemplate, status: FlowStatus[], data: FlowData): FlowProgressProps {
  return { template, status, data }
}
~~~

加载期间由父页面展示占位内容，三份数据到齐后再挂载。收到“模板编码或版本不匹配”时，按 data 中的两个标识重新读取模板。出现“状态编码未定义”时，先比较编码类型，再检查字典是否覆盖全部记录。点击“重新加载”会触发 retry，宿主需要监听该事件。

---

## 旧版 v3 快照接入

下面各节适用于 PlanProgress 和 PlanProgressPanel。已有完整快照的项目可直接沿用，无需拆成三份数据。

### 1. 快照快速开始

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

### 2. 从一条主线开始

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

### 3. 接入后台并切换计划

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

### 4. 组件 API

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

### 5. 后端数据约定 v3

#### 快照与节点

| 字段 | 类型与规则 |
| --- | --- |
| schemaVersion | 数字 3。组件版本 1.0.0 与数据版本分开管理 |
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

#### 分支与历史轮次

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

## 常见问题

| 现象 | 检查方法 |
| --- | --- |
| 图形没有样式 | 在应用入口引入包的 style.css，确认宿主 Vue 版本满足要求 |
| 面板提示暂无数据 | 核对选中键和快照 planKey，尤其注意字符串与数字类型 |
| 提示进度数据异常 | 先用上面的最小 JSON 测试，再逐条加回分支。检查 null、类型、轮号、path 和 nextNode |
| 时间显示与预期不符 | 对照接口原文，检查 currentTime 是否覆盖状态栏时间 |
| 手机上需要横向滚动 | 长时间文本和多节点会扩大画布。外层使用 flex 或 grid 时可给所在列设置 min-width: 0 |
| 点击重试没有请求 | 父组件需监听 retry 并执行请求。组件本身不内置接口地址 |

## 本地开发与升级

在仓库根目录使用 Node 24、npm 10。安装包只包含组件、样式、示例和使用文档，宿主自行提供 Vue。

```sh
npm ci
npm test
npm run dev
```

`npm run build` 生成演示站 dist，`npm run build:lib` 生成组件 lib。修改后可用 `npm pack ./lib` 制作本地安装包，在宿主项目中执行 `npm install /path/to/package.tgz` 验证。

如需回退到 npm 0.2.1，请先恢复旧组件导入和 v3 快照，并将时间调整为 YYYY-MM-DD HH:mm:ss。GitHub v0.2.3 保留三参数入口加入前的源码。

MIT © 2026 NieBin99

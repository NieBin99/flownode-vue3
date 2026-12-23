# FlowNode · Vue 3 流程进度图

[在线演示](https://niebindevelop.github.io/flownode-vue3/) · [npm](https://www.npmjs.com/package/@niebin_develop/flownode-vue3) · [源码与示例](https://github.com/niebinDevelop/flownode-vue3) · [版本记录](https://github.com/niebinDevelop/flownode-vue3/blob/main/CHANGELOG.md)

FlowNode 用 SVG 展示主线、退回路径和多轮分支。用户可分别查看每条分支的历史记录。组件只读，切换轮次不会发起请求或改变业务进度。

**2.1.1 更新**　[纵向时间轴](https://niebindevelop.github.io/flownode-vue3/?sample=WX20261202&layout=vertical)的分支返回箭头从目标节点右上方接入，方便区分返回路径和向下的主线。自动布局切换到纵向时也会生效。

## 布局方式

通过可选的 `layout` 属性控制流程图的排列。已有的 `template`、`status` 和 `data` 不需要修改。不传 `layout` 时使用横向滚动。点击下表中的布局名称可直接试用。

| 布局演示 | layout 值 | 适用场景与阅读方向 |
| --- | --- | --- |
| [横向滚动](https://niebindevelop.github.io/flownode-vue3/?sample=SC20261204&layout=scroll) | `scroll` | 默认单行展示。超出容器时可拖动、横滑，或使用左右按钮和底部滑块。执行中可点击“定位当前” |
| [蛇形折行](https://niebindevelop.github.io/flownode-vue3/?sample=SC20261204&layout=snake) | `snake` | 长流程按可用宽度换行。第一行从左到右，第二行从右到左，依次交替 |
| [同向折行](https://niebindevelop.github.io/flownode-vue3/?sample=SC20261204&layout=wrap) | `wrap` | 每行都从左到右，外侧连线指向下一行起点 |
| [纵向时间轴](https://niebindevelop.github.io/flownode-vue3/?sample=WX20261202&layout=vertical) | `vertical` | 自上而下阅读，分支位于入口下方，沿右侧返回，适合手机和侧栏 |
| [自动布局](https://niebindevelop.github.io/flownode-vue3/?sample=SC20261204&layout=auto) | `auto` | 根据组件容器宽度、主线节点数量和分支跨度自动选择布局 |

**如何选择**　需要在手机和桌面共用一个页面时，可以先试 `auto`。容器宽度小于 600px 时使用纵向时间轴。达到 600px 后，若主线可以单行展示，或分支过宽而不能安全折行，使用横向滚动，其余情况使用蛇形折行。需要每行固定从左到右时，直接指定 `wrap`。

折行会尽量把分支入口和返回点保留在同一行。节点较少时两种折行可能看起来相同。不可拆分的分支或长文本超过可用宽度时，图内仍可横向滚动。无法识别的布局值会回退到 `scroll`。

## 安装 FlowProgress

在 Vue 3 项目根目录执行以下命令。宿主提供 Vue ^3.5.13，组件提供 ESM、样式和 TypeScript 声明。使用支持 SVG、ResizeObserver、Array.at 和 CSS light-dark 的现代浏览器。

~~~sh
npm install @niebin_develop/flownode-vue3@^2.1.1
~~~

FlowProgress 支持默认导入和具名导入。将流程模板传给 template，状态字典传给 status，当前计划和执行记录传给 data。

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

默认显示第 2 次补件，当前环节是“核对凭证”。切换到第 1 次可看到 09:21 已返回审核，当前计划仍处于第 2 次。打开[完整订单数据](https://github.com/niebinDevelop/flownode-vue3/blob/main/examples/ORDER.json)或在演示站展开“编辑 JSON 并预览”查看三个参数。

### 在页面上切换布局

固定布局时给组件加上 `layout="vertical"` 即可。要让用户自己选择，可在上例的脚本中加入以下代码。

~~~js
import { ref } from 'vue'
const layout = ref('auto')
~~~

将上例的模板替换为以下内容。切换时保持组件挂载，避免把布局值作为组件的 key，这样可以保留各分支已选择的历史轮次。

~~~html
<template>
  <select v-model="layout" aria-label="布局方式">
    <option value="scroll">横向滚动</option>
    <option value="snake">蛇形折行</option>
    <option value="wrap">同向折行</option>
    <option value="vertical">纵向时间轴</option>
    <option value="auto">自动布局</option>
  </select>
  <FlowProgress v-bind="order" :layout="layout" />
</template>
~~~

TypeScript 项目可使用 `import type { FlowLayout } from '@niebin_develop/flownode-vue3'` 和 `ref<FlowLayout>('auto')`。布局选择器由宿主页面提供。升级时请同步更新组件和样式。

## 六个可运行示例

单击场景名称直接预览，单击文件名查看完整 JSON。切换场景会重置编辑区。编辑内容只在本页解析，刷新后恢复示例。以下数据均为演示用途。

| 在线预览 | 示例数据 | 观察重点 |
| --- | --- | --- |
| [订单补件](https://niebindevelop.github.io/flownode-vue3/?sample=ORDER) | [ORDER.json](https://github.com/niebinDevelop/flownode-vue3/blob/main/examples/ORDER.json) | 切换到第 1 轮，核对 09:21 的返回记录 |
| [备件申领](https://niebindevelop.github.io/flownode-vue3/?sample=WX20261201) | [WX20261201.json](https://github.com/niebinDevelop/flownode-vue3/blob/main/examples/WX20261201.json) | 查看维修前的单次申领分支 |
| [二次返修](https://niebindevelop.github.io/flownode-vue3/?sample=WX20261202) | [WX20261202.json](https://github.com/niebinDevelop/flownode-vue3/blob/main/examples/WX20261202.json) | 查看已完成的备件申领与第 2 轮返修 |
| [维修办结](https://niebindevelop.github.io/flownode-vue3/?sample=WX20261203) | [WX20261203.json](https://github.com/niebinDevelop/flownode-vue3/blob/main/examples/WX20261203.json) | 查看工单归档和两轮返修历史 |
| [补氮中](https://niebindevelop.github.io/flownode-vue3/?sample=SC20261204) | [SC20261204.json](https://github.com/niebinDevelop/flownode-vue3/blob/main/examples/SC20261204.json) | 查看从主线进入补氮分支的第 2 轮记录 |
| [作业完成](https://niebindevelop.github.io/flownode-vue3/?sample=SC20261208) | [SC20261208.json](https://github.com/niebinDevelop/flownode-vue3/blob/main/examples/SC20261208.json) | 查看完成状态与两轮分支记录 |

例如，保留上面的模板和样式，把数据导入替换为下面这一行，即可展示二次返修。

~~~js
import order from '@niebin_develop/flownode-vue3/examples/WX20261202.json'
~~~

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

## 常见问题

| 现象 | 处理方法 |
| --- | --- |
| 缺少样式 | 在入口引入 @niebin_develop/flownode-vue3/style.css |
| 切换计划出现其他订单的记录 | 取消前一次请求，校验返回的 planNo，按 flowCode 和 version 匹配模板 |
| 轮次或返回时间异常 | 检查每条分支的 round 是否从 1 连续编号，已完成轮次的末节点是否有 returnTime |
| 手机上图形较宽 | 图内可横向滚动。使用 flex 或 grid 时可给容器设置 min-width: 0 |
| 需要不同的时间精度 | 由服务端传入最终显示文本。组件保留分隔符、毫秒和时区 |

## 本地开发

在仓库根目录使用 Node 24 和 npm 10。运行 npm ci、npm test、npm run dev。npm run build 生成演示站，npm run build:lib 生成组件，npm pack ./lib 生成可离线安装的 tgz。

MIT © 2026 niebinDevelop

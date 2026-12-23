<script setup>
import {
  computed,
  ref,
  watch,
  onMounted,
  onBeforeUnmount,
  h,
  defineComponent,
} from 'vue'
import { foldedLayout, verticalLayout } from './alternateLayout.js'
import { layout, multiLayout } from './layout.js'
import { branchPath, ordered } from './model.js'

const props = defineProps({
  progress: Object,
  compactBranch: Boolean,
  mode: { type: String, default: 'scroll' },
  error: String,
})
defineEmits(['retry'])
const valid = computed(() => !!props.progress && !props.error)
const mainNodes = computed(() => valid.value ? ordered(props.progress.mainNodes) : [])
// 用户查看的分支、轮次与接口当前执行位置分离。新计划或新执行轮次自动定位。
const flows = computed(() => valid.value ? props.progress.branches : [])
const activeFlow = computed(() => flows.value.find(f => f.branchCode === props.progress.currentBranch))
// 轮次选择按分支编码隔离。换计划全部重置，新增轮次只重置对应分支。
const selected = ref(new Map())
const counts = computed(() => new Map(flows.value.map(f => [f.branchCode, f.rounds.length])))
watch([() => props.progress?.planKey, counts], ([key, lengths], [oldKey]) => {
  for (const [code, value] of selected.value) {
    if (key !== oldKey || lengths.get(code) !== value.count) selected.value.delete(code)
  }
})
const rows = computed(() => flows.value.map(flow => {
  const rounds = [...flow.rounds].sort((a, b) => a.roundNo - b.roundNo)
  const choice = selected.value.get(flow.branchCode)
  const round = rounds.find(r => r.roundNo === choice?.number) ?? rounds.at(-1)
  return { flow, rounds, round, sub: branchPath(flow, round?.nodes) }
}))
function selectRound(row, event) {
  selected.value.set(row.flow.branchCode, {
    number: Number(event.target.value), count: row.rounds.length,
  })
}
const multiple = computed(() => rows.value.length > 1)
// 只在已有空格处排成两行，不解析日期。空格保留在文本中，拼接后与原值完全相同。
function lines(value) {
  const pos = value.indexOf(' ')
  return pos > 0 ? [value.slice(0, pos + 1), value.slice(pos + 1)] : [value]
}
function timeWidth(nodes) {
  let width = 0
  for (const { executeTime } of nodes) {
    if (!executeTime) continue
    for (const line of lines(executeTime)) {
      const size = [...line].reduce((sum, c) => sum + (c > '~' ? 12 : /[0-9]/.test(c) ? 6.6 : ' -/:.'.includes(c) ? 4.5 : 9), 0)
      width = Math.max(width, size + 4)
    }
  }
  return width
}
// 按当前字体测量分支名称和时间，不改变服务端原文。仅在内容或字体变化时重新测量。
const fontFamily = ref('')
const viewport = ref(0)
const measuredRows = computed(() => {
  if (!props.compactBranch || !fontFamily.value) return rows.value
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return rows.value
  return rows.value.map(row => {
    let contentWidth = 0
    for (const node of row.sub) {
      ctx.font = '500 13.5px ' + fontFamily.value
      contentWidth = Math.max(contentWidth, ctx.measureText(node.nodeName).width + 24)
      ctx.font = '11px ' + fontFamily.value
      for (const line of lines(node.executeTime || '')) {
        contentWidth = Math.max(contentWidth, ctx.measureText(line).width + 8)
      }
    }
    return { ...row, contentWidth: Math.ceil(contentWidth) }
  })
})
const alternate = computed(() => props.mode !== 'scroll')
const geometry = computed(() => {
  const nodes = mainNodes.value
  const space = timeWidth([...nodes, ...rows.value.flatMap(row => row.sub)])
  if (props.mode === 'vertical') return verticalLayout(width.value, nodes, measuredRows.value, space)
  if (alternate.value) return foldedLayout(width.value, nodes, measuredRows.value, space, props.mode === 'snake')
  if (multiple.value) return multiLayout(width.value, nodes, measuredRows.value, space, viewport.value)
  const row = measuredRows.value[0]
  const anchor = nodes.findIndex(n => n.nodeCode === row?.flow.fromNode)
  const target = nodes.findIndex(n => n.nodeCode === row?.flow.returnNode)
  const base = layout(width.value, nodes.map(n => n.nodeName), row?.sub.map(n => n.nodeName) ?? [],
    Math.min(anchor, target), Math.max(anchor, target), row?.flow.hints, space, props.compactBranch, viewport.value || width.value, row?.contentWidth)
  const lanes = row ? [{ ...base, ...row, from: anchor, to: target, reverse: target < anchor, by: 136 }] : []
  return { ...base, lanes }
})
const currentRun = computed(() => activeFlow.value?.rounds.find(r => r.roundNo === props.progress.currentRound))
const findNode = code => [...mainNodes.value, ...(currentRun.value?.nodes ?? [])].find(n => n.nodeCode === code)
const nextName = computed(() => findNode(props.progress.nextNode)?.nodeName || '')
const status = computed(() => {
  const p = props.progress
  const current = findNode(p.currentNode) ?? mainNodes.value.at(-1)
  return [
    p.planKey,
    '·',
    activeFlow.value && flows.value.length > 1 ? activeFlow.value.branchName : '',
    activeFlow.value?.allowRepeat ? '第 ' + p.currentRound + ' 次' : '',
    current?.nodeName,
    p.currentTime ?? current?.executeTime,
  ].filter(Boolean).join(' ')
})
const figure = ref(null),
  width = ref(720)
let observer
onMounted(() => {
  const port = figure.value.parentElement
  observer = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      if (contentRect.width <= 0) continue
      if (target === port) viewport.value = contentRect.width
      else width.value = Math.max(280, contentRect.width)
    }
  })
  observer.observe(figure.value)
  if (props.compactBranch) {
    fontFamily.value = getComputedStyle(figure.value).fontFamily
    observer.observe(port)
  }
})
onBeforeUnmount(() => observer?.disconnect())
// 进度指示由接口指定。历史轮次只展示记录，不复用当前轮次的指示箭头。
function pointsTo(from, to, lane) {
  const p = props.progress
  return (
    p.planStatus === 'RUNNING' &&
    from?.nodeCode === p.currentNode &&
    to?.nodeCode === p.nextNode &&
    to.status === 'PENDING' &&
    (lane
      ? lane.flow === activeFlow.value && lane.round?.roundNo === p.currentRound
      : p.currentRound == null)
  )
}
const FlowDiagram = defineComponent({
  name: 'FlowDiagram',
  setup() {
    return () => {
      const p = props.progress
      const nodes = mainNodes.value
      const main = nodes.map(n => n.nodeName)
      const shapes = []
      const node = (tag, attrs, text) =>
        shapes.push(h(tag, attrs, text == null ? null : String(text)))
      const color = (name) => 'var(--hp-' + name + ')'
      const line = (d, c, thick = 1.5, dash = false) =>
        node('path', {
          d,
          fill: 'none',
          stroke: color(c),
          'stroke-width': thick,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'stroke-dasharray': dash ? '4 4' : 'none',
        })
      const dot = (x, y, r, bg, edge = 'bg', sz = 0) =>
        node('circle', {
          cx: x,
          cy: y,
          r,
          fill: color(bg),
          stroke: color(edge),
          'stroke-width': sz,
        })
      const label = (x, y, t, c = 'ink', size = 13, weight = 400) =>
        node(
          'text',
          { x, y, fill: color(c), 'font-size': size, 'font-weight': weight },
          t,
        )
      function timestamp(x, y, value) {
        const parts = lines(value)
        shapes.push(h('text', {
          class: 'hp-time', fill: color('mid'), 'font-size': 11, 'aria-label': value,
        }, parts.map((part, i) => h('tspan', { x, y: y + 15 * i }, part))))
      }
      function arrow(x, y, dir, c) {
        const d =
          dir === 'right'
            ? 'M ' + (x - 5) + ' ' + (y - 4) + ' l 5 4 -5 4'
            : dir === 'left'
              ? 'M ' + (x + 5) + ' ' + (y - 4) + ' l -5 4 5 4'
            : dir === 'down'
              ? 'M ' + (x - 4) + ' ' + (y - 5) + ' l 4 5 4 -5'
              : 'M ' + (x - 4) + ' ' + (y + 5) + ' l 4 -5 4 5'
        line(d, c, 1.7)
      }

      const { w, ids, pts, dx, before, after, height, topY, lanes } = geometry.value
      const y = 40
      const font = dx < 57 ? 12 : dx < 64 ? 13 : 14
      const portArrows = []
      const vertical = props.mode === 'vertical'
      const points = geometry.value.points
      for (const lane of lanes) {
        if (vertical) {
          drawTimelineBranch(lane)
          continue
        }
        if (!points) drawBranch(lane)
        else {
          // 每条折行支路沿用原有局部坐标和走线，反向行只调整坐标，不翻转文字。
          const at = shapes.length
          drawBranch(lane)
          portArrows.pop()()
          shapes.push(h('g', { transform: 'translate(' + lane.tx + ' ' + lane.ty + ')' }, shapes.splice(at)))
        }
      }
      for (const paint of portArrows) paint()

      function drawTimelineBranch(lane) {
        const { flow, round, sub, from, to, by, rail, controlLeft, controlWidth } = lane
        const end = controlLeft + controlWidth
        const middle = controlLeft + controlWidth / 2
        const firstY = points[from].y + 16
        const lastY = by + (sub.length - 1) * 60
        // 从目标右上方斜向接入，避开下方出线和右侧名称、时间。
        const target = points[to]
        const targetY = target.y - 26
        const offset = nodes[to].status === 'RUNNING' ? 12 : 9
        const tipX = target.x + offset
        const tipY = target.y - offset
        const active = round?.status === 'RUNNING'
        const incoming = active ? 'awire' : round ? 'bluefill' : 'weak'
        const outgoing = active && p.nextNode === flow.returnNode ? 'awire' : round?.returnTime ? 'bluefill' : 'weak'
        line('M20 ' + firstY + ' H34 V' + by + ' H43', incoming, 1.5, !round)
        arrow(43, by, 'right', incoming)
        const back = 'M' + end + ' ' + lastY + ' H' + rail + ' V' + targetY +
          ' H' + (target.x + 26) + ' L' + tipX + ' ' + tipY
        line(back, 'bg', 5)
        line(back, outgoing, 1.5, !round?.returnTime)
        line('M' + tipX + ' ' + (tipY - 7) + ' v7 h7', outgoing, 1.7)
        label(middle, by - 36, [flow.branchName, flow.hints.enter].filter(Boolean).join(' · '), incoming, 12, 500)
        sub.forEach((item, i) => {
          const cy = by + i * 60
          const running = item.status === 'RUNNING'
          const done = item.status === 'COMPLETED'
          if (i) {
            const next = pointsTo(sub[i - 1], item, lane)
            const c = next ? 'awire' : done || running ? 'bluefill' : 'wire'
            line('M' + middle + ' ' + (cy - 40) + ' v18', c)
            arrow(middle, cy - 22, 'down', c)
          }
          node('rect', { x: controlLeft, y: cy - 20, width: controlWidth, height: 40, rx: 6,
            fill: color(running ? 'atint' : done ? 'bluetint' : 'faint'),
            stroke: color(running ? 'awire' : 'line'), 'stroke-width': running ? 1.5 : 1 })
          label(item.executeTime ? controlLeft + geometry.value.name / 2 + 6 : middle,
            cy + 5, item.nodeName, running ? 'amber' : done ? 'blue' : 'mid', 13)
          if (item.executeTime) timestamp((controlLeft + geometry.value.name + end) / 2, cy - 2, item.executeTime)
        })
        label(middle, lastY + 39, round ? flow.hints.exit : flow.hints.empty, 'mid', 12)
      }

      function drawBranch(lane) {
        const { flow, round, sub, from, to, reverse, left, right, bw, by } = lane
        const boxx = reverse ? [...lane.boxx].reverse() : lane.boxx
        const hx = pts[ids.indexOf(from)]
        const rx = pts[ids.indexOf(to)]
        const ongoing = round?.status === 'RUNNING'
        const recent = round?.status === 'COMPLETED'
        const done = nodes[from].status === 'COMPLETED'
        const top = by - 18
        const out = ongoing ? 'awire' : recent ? 'bluefill' : 'weak'
        const returning = ongoing && activeFlow.value === flow &&
          p.currentNode === sub.at(-1).nodeCode && p.nextNode === flow.returnNode
        const back = returning ? 'awire' : recent ? 'bluefill' : 'weak'
        const { hints } = flow
        // 返回到更靠前的主节点时，反转支路几何方向，文字始终正常阅读。
        const dir = reverse ? -1 : 1
        if (multiple.value || points) {
          // 两侧通道在节点行外折返，反向分支只改变箭头和节点顺序。
          const { x1, x2, bendY, center } = lane
          const first = lane.boxx[0] - bw / 2 - 4
          const last = lane.boxx.at(-1) + bw / 2 + 4
          const leftPath = 'M ' + x1 + ' 54 V ' + (bendY - 8) + ' q 0 8 -8 8 H ' + (left + 8) +
            ' q -8 0 -8 8 V ' + (by - 8) + ' q 0 8 8 8 H ' + first
          const rightPath = 'M ' + x2 + ' 54 V ' + (bendY - 8) + ' q 0 8 8 8 H ' + (right - 8) +
            ' q 8 0 8 8 V ' + (by - 8) + ' q 0 8 -8 8 H ' + last
          const incoming = reverse ? rightPath : leftPath
          const outgoing = reverse ? leftPath : rightPath
          // 端点交错时在跨越处留白，避免将非相连线路误读成汇合点。
          line(incoming, 'bg', 5)
          line(outgoing, 'bg', 5)
          line(incoming, out, 1.6, !ongoing && !recent)
          line(outgoing, back, 1.6, !recent && !returning)
          arrow(reverse ? last : first, by, reverse ? 'left' : 'right', out)
          // 箭头最后绘制，避免外层折线的留白擦掉相邻端口。
          portArrows.push(() => arrow(reverse ? x1 : x2, 54, 'up', back))
          const indent = Math.max(hints.enter.length, hints.exit.length) * 6 + 12
          label(center, by - 38, flow.branchName, ongoing ? 'amber' : 'ink', 14, 500)
          label(reverse ? right - indent : left + indent, by - 38, hints.enter, ongoing ? 'amber' : 'mid', 12)
          label(reverse ? left + indent : right - indent, by - 38, hints.exit, recent ? 'blue' : 'mid', 12)
          if (done && !round && hints.empty) label(center, by + 43, hints.empty, 'mid', 12)
        } else {
          const entry = reverse ? right : left
          const exit = reverse ? left : right
          const a = hx - dir * 5
          const b = rx + dir * 5
          const bend = -10 * dir
          line(
            'M ' + a + ' 47 V 73 q 0 10 ' + bend + ' 10 H ' + (entry - bend) +
              ' q ' + bend + ' 0 ' + bend + ' 10 V ' + (top - 5),
            out, 1.6, !ongoing && !recent,
          )
          if (sub.length === 1) {
            const edge = boxx[0] - dir * (bw / 2 + 3)
            line('M ' + entry + ' ' + (top - 5) + ' V ' + by + ' H ' + edge, out, 1.6, !ongoing && !recent)
            arrow(edge, by, reverse ? 'left' : 'right', out)
            line('M ' + (boxx[0] + dir * bw / 2) + ' ' + by + ' H ' + exit + ' V ' + (top - 2), back, 1.6, !recent && !returning)
          } else arrow(entry, top - 5, 'down', out)
          line(
            'M ' + exit + ' ' + (top - 2) + ' V 93 q 0 -10 ' + bend + ' -10 H ' +
              (b - bend) + ' q ' + bend + ' 0 ' + bend + ' -10 V 54',
            back, 1.6, !recent && !returning,
          )
          arrow(b, 54, 'up', back)
          if (hints.enter) label((entry + a) / 2 - dir * 2, 73, hints.enter, ongoing ? 'amber' : 'mid', 12)
          if (hints.exit) label((exit + b) / 2 + dir * 2, 73, hints.exit, recent ? 'blue' : 'mid', 12)
          if (done && !round && hints.empty) label((left + right) / 2, 173, hints.empty, 'mid', 12)
        }
        for (let i = 0; i < sub.length - 1; i++) {
          const highlight = pointsTo(sub[i], sub[i + 1], lane)
          const c = highlight
            ? 'awire'
            : sub[i + 1].status && sub[i + 1].status !== 'PENDING'
              ? 'bluefill'
              : 'weak'
          const start = boxx[i] + dir * (bw / 2 + 4),
            end = boxx[i + 1] - dir * (bw / 2 + 4)
          line('M ' + start + ' ' + by + ' H ' + end, c)
          if (highlight || !ongoing) arrow(end, by, reverse ? 'left' : 'right', c)
        }
        sub.forEach(({ nodeName: name, executeTime }, i) => {
          const active = sub[i].status === 'RUNNING'
          const passed = sub[i].status === 'COMPLETED'
          const x = boxx[i]
          if (executeTime) timestamp(x, by + 35, executeTime)
          node('rect', {
            x: x - bw / 2,
            y: top,
            width: bw,
            height: 36,
            rx: 6,
            fill: color(active ? 'atint' : passed ? 'bluetint' : 'faint'),
            stroke: color(active ? 'awire' : passed ? 'bluetint' : 'line'),
            'stroke-width': active ? 1.5 : 1,
          })
          if (active || passed) dot(x - Math.max(30, name.length * 7 + 2), by, 3, active ? 'awire' : 'bluefill')
          label(
            x + (active || passed ? 5 : 0),
            by + 4.8,
            name,
            active ? 'amber' : passed ? 'blue' : 'mid',
            bw < 80 ? 12.5 : 13.5,
            active ? 500 : 400,
          )
        })
      }
      for (let i = 1; i < ids.length; i++) {
        const x0 = pts[i - 1],
          x1 = pts[i],
          target = ids[i]
        link(x0, x1, y, target)
      }
      function link(x0, x1, y, target) {
        const pending = pointsTo(nodes[target - 1], nodes[target])
        line(
          'M ' + x0 + ' ' + y + ' H ' + (pending ? x1 - 12 : x1),
          nodes[target].status !== 'PENDING' || pending ? 'bluefill' : 'wire',
          2,
        )
        if (pending) arrow(x1 - 12, y, 'right', 'blue')
      }
      function mark(id, x, y) {
        const active = nodes[id].status === 'RUNNING',
          passed = nodes[id].status === 'COMPLETED',
          t = nodes[id].executeTime
        if (vertical) {
          const { name, gutter } = geometry.value
          if (t) timestamp((46 + name + w - gutter) / 2, y - 2, t)
        } else if (t) timestamp(x, y - 63, t)

        label(
          vertical ? 46 + geometry.value.name / 2 : x,
          vertical ? y + 5 : y - 24,
          main[id],
          active ? 'blue' : passed ? 'ink' : 'mid',
          font,
          active ? 500 : 400,
        )
        if (active) {
          dot(x, y, 13, 'bluetint')
          dot(x, y, 9, 'bg', 'bluefill', 2)
          if (nodes[id].nodeCode === activeFlow.value?.fromNode) {
            line('M ' + (x - 2) + ' ' + (y - 3) + ' v 6 M ' + (x + 2) + ' ' + (y - 3) + ' v 6', 'blue', 2)
          } else {
            dot(x, y, 4, 'bluefill')
          }
        } else if (passed) {
          dot(x, y, 8, 'bluefill')
          label(x, y + 4.2, '✓', 'on', 12, 500)
        } else dot(x, y, 7, 'bg', 'wire', 1.8)
      }
      if (points) {
        points.forEach(({ x, y, reverse, turn }, i) => {
          if (!i) return
          const prev = points[i - 1]
          const next = pointsTo(nodes[i - 1], nodes[i])
          const c = next || nodes[i].status !== 'PENDING' ? 'bluefill' : 'wire'
          const sign = reverse ? -1 : 1
          const showArrow = next || (!vertical && (prev.y !== y || p.planStatus !== 'COMPLETED'))
          const stop = showArrow ? x - sign * 14 : x
          let path = 'M' + prev.x + ' ' + prev.y
          if (vertical) path += ' V' + (showArrow ? y - 14 : y)
          else if (prev.y === y) path += ' H' + stop
          else if (props.mode === 'snake') {
            path += ' H' + (reverse ? w - 8 : 8) + ' V' + y + ' H' + stop
          } else {
            path += ' H' + (w - 8) + ' V' + (y - turn) + ' H8 V' + y + ' H' + stop
          }
          line(path, c, 2)
          if (showArrow) arrow(vertical ? x : stop, vertical ? y - 14 : y,
            vertical ? 'down' : reverse ? 'left' : 'right', c)
        })
        points.forEach(({ x, y }, i) => mark(i, x, y))
      }
      ids.forEach((id, i) => mark(id, pts[i], 40))
      for (const group of points ? [] : [before, after]) {
        const above = group === before
        const yy = above ? -41 : (geometry.value.afterY ?? 271)
        group.forEach((id, i) => {
          const xx = (w * (i + 0.5)) / group.length
          if (i) link(xx - w / group.length, xx, yy, id)
          const target = above ? ids[0] : id
          if (i === 0 && pointsTo(nodes[target - 1], nodes[target])) {
            const tx = above ? pts[0] : xx
            const ty = above ? 40 : yy
            line(
              'M ' + tx + ' ' + (ty - 21) + ' V ' + (ty - 11),
              'bluefill',
              2,
            )
            arrow(tx, ty - 11, 'down', 'blue')
          }
          mark(id, xx, yy)
        })
      }
      return h(
        'svg',
        {
          class: 'hp-map',
          role: 'img',
          'aria-label':
            status.value +
            (nextName.value ? '，下一节点 ' + nextName.value : ''),
          viewBox: [0, topY, w, height].join(' '),
          style: { height: height + 'px', minWidth: w + 'px' },
        },
        shapes,
      )
    }
  },
})
</script>
<template>
  <div class="plan-progress">
    <section>
      <header>
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="M3 3v10h4M3 8h4M6 3h8M9 8h5M9 13h5" />
          <circle cx="3" cy="3" r="1.5" /></svg
        >计划执行进度<slot name="header" />
      </header>
      <div class="hp-figure" ref="figure">
        <p v-if="error" role="alert">{{ error }} <button type="button" @click="$emit('retry')">重新加载</button></p>
        <div v-else-if="valid" class="hp-canvas" :style="{ minWidth: geometry.w + 'px' }">
          <FlowDiagram />
          <div
            v-for="lane in geometry.lanes"
            :key="lane.flow.branchCode"
            class="rec"
            :class="{ 'hp-lane': multiple || alternate }"
            :style="alternate ? {
              top: lane.controlTop + 'px', left: lane.controlLeft + 'px', width: lane.controlWidth + 'px',
            } : multiple ? {
              top: lane.by - geometry.topY + 60 + 'px',
              left: lane.left + 'px',
              width: lane.right - lane.left + 'px',
            } : compactBranch ? {
              marginLeft: Math.max(0, lane.left + lane.right - geometry.w) + 'px',
              marginRight: Math.max(0, geometry.w - lane.left - lane.right) + 'px',
            } : undefined"
          >
            <select
              v-if="lane.flow.allowRepeat && lane.rounds.length"
              class="round"
              :aria-label="lane.flow.branchName + '轮次'"
              :value="lane.round.roundNo"
              @change="selectRound(lane, $event)"
            >
              <option v-for="item in lane.rounds" :key="item.roundNo" :value="item.roundNo">
                第 {{ item.roundNo }} 次{{ multiple ? '' : lane.flow.branchName }}
              </option>
            </select>
            <span v-if="lane.flow.allowRepeat">{{ multiple ? '共' : lane.flow.branchName }} {{ lane.rounds.length }} 次</span>
            <span v-else-if="!multiple">{{ lane.flow.branchName }}</span>
            <span v-if="lane.flow.hints.policy">{{ lane.flow.hints.policy }}</span>
            <span v-if="lane.round?.returnTime">· {{ lane.round.returnTime }} {{ lane.flow.hints.returned }}</span>
            <span v-else-if="lane.round && lane.flow.hints.running">· {{ lane.flow.hints.running }}</span>
          </div>
        </div>
      </div>
      <footer v-if="valid">
        <span class="status" aria-live="polite">{{ status }}</span
        ><slot name="actions" :next-name="nextName" />
      </footer>
    </section>
  </div>
</template>
<style>
.plan-progress {
  padding: 7px 0;
  font:
    14px/1.45 'Microsoft YaHei',
    'Noto Sans CJK SC',
    sans-serif;
  font-variant-numeric: tabular-nums;
  color: var(--hp-ink);
  container-type: inline-size;
}
.plan-progress * {
  box-sizing: border-box;
}
.plan-progress [hidden] {
  display: none !important;
}
.plan-progress section {
  background: var(--hp-bg);
  border: 1px solid var(--hp-line);
  border-radius: 5px;
}
.plan-progress header,
.plan-progress footer,
.plan-progress .rec {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 11px 13px;
}
.plan-progress header {
  border-bottom: 1px solid var(--hp-line);
  font-weight: 500;
}
.plan-progress header svg {
  width: 16px;
  height: 16px;
}
.plan-progress small,
.plan-progress .rec {
  color: var(--hp-mid);
  font-size: 12px;
  font-weight: 400;
}
.plan-progress select,
.plan-progress button {
  font-family: inherit;
  font-size: 13px;
  color: var(--hp-ink);
  background: var(--hp-bg);
  border: 1px solid var(--hp-wire);
  border-radius: 4px;
  min-height: 32px;
  padding: 5px 9px;
}
.plan-progress .rec {
  padding-top: 9px;
  justify-content: center;
}
.plan-progress footer {
  border-top: 1px solid var(--hp-line);
  justify-content: space-between;
  font-size: 13px;
}
.plan-progress footer div {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}
.plan-progress .go {
  background: var(--hp-blue);
  color: var(--hp-on);
  border-color: var(--hp-blue);
}
.plan-progress .alert {
  color: var(--hp-amber);
}
.plan-progress .status {
  color: var(--hp-blue);
}
.plan-progress {
  --hp-bg: light-dark(#ffffff, #202225);
  --hp-ink: light-dark(#222d3d, #edf1f8);
  --hp-mid: light-dark(#526178, #b7c4d8);
  --hp-line: light-dark(#e2e7ee, #3b414a);
  --hp-wire: light-dark(#c5cfdb, #687381);
  --hp-faint: light-dark(#f6f8fb, #262b32);
  --hp-blue: light-dark(#126bcd, #7dbaff);
  --hp-bluefill: light-dark(#2183e8, #86bfff);
  --hp-bluetint: light-dark(#e8f3ff, #203b59);
  --hp-on: light-dark(#ffffff, #10253b);
  --hp-amber: light-dark(#a3520b, #ffc47a);
  --hp-awire: light-dark(#ca7829, #e6a65c);
  --hp-atint: light-dark(#fff5e8, #442e1d);
  --hp-weak: light-dark(#8795a8, #9aabbe);
}
.plan-progress .hp-figure {
  padding: 12px 7px 2px;
}
.plan-progress .hp-map {
  display: block;
  width: 100%;
  height: 230px;
  overflow: visible;
  font-family: inherit;
}
.plan-progress .hp-map text {
  font-family: inherit;
  letter-spacing: 0;
  text-anchor: middle;
}
@media (pointer: coarse) {
  .plan-progress button,
  .plan-progress select {
    min-height: 44px;
  }
}
.plan-progress button,
.plan-progress select {
  cursor: pointer;
}
.plan-progress button:disabled,
.plan-progress select:disabled {
  opacity: 0.65;
  cursor: wait;
}
.plan-progress .hp-figure {
  overflow-x: auto;
}
.plan-progress .hp-map {
  min-width: 280px;
}
.plan-progress .hp-canvas {
  position: relative;
}
.plan-progress .hp-lane {
  position: absolute;
  padding: 0;
  min-height: 32px;
}
.plan-progress .hp-time,
.plan-progress .status,
.plan-progress .rec span {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>

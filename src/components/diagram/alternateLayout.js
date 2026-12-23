import { multiLayout } from './layout.js'

// 分支两端之间的主线是一组不可拆分的节点。重叠区间合并，保证跨行连线只连接主线。
function blocks(nodes, rows) {
  const index = new Map(nodes.map((n, i) => [n.nodeCode, i]))
  const ends = nodes.map((_, i) => i)
  const starts = nodes.map(() => [])
  for (const row of rows) {
    const a = index.get(row.flow.fromNode)
    const b = index.get(row.flow.returnNode)
    const lo = Math.min(a, b)
    ends[lo] = Math.max(ends[lo], a, b)
    starts[lo].push(row)
  }
  const result = []
  for (let i = 0; i < nodes.length;) {
    let last = ends[i]
    const group = []
    for (let j = i; j <= last; j++) {
      last = Math.max(last, ends[j])
      group.push(...starts[j])
    }
    result.push({ start: i, end: last + 1, rows: group })
    i = last + 1
  }
  return result
}

// 折行的外侧留出转弯通道。先按最小宽度分行，再将各行铺到同一画布。
export function foldedLayout(width, nodes, rows, time, snake) {
  const step = Math.max(104, time + 18, ...nodes.map(n => n.nodeName.length * 14 + 24))
  const margin = 20
  const available = Math.max(1, width - 2 * margin)
  const lines = []
  for (const block of blocks(nodes, rows)) {
    let line = lines.at(-1)
    // 主线文字与分支在不同行，可以共用水平空间，避免重复扣除分支宽度。
    const required = (start, group) => {
      const part = nodes.slice(start, block.end)
      const min = group.length ? multiLayout(0, part, group, time, width, true).w : 0
      return Math.max(min, step * part.length)
    }
    if (!line || required(line.start, [...line.rows, ...block.rows]) > available) {
      line = { start: block.start, rows: [] }
      lines.push(line)
    }
    line.rows.push(...block.rows)
    line.cost = required(line.start, line.rows)
    line.end = block.end
  }
  const inner = Math.max(available, ...lines.map(l => l.cost))
  const w = inner + 2 * margin
  const points = [], lanes = []
  let y = 80
  let height = 0
  lines.forEach(({ start, end, rows }, i) => {
    const reverse = snake && i % 2 === 1
    const part = nodes.slice(start, end)
    if (reverse) part.reverse()
    const grid = rows.length ? multiLayout(inner, part, rows, time, width, true) : null
    // 未执行行没有时间文本，减少上下留白，同时保留同向折行的回线通道。
    const turn = part.some(n => n.executeTime) ? 90 : 50
    if (i) y = height + turn + (snake ? 0 : 16)
    const id = j => reverse ? end - 1 - j : start + j
    part.forEach((_, j) => {
      const x = grid ? grid.pts[j] : inner * (j + 0.5) / part.length
      points[id(j)] = { x: x + margin, y, reverse, turn }
    })
    let bottom = y + 20
    for (const lane of grid?.lanes ?? []) {
      const controlTop = y - 40 + lane.by + 60
      lanes.push({ ...lane, from: id(lane.from), to: id(lane.to), tx: margin, ty: y - 40,
        controlTop, controlLeft: margin + lane.left, controlWidth: lane.right - lane.left })
      bottom = Math.max(bottom, controlTop + 72)
    }
    height = bottom
  })
  return { points, lanes, w, height: height + 10, topY: 0, dx: step, ids: [], pts: [] }
}

// 时间轴分支紧随入口插入。主线在左，分支回路走右侧独立通道。
export function verticalLayout(width, nodes, rows, time) {
  const name = Math.max(80, ...nodes.map(n => n.nodeName.length * 14),
    ...rows.map(r => r.contentWidth || 0))
  const gutter = 26 + rows.length * 10
  const w = Math.max(width, 92 + name + Math.max(86, time) + gutter)
  const points = [], lanes = []
  const index = new Map(nodes.map((n, i) => [n.nodeCode, i]))
  let y = 36
  nodes.forEach((node, from) => {
    points.push({ x: 20, y })
    y += 70
    for (const row of rows) {
      if (row.flow.fromNode !== node.nodeCode) continue
      const controlTop = y + row.sub.length * 60 + 30
      lanes.push({ ...row, from, to: index.get(row.flow.returnNode), by: y + 30,
        controlTop, controlLeft: 46, controlWidth: w - 46 - gutter,
        rail: w - 10 - lanes.length * 10 })
      y = controlTop + 110
    }
  })
  return { points, lanes, gutter, name, w, height: y - 32, topY: 0, dx: 100, ids: [], pts: [] }
}

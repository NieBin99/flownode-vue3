// 可视区域与长主线的滚动画布分开计算。上下限仅保护箭头可读性与宽屏密度。
function branchPitch(viewport, count, box, mainStep) {
  const available = Math.max(0, viewport - 84)
  const free = (available - count * box) / Math.max(1, count - 1)
  const gap = Math.min(88, mainStep * 0.85, available / (count * 6), free)
  return box + Math.max(22, gap)
}

// 桌面按节点数量和名称计算最小画布。窄屏把挂接点及相邻节点留在中间行，
// 其余两组保持主线顺序，过长时仅图内滚动，避免压缩日期或重叠。
export function layout(width, main, branch, anchor, target = anchor, hints, timeWidth = 0, compact = false, viewport = width, contentWidth = 0) {
  const all = main.map((_, i) => i)
  const split = width < 583 && anchor >= 0 && main.length > 3
  const start = split ? Math.max(0, anchor - 1) : 0
  const end = split ? target + 2 : main.length
  const ids = all.slice(start, end)
  const before = all.slice(0, start)
  const after = all.slice(end)
  const longest = names => names.reduce((max, name) => Math.max(max, name.length), 0)
  const label = longest(main)
  const step = Math.max(timeWidth, label <= 4 ? 57 : label * 14 + 8)
  const pad = Math.max(timeWidth / 2, split ? 35 : 31, label * 7 + 3)
  const box = Math.max(contentWidth, timeWidth, longest(branch) <= 4 ? 72 : longest(branch) * 14 + 28)
  const minBranch = branch.length ? Math.max(280, box + 48, (branch.length - 1) * (box + 16) / 0.58) : 0
  const w = Math.max(width, minBranch, 2 * pad + (ids.length - 1) * step,
    Math.max(before.length, after.length) * Math.max(70, step))
  const inset = Math.max(box / 2 + 4, w < 400 ? Math.max(40, w * 0.146) : w * 0.21)
  const index = ids.indexOf(anchor)
  const endIndex = ids.indexOf(target)
  const space = Math.max(80, (hints?.enter.length ?? 0) * 12 + 16, (hints?.exit.length ?? 0) * 12 + 16)
  // 挂接点靠近首尾时给折返线及说明文字留出空间。
  const natural = pad + index * (w - 2 * pad) / Math.max(1, ids.length - 1)
  const endX = pad + endIndex * (w - 2 * pad) / Math.max(1, ids.length - 1)
  const leftPad = index < 0 || natural >= inset + space ? pad : Math.max(pad, inset + space - index * step)
  const rightPad = index < 0 || w - endX >= inset + space ? pad : Math.max(pad, inset + space - (ids.length - endIndex - 1) * step)
  const size = Math.max(w, leftPad + rightPad + (ids.length - 1) * step)
  const gap = (size - leftPad - rightPad) / Math.max(1, ids.length - 1)
  const dx = ids.length > 2 ? (size - leftPad - rightPad - gap) / (ids.length - 2) : gap
  const pts = ids.map((id, i) => ids.length === 1 ? size / 2 :
    leftPad + i * dx + (id > anchor ? gap - dx : 0))
  const spacing = (size - 2 * inset) / Math.max(1, branch.length - 1)
  const maxBox = compact ? Math.min(108, Math.max(80, (viewport - 84) / Math.max(1, branch.length) - 24)) : 108
  const bw = Math.max(box, Math.min(maxBox, spacing * 0.72))
  const center = (pts[index] + pts[endIndex]) / 2
  let left = inset
  let right = size - inset
  if (compact && branch.length > 1) {
    // 保证首尾节点在挂接点外侧，跨节点返回时优先给连接线和提示留空间。
    const half = Math.max((pts[endIndex] - pts[index]) / 2 + space,
      branchPitch(viewport, branch.length, bw, gap) * (branch.length - 1) / 2)
    const margin = bw / 2 + 4
    const span = Math.min(size - 2 * margin, half * 2)
    left = Math.max(margin, Math.min(center - span / 2, size - margin - span))
    right = left + span
  }
  const pitch = (right - left) / Math.max(1, branch.length - 1)
  const boxx = branch.map((_, i) => branch.length === 1 ? center :
    i === branch.length - 1 ? right : left + i * pitch)
  return {
    w: size, ids, pts, before, after, hx: pts[index], dx, bw, boxx,
    left: branch.length === 1 ? Math.min(pts[index] - space, center - bw / 2 - 12) : left,
    right: branch.length === 1 ? Math.max(pts[endIndex] + space, center + bw / 2 + 12) : right,
    topY: before.length ? -117 : -37,
    height: (branch.length ? 230 : 102) + (before.length ? 80 : 0) + (after.length ? 95 : 0),
  }
}
// 各分支占用一个闭区间。区间互不相交的组并排，组内短路径在上、长路径从外侧绕行。
// 坐标均为 SVG 像素。画布不足时扩大图内滚动区，不缩小文字与控件。
export function multiLayout(width, nodes, rows, timeWidth = 0, viewport = 0, singleRow = false) {
  const index = new Map(nodes.map((n, i) => [n.nodeCode, i]))
  const spans = rows.map(row => {
    const from = index.get(row.flow.fromNode)
    const to = index.get(row.flow.returnNode)
    return { ...row, from, to, lo: Math.min(from, to), hi: Math.max(from, to) }
  }).sort((a, b) => a.lo - b.lo || a.hi - b.hi)
  const groups = []
  for (const item of spans) {
    const last = groups.at(-1)
    if (!last || item.lo > last.hi) {
      groups.push({ lo: item.lo, hi: item.hi, items: [item] })
    } else {
      last.hi = Math.max(item.hi, last.hi)
      last.items.push(item)
    }
  }

  const depth = Math.max(...groups.map(g => g.items.length))
  const step = Math.max(62, timeWidth, 6 * depth + 20, ...nodes.map(n => n.nodeName.length * 14 + 8))
  const firstY = 145 + (depth - 1) * 16
  const pitch = 172
  // 每组先预留独立的走线通道、提示和节点宽度，再分配容器剩余空间。
  for (const g of groups) {
    g.items.sort((a, b) => (a.hi - a.lo) - (b.hi - b.lo))
    const margin = 12 + 16 * (g.items.length - 1)
    g.clearance = margin + 28
    g.min = Math.max((g.hi - g.lo) * step + 2 * g.clearance, ...g.items.map(item => {
      const { flow, sub } = item
      item.box = Math.max(72, item.contentWidth ?? 0, timeWidth, ...sub.map(n => n.nodeName.length * 14 + 16))
      const hints = Math.max(flow.hints.enter.length, flow.hints.exit.length) * 12
      const note = Math.max(flow.hints.running.length, flow.hints.returned.length + 12, flow.hints.empty.length)
      return 2 * margin + Math.max(
        (item.box + 24) * sub.length + 16,
        hints * 2 + flow.branchName.length * 14 + 48,
        Math.max((flow.hints.policy?.length ?? 0) * 12 + 154, note * 12 + 24),
      )
    }))
  }
  const groupAt = new Map(groups.map(g => [g.lo, g]))
  const columns = []
  const all = nodes.map((_, i) => i)
  const compact = !singleRow && width < 583
  const startId = compact ? groups[0].lo : 0
  const lastId = compact ? groups.at(-1).hi : nodes.length - 1
  const before = all.slice(0, startId)
  const after = all.slice(lastId + 1)
  const ids = all.slice(startId, lastId + 1)
  for (let i = startId; i <= lastId;) {
    const g = groupAt.get(i)
    const count = g ? g.hi - g.lo + 1 : 1
    columns.push({ g, count, start: i, min: g?.min ?? step })
    i += count
  }
  const min = columns.reduce((a, c) => a + c.min, 0)
  const w = Math.max(min, width, Math.max(before.length, after.length) * step)
  const extra = (w - min) / ids.length
  const pts = []
  let cursor = 0
  for (const { g, count, start, min } of columns) {
    const span = min + count * extra
    const center = cursor + span / 2
    const usable = g ? (span - 2 * g.clearance) / Math.max(1, count - 1) : span
    const gap = Math.min(usable, Math.max(step, w / ids.length * 0.78))
    for (let i = 0; i < count; i++) pts[start + i] = center + (i - (count - 1) / 2) * gap
    if (g) {
      g.center = center
      g.span = span
    }
    cursor += span
  }

  // 单组居中时主线保持等距，支路可利用两端节点下方的留白。
  if (groups.length === 1 && groups[0].lo + groups[0].hi === startId + lastId) {
    const g = groups[0]
    const gap = Math.min((w - step) / Math.max(1, ids.length - 1),
      (w - 2 * g.clearance) / Math.max(1, g.hi - g.lo))
    ids.forEach((id, i) => { pts[id] = w / 2 + (i - (ids.length - 1) / 2) * gap })
    g.span = Math.min(w, Math.max(g.min, pts[g.hi] - pts[g.lo] + Math.max(160, 2 * g.clearance), w * 0.72))
  }
  const lanes = []
  for (const g of groups) {
    const half = g.span / 2
    g.items.forEach((item, level) => {
      const { sub, lo, hi, from, to, box } = item
      const track = g.items.length - 1 - level
      const left = g.center - half + 12 + 16 * track
      const right = 2 * g.center - left
      const bw = Math.max(box, Math.min(108, (right - left - 16) / sub.length - 24))
      const preferred = viewport ? branchPitch(viewport, sub.length, bw, w / ids.length) : 210
      const gap = Math.min(preferred, (right - left - 40 - bw) / Math.max(1, sub.length - 1))
      const boxx = sub.map((_, i) => g.center + (i - (sub.length - 1) / 2) * gap)
      const by = firstY + level * pitch
      lanes.push({
        ...item, left, right, by, bw, boxx, center: g.center, reverse: from > to,
        // 同一端点的回路分别从左右端口出入，外层提前转弯。
        x1: pts[lo] - 5 - level * 3, x2: pts[hi] + 5 + level * 3,
        bendY: 70 + track * 16,
      })
    })
  }
  return {
    w, ids, pts: ids.map(id => pts[id]), dx: step, before, after, lanes,
    topY: before.length ? -117 : -37,
    afterY: firstY + (depth - 1) * pitch + 200,
    height: firstY + (depth - 1) * pitch + 177 + (before.length ? 80 : 0) + (after.length ? 90 : 0),
  }
}

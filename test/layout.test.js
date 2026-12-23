import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layout, multiLayout } from '../src/components/diagram/layout.js'

import { foldedLayout, verticalLayout } from '../src/components/diagram/alternateLayout.js'

const nodes = Array.from({ length: 9 }, (_, i) => ({ nodeCode: String(i), nodeName: '环节' + i }))
function row(a, b, count = 3) {
  return {
    flow: {
      fromNode: String(a), returnNode: String(b), branchName: '复核',
      hints: { enter: '进入', exit: '返回', running: '办理中', returned: '已返回', empty: '' },
    },
    sub: nodes.slice(0, count),
  }
}

test('不相交的端点范围并排，共用端点及嵌套范围分层，反向保持方向', () => {
  const rows = [row(3, 1), row(2, 2), row(6, 7)]
  const { lanes: [inner, outer, other] } = multiLayout(1280, nodes, rows)
  assert.equal(inner.by, other.by)
  assert.ok(outer.by > inner.by && outer.left < inner.left && outer.right > inner.right)
  assert.ok(outer.reverse && outer.right < other.left)
  assert.ok(outer.bendY < inner.bendY)
})

test('窄屏、交错区间、同点回路、多节点和长名称均为节点与通道留出空间', () => {
  const rows = [row(0, 4), row(2, 6), row(4, 4, 1), row(6, 2, 8), row(7, 8)]
  rows[1].sub = [{ nodeName: '外部意见复核与重新提交' }]
  for (const width of [280, 390, 1280, 2400]) {
    const { lanes, w, pts } = multiLayout(width, nodes, rows)
    assert.equal(lanes.length, rows.length)
    assert.ok(pts.every((x, i) => i === 0 || x - pts[i - 1] >= 61))
    for (const [i, a] of lanes.entries()) {
      assert.ok(a.left >= 0 && a.right <= w)
      assert.ok(a.x1 >= a.left + 16 && a.x2 <= a.right - 16)
      assert.ok(a.boxx[0] - a.bw / 2 >= a.left + 19)
      assert.ok(a.boxx.at(-1) + a.bw / 2 <= a.right - 19)
      assert.ok(a.boxx.every((x, j) => j === 0 || x - a.boxx[j - 1] >= a.bw + 23))
      for (const b of lanes.slice(i + 1)) {
        assert.ok(Math.abs(a.by - b.by) >= 160 || a.right < b.left || b.right < a.left)
      }
    }
  }
})

test('长主线上的单分支收紧后，连接端点对齐且主线不变', () => {
  const args = [1676, Array(20).fill('阶段'), ['开始', '监测', '结束'], 9, 9, undefined, 72]
  const original = layout(...args)
  const gaps = [390, 760, 1204].map(width => {
    const tight = layout(...args, true, width)
    assert.deepEqual(tight.pts, original.pts)
    assert.equal(tight.boxx[0], tight.left)
    assert.equal(tight.boxx[2], tight.right)
    assert.ok(Math.abs(tight.boxx[1] - tight.hx) < 0.01)
    return tight.boxx[1] - tight.left - tight.bw
  })
  assert.ok(gaps[0] >= 22 && gaps[0] < gaps[1] && gaps[1] < gaps[2] && gaps[2] <= 88)
})

test('长文本、多节点与首尾挂接时，箭头和文字均有空间', () => {
  for (const [a, b] of [[0, 0], [1, 8], [9, 9]]) {
    for (const count of [2, 3, 5]) {
      const g = layout(900, Array(10).fill('阶段'), Array(count).fill('复核'), a, b, undefined, 72, true, 390, 165)
      assert.ok(g.left >= g.bw / 2 && g.right <= g.w - g.bw / 2)
      assert.ok(g.left <= g.pts[a] - 80 && g.right >= g.pts[b] + 80)
      assert.ok(g.bw >= 165 && g.boxx[1] - g.left >= g.bw + 21.99)
    }
  }
})

test('蛇形交替反向，同向折行始终从左到右，长流程每个节点只排一次', () => {
  for (const count of [20, 30, 50]) {
    const list = Array.from({ length: count }, (_, i) => ({ nodeCode: String(i), nodeName: '阶段' }))
    for (const snake of [true, false]) {
      const g = foldedLayout(680, list, [], 72, snake)
      assert.equal(g.points.length, count)
      assert.ok(g.points[6].y > g.points[5].y)
      assert.equal(g.points[6].x > g.points[7].x, snake)
      assert.equal(new Set(g.points.map(p => [p.x, p.y].join())).size, count)
    }
  }
})

test('折行中返回点与入口同排，前后向分支不改变业务方向', () => {
  const rows = [row(4, 2), row(7, 7)]
  for (const width of [330, 750, 1200]) {
    const g = foldedLayout(width, nodes, rows, 72, true)
    assert.equal(g.lanes.length, 2)
    for (const lane of g.lanes) {
      assert.equal(nodes[lane.from].nodeCode, lane.flow.fromNode)
      assert.equal(nodes[lane.to].nodeCode, lane.flow.returnNode)
      assert.equal(g.points[lane.from].y, g.points[lane.to].y)
      assert.ok(lane.controlTop + 32 < g.height)
    }
  }
})

test('纵向分支位于入口下方，返回通道独立', () => {
  const g = verticalLayout(360, nodes, [row(2, 2), row(2, 5), row(7, 4)], 72)
  assert.equal(new Set(g.lanes.map(l => l.rail)).size, 3)
  for (const lane of g.lanes) {
    assert.ok(g.points[lane.from].y < lane.by)
    assert.ok(lane.controlTop < g.points[lane.from + 1].y)
  }
})

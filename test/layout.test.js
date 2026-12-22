import { test } from 'node:test'
import assert from 'node:assert/strict'
import { multiLayout } from '../src/components/PlanProgress/layout.js'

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

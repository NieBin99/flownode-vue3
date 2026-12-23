import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assembleProgress } from '../src/api/assemble.js'

const sample = () => JSON.parse(readFileSync(new URL('../examples/ORDER.json', import.meta.url)))

test('三参数示例按轮次组装，保留状态文案，缺省节点待执行', () => {
  const input = sample()
  input.data.records.reverse()
  const result = assembleProgress(input)
  assert.equal(result.statusDescr, '等待复核')
  assert.equal(result.mainNodes.at(-1).status, 'PENDING')
  assert.equal(result.currentBranch, 'FIX')
  assert.deepEqual(result.branches[0].rounds.map(r => r.returnTime), ['09:21', null])
})

test('拒绝不匹配的版本、状态编码类型、轮次和返回时间', () => {
  for (const change of [
    x => x.data.version++,
    x => { x.data.status = '40' },
    x => { x.data.currentRound = 1 },
    x => { delete x.data.records[3].returnTime },
    x => { x.status[0].default = false },
    x => { x.template.branches[0].repeat = false },
  ]) {
    const input = sample()
    change(input)
    assert.throws(() => assembleProgress(input), /进度数据格式异常/)
  }
})

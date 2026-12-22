import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validProgress } from '../src/components/PlanProgress/validProgress.js'

// 直接校验公开文档中的数据，防止字段规则变更后示例失效。
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const sample = JSON.parse(readme.match(/```json\s*([\s\S]*?)\s*```/)[1])

test('README 主线示例接受后端原文，拒绝空时间和未执行节点的非空时间', () => {
  assert.ok(validProgress(sample))
  for (const currentTime of ['09:15', '2026-12-23T09:15:03+08:00', '今日 9时15分']) {
    assert.ok(validProgress({ ...sample, currentTime }))
  }
  for (const [index, value] of [[0, ' '], [1, 123], [2, '09:15']]) {
    const data = structuredClone(sample)
    data.mainNodes[index].executeTime = value
    assert.equal(validProgress(data), false)
  }
})

test('已完成分支保留返回时间精度，拒绝空白字符串', () => {
  const data = JSON.parse(readFileSync(new URL('../examples/DOC-03.json', import.meta.url)))
  const round = data.branches.flatMap(flow => flow.rounds).find(item => item.status === 'COMPLETED')
  round.returnTime = '12/23 09:15:03.125'
  assert.ok(validProgress(data))
  round.returnTime = ' '
  assert.equal(validProgress(data), false)
})

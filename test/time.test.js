import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assembleProgress } from '../src/api/assemble.js'

const sample = () => JSON.parse(readFileSync(new URL('../examples/ORDER.json', import.meta.url)))
test('执行时间原样显示，拒绝空白返回时间和数字时间戳', () => {
  const input = sample()
  const time = '2026/12/23 09:15:03.125'
  input.data.records[0].time = time
  assert.equal(assembleProgress(input).mainNodes[0].executeTime, time)
  input.data.records[0].time = 123
  assert.throws(() => assembleProgress(input), /执行时间/)
  const second = sample()
  second.data.records[3].returnTime = ' '
  assert.throws(() => assembleProgress(second), /返回时间/)
})

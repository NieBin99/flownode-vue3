import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { assembleProgress } from '../src/api/assemble.js'

const folder = new URL('../examples/', import.meta.url)
const names = readdirSync(folder).filter(name => name.endsWith('.json')).sort()
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const demo = readFileSync(new URL('../src/Demo.vue', import.meta.url), 'utf8')

test('示例目录、文档与演示使用同一组数据', () => {
  assert.equal(names.length, 6)
  for (const name of names) {
    assert.ok(demo.includes('../examples/' + name))
    assert.ok(readme.includes('/examples/' + name))
    assert.ok(readme.includes('?sample=' + name.slice(0, -5)))
  }
})

for (const name of names) {
  test(name + ' 三参数可直接绘制，当前节点与后端一致', () => {
    const sample = JSON.parse(readFileSync(new URL(name, folder)))
    assert.deepEqual(Object.keys(sample).sort(), ['data', 'status', 'template'])
    const view = assembleProgress(sample)
    assert.equal(view.currentNode, sample.data.current)
    assert.equal(view.planStatus, sample.data.current === null ? 'COMPLETED' : 'RUNNING')
    assert.equal(view.currentRound, sample.data.currentRound || null)
  })
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validProgress } from '../src/components/PlanProgress/validProgress.js'

for (const id of ['DOC-01', 'DOC-02', 'DOC-03']) {
  test(id + ' 示例有效且拒绝旧版本', () => {
    const data = JSON.parse(readFileSync(new URL('../examples/' + id + '.json', import.meta.url)))
    assert.equal(validProgress(data), true)
    assert.equal(validProgress({ ...data, schemaVersion: 2 }), false)
  })
}

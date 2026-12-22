import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { initial } from '../../native/core/control.mts'
import { parseCommand, transition } from './control-reference.mjs'

const vectors = JSON.parse(readFileSync(new URL('../../lite/cases.json', import.meta.url), 'utf8'))
assert.equal(vectors.schema, 1)

for (const [id, text, mode, body, extra = false] of vectors.line) {
  test(`Lite first line: ${id}`, () => {
    assert.deepEqual(parseCommand(text), extra ? { mode, body, extra: true } : { mode, body })
  })
}

test('Lite events across independent session keys', async (t) => {
  const sessions = new Map()
  for (const row of vectors.events) {
    await t.test(row.case, () => {
      const session = row.session ?? 'parent'
      const entry = sessions.get(session) ?? { state: initial, seen: new Set() }
      const input = {
        key: { host: 'fixture', profile: 'test', session, generation: 0 },
        id: row.id, order: row.order, text: row.text,
        origin: row.origin ?? 'human_direct', accepted: row.accepted ?? true,
      }
      const result = transition(entry.state, input, entry.seen.has(row.id))
      assert.equal(result.status, row.status)
      assert.equal(result.state.mode, row.mode)
      assert.equal(result.state.revision, row.revision)
      assert.equal(result.state.extra ?? false, row.extra ?? false)
      assert.equal(result.intent?.body ?? null, row.body)
      if (result.status !== 'committed') assert.deepEqual(result.state, entry.state)
      if (result.status === 'committed') entry.seen.add(row.id)
      sessions.set(session, { ...entry, state: result.state })
    })
  }
})

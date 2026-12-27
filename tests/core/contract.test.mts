import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { initial, parseCommand } from '../../native/core/control.mts'
import { CoreStore } from '../../native/core/store.mts'

const cases = JSON.parse(readFileSync(new URL('../../lite/cases.json', import.meta.url), 'utf8'))
assert.equal(cases.schema, 1)
const root = {host:'web', profile:'fixture', session:'parent', generation:0}

test('native parser matches all public Lite line vectors including the exact body', () => {
  for (const [name, text, mode, body, extra] of cases.line)
    assert.deepEqual(parseCommand(text), extra ? {mode, body, extra} : {mode, body}, name)
})

test('every accepted Lite vector survives a fresh SQLite read in its own scope', t => {
  const db = new CoreStore(':memory:')
  t.after(() => db.close())
  for (const row of cases.events) {
    const key = {...root, session:row.session ?? root.session}
    const before = db.ensure(key)
    const result = db.receive(key, {
      key, id:row.id, order:row.order, text:row.text,
      origin:row.origin ?? 'human_direct', accepted:row.accepted ?? true,
    })
    assert.equal(result.status, row.status, row.case)
    assert.equal(result.state.mode, row.mode, row.case)
    assert.equal(result.state.extra ?? false, row.extra ?? false, row.case)
    assert.equal(result.state.revision, row.revision, row.case)
    assert.equal(result.intent?.body ?? null, row.body, row.case)
    if (row.status !== 'committed') assert.deepEqual(result.state, before, row.case)
    assert.deepEqual(db.resume(key), result.state, row.case)
  }
})

test('Extra, normal ON and OFF do not change who can claim a running task', t => {
  const db = new CoreStore(':memory:')
  t.after(() => db.close())
  db.create(root)
  const send = (id:string, text:string, deps:string[] = []) =>
    db.receiveNext(root, {key:root, id, text, origin:'human_direct', accepted:true}, deps)
  const first = send('request', '/URGENT-EXTRA  Keep Case')
  assert.equal(first.intent?.body, ' Keep Case')
  assert.equal(first.state.extra, true)
  assert.throws(() => db.claim(root, db.ready(root)[0], 'worker', false))
  const task = db.claim(root, db.ready(root)[0], 'worker', true)
  assert.throws(() => send('rollback', '/urgent go', ['missing']))
  assert.deepEqual(db.resume(root), first.state)
  const child = db.fork(root, 'fork')
  assert.deepEqual(db.resume(child), initial)
  assert.equal(send('regular', '【急急如律令】').state.extra, undefined)
  assert.equal(send('request', '/urgent-extra').status, 'duplicate')
  assert.equal(db.resume(root).extra, undefined)
  assert.equal(send('again', '/urgent-extra').state.extra, true)
  const off = send('off', '【ReTuRn 0】')
  assert.equal(off.state.mode, 'OFF')
  assert.equal(off.state.extra, undefined)
  assert.equal(db.task(root, task.id)?.status, 'running')
  assert.equal(db.checkpoint(root, task, 'succeeded', 'verified').status, 'succeeded')
  assert.equal(db.tasks(root).length, 1)
  assert.deepEqual(db.resume(child), initial)
})

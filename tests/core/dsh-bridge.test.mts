import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CoreStore } from '../../native/core/store.mts'

const key = {host:'dsh-web-test',profile:'ue2-isolated',session:'session-1',generation:0}

test('DSH bridge creates scopes idempotently and assigns Core-local order atomically', t => {
  const db = new CoreStore(':memory:')
  t.after(() => db.close())
  assert.equal(db.ensure(key).mode, 'OFF')
  assert.equal(db.ensure(key).mode, 'OFF')
  const first = db.receiveNext(key, {
    key, id:'command-1', origin:'human_direct', accepted:true, text:'/urgent inspect'
  })
  assert.equal(first.status, 'committed')
  assert.equal(first.state.lastOrder, 0)
  assert.equal(first.state.mode, 'ON')
  assert.equal(first.intent?.body, 'inspect')

  const duplicate = db.receiveNext(key, {
    key, id:'command-1', origin:'human_direct', accepted:true, text:'/urgent inspect'
  })
  assert.equal(duplicate.status, 'duplicate')
  assert.equal(duplicate.intent, null)
  assert.equal(db.resume(key).lastOrder, 0)

  const second = db.receiveNext(key, {
    key, id:'command-2', origin:'human_direct', accepted:true, text:'/urgent-off'
  })
  assert.equal(second.status, 'committed')
  assert.equal(second.state.lastOrder, 1)
  assert.equal(second.state.mode, 'OFF')
  assert.equal(second.intent, null)
})

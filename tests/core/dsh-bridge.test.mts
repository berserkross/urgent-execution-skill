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

test('native authority is explicit and cannot bypass sequencing or dependency validation', t => {
  const db = new CoreStore(':memory:')
  t.after(() => db.close())
  db.ensure(key)
  const input = {key, id:'native-1', origin:'native_command', accepted:true, text:'/urgent inspect'}
  assert.equal(db.receiveNext(key,input).state.mode,'OFF')
  assert.equal(db.receiveNext(key,{...input,id:'other',origin:'tool'},[],'native_command').intent,null)
  assert.throws(()=>db.receive(key,{...input,order:null as unknown as number}))
  const next = {...input,id:'native-2'}
  assert.throws(()=>db.receiveNext(key,next,['absent'],'native_command'))
  assert.equal(db.task(key,next.id),undefined)
  assert.equal(db.resume(key).mode,'OFF')
  const result = db.receiveNext(key,next,[],'native_command')
  assert.equal(result.state.lastOrder,2)
  assert.equal(result.intent?.body,'inspect')
  assert.equal(db.task(key,next.id)?.status,'pending')
})

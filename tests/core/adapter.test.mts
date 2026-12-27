import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CoreStore } from '../../native/core/store.mts'
import { parseCommand, type Input } from '../../native/core/control.mts'

test('C12 simulated DSH acceptance, drop, redelivery, fork and local control', t => {
  const db=new CoreStore(':memory:')
  t.after(()=>db.close())
  const key={host:'mock-dsh',profile:'web',session:'root',generation:0}
  const initial=db.create(key)
  const pending={key,id:'a',order:0,text:'/urgent inspect',origin:'human_direct',accepted:false}
  const dispatches:string[]=[]
  function settle(event:Input) {
    const result=db.receive(key,event)
    if (result.intent) {
      // Only this simulated host can schedule work, with its own permission decision.
      const task=db.ready(key).find(x=>x.id===result.intent?.id)!
      const granted=db.claim(key,task,'mock-worker',true)
      dispatches.push(result.intent.body)
      db.checkpoint(key,granted,'succeeded','fake-result')
    }
    return result.state
  }
  assert.equal(parseCommand(pending.text).mode,'ON')
  assert.deepEqual(db.resume(key),initial)
  assert.deepEqual(settle(pending),initial)
  assert.deepEqual(dispatches,[])
  const committed={...pending,accepted:true}
  assert.equal(settle(committed).mode,'ON')
  settle(committed)
  assert.equal(db.resume(db.fork(key,'branch')).mode,'OFF')
  const off={...committed,id:'b',order:1,text:'/urgent-off'}
  assert.equal(settle(off).mode,'OFF')
  assert.equal(settle({...committed,order:2}).mode,'OFF')
  assert.deepEqual(dispatches,['inspect'])
  assert.deepEqual(db.ready(key),[])
})

test('C12 all six standalone controls generate no dispatch', t => {
  const db=new CoreStore(':memory:')
  t.after(()=>db.close())
  const key={host:'mock-dsh',profile:'web',session:'s',generation:0}
  db.create(key)
  const inputs = ['/urgent','【return 0】','【急急如律令Extra】','【急急如律令】','/URGENT-EXTRA','/urgent-off']
  for (const [order,text] of inputs.entries()) {
    const r=db.receive(key,{key,id:'e'+order,order,text,origin:'human_direct',accepted:true})
    assert.equal(r.intent,null)
    assert.equal(r.state.revision,[1,2,3,3,3,4][order])
    assert.equal(r.state.extra ?? false,order === 2 || order === 4)
  }
  assert.deepEqual(db.tasks(key),[])
})

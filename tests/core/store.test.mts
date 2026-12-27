import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, unlinkSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { CoreStore } from '../../native/core/store.mts'
import { runReady } from '../../native/core/run.mts'

const key = {host:'mock', profile:'p', session:'A', generation:0}
function message(order:number, text='/urgent read') {
  return {key, id:'t'+order, order, origin:'human_direct', accepted:true, text}
}

function tempFile(t: TestContext) {
  const root = process.env.UE_TEST_DIR || tmpdir()
  const path = join(root, 'ue2-test-' + randomUUID() + '.sqlite')
  // An explicit fixture directory is managed by the caller.
  if (!process.env.UE_TEST_DIR) t.after(() => unlinkSync(path))
  return path
}

test('C07 durable resume, new generation, unknown scope, replay after OFF', t => {
  const path=tempFile(t)
  const db=new CoreStore(path)
  assert.throws(()=>db.resume(key),/unknown session/)
  db.create(key)
  const on=db.receive(key,message(0, '/URGENT-EXTRA read'))
  assert.equal(on.state.extra, true)
  db.close()

  const second=new CoreStore(path)
  assert.equal(second.resume(key).extra, true)
  assert.deepEqual(second.resume(key),on.state)
  assert.throws(()=>second.resume({...key,generation:1}))
  const off=second.receive(key,message(1,'/urgent-off'))
  second.close()

  const third=new CoreStore(path)
  t.after(()=>third.close())
  assert.deepEqual(third.resume(key),off.state)
  assert.equal(third.receive(key,{...message(0),order:2}).status,'duplicate')
  assert.equal(third.resume(key).mode,'OFF')
  assert.equal(third.resume(key).extra,undefined)
  assert.equal(third.tasks(key).length,1)
})

test('C07 reject foreign DB, schema drift and inconsistent snapshot', t => {
  const path=tempFile(t)
  const old=new DatabaseSync(path)
  old.exec('CREATE TABLE unrelated (id TEXT)')
  old.close()
  assert.throws(()=>new CoreStore(path),/unsupported/)

  const other=tempFile(t)
  const db=new CoreStore(other)
  db.create(key)
  db.receive(key,message(0))
  db.close()
  const fault=new DatabaseSync(other)
  fault.exec("UPDATE events SET mode='OFF'")
  const corrupt=new CoreStore(other)
  assert.throws(()=>corrupt.resume(key),/invalid session/)
  fault.exec("UPDATE events SET mode='ON', lastControl='missing'")
  assert.throws(()=>corrupt.resume(key),/invalid session/)
  corrupt.close()
  fault.exec('PRAGMA user_version=99')
  fault.close()
  assert.throws(()=>new CoreStore(other),/unsupported/)
})

test('v1 databases are left untouched, and an older Extra flag cannot be revived by a stale link', t => {
  const legacyPath = tempFile(t)
  const legacy = new DatabaseSync(legacyPath)
  legacy.exec('PRAGMA application_id=1430590002; PRAGMA user_version=1; CREATE TABLE old_data(x)')
  legacy.close()
  const saved = readFileSync(legacyPath)
  assert.throws(() => new CoreStore(legacyPath), /unsupported/)
  assert.deepEqual(readFileSync(legacyPath), saved)

  const path = tempFile(t)
  const db = new CoreStore(path)
  db.create(key)
  db.receive(key, message(0, '/urgent-extra'))
  db.receive(key, message(1, '/urgent'))
  db.receive(key, message(2, 'continue'))
  db.close()
  const fault = new DatabaseSync(path)
  fault.exec("UPDATE events SET extra=1,lastControl='t0' WHERE id='t2'")
  fault.close()
  const reopened = new CoreStore(path)
  t.after(() => reopened.close())
  assert.throws(() => reopened.resume(key), /invalid session/)
})

test('C08 two processes compete for the same receipt and claim', {timeout:15000}, async t => {
  const path=tempFile(t)
  const db=new CoreStore(path)
  db.create(key)
  const mod=new URL('../../native/core/store.mts',import.meta.url).href
  const workers=['w1','w2'].map(owner=>{
    const code=`
      import { CoreStore } from '${mod}'
      const db=new CoreStore(${JSON.stringify(path)})
      const key=${JSON.stringify(key)}
      process.once('message',()=>{
        const result=db.receive(key,${JSON.stringify(message(0))})
        const task=db.tasks(key)[0]
        let claimed=false
        try {
          db.claim(key,task,'${owner}',true)
          claimed=true
        } catch(e) {
          if (!e.message.includes('blocked or stale')) throw e
        }
        db.close()
        process.send({status:result.status,claimed})
        process.disconnect()
      })
      process.send('ready')
    `
    return spawn(process.execPath,['--input-type=module','--eval',code],
                 {stdio:['ignore','ignore','inherit','ipc']})
  })
  t.after(()=>{ for (const w of workers) if (w.exitCode===null) w.kill() })
  const exits=workers.map(w=>once(w,'exit'))
  await Promise.all(workers.map(w=>once(w,'message')))
  const answers=workers.map(w=>once(w,'message'))
  for (const w of workers) w.send('start')
  const results=(await Promise.all(answers)).map(([answer])=>answer)
  for (const [code] of await Promise.all(exits)) assert.equal(code,0)
  assert.deepEqual(results.map(r=>r.status).sort(),['committed','duplicate'])
  assert.equal(results.filter(r=>r.claimed).length,1)
  assert.equal(db.resume(key).revision,1)
  assert.equal(db.tasks(key).length,1)
  assert.equal(db.ready(key).length,0)
  db.close()
})

test('C08 rollback covers mode, event ID, task and partial edges', t => {
  const db=new CoreStore(':memory:')
  t.after(()=>db.close())
  db.create(key)
  const before=db.receive(key,message(0,'read')).state
  assert.throws(()=>db.receive(key,message(1),['t0','absent']),/FOREIGN KEY/)
  assert.deepEqual(db.resume(key),before)
  assert.equal(db.tasks(key).length,1)
  assert.equal(db.receive(key,message(1),['t0']).status,'committed')
})

test('two independent connections share slot and resource limits across different task IDs', async t => {
  const path = tempFile(t)
  const first = new CoreStore(path), second = new CoreStore(path)
  t.after(() => { first.close(); second.close() })
  const plan = ['same','same','other','third'].map((name,i)=>({id:'t'+i, reads:[], writes:[name]}))
  first.create(key)
  plan.forEach((_,i) => first.receive(key,message(i)))
  const hold = Promise.withResolvers<void>()
  const done = {status:'succeeded' as const, reference:'verified'}
  const a = runReady(first,key,plan,{
    owner:'one',capacity:()=>2,authorized:t=>t.id==='t0',
    execute:async () => {await hold.promise;return done},
  })
  const secondTasks:string[] = []
  const b = runReady(second,key,plan,{
    owner:'two',capacity:()=>2,authorized:()=>true,
    execute:async task => {secondTasks.push(task.id);await hold.promise;return done},
  })
  try {
    assert.deepEqual(secondTasks,['t2'])
    assert.deepEqual(first.tasks(key).map(t=>t.status),['running','pending','running','pending'])
  } finally {
    hold.resolve()
    await Promise.all([a,b])
  }
  assert.deepEqual(secondTasks,['t2','t1','t3'])
  assert.ok(second.tasks(key).every(task=>task.status==='succeeded' && task.version===2))
})

test('C09 DAG joins, failed parent, missing, repeated and cyclic edges', t => {
  const db=new CoreStore(':memory:')
  t.after(()=>db.close())
  db.create(key)
  for (const bad of [['t0'],['future']]) assert.throws(()=>db.receive(key,message(0),bad))
  db.receive(key,message(0))
  db.receive(key,message(1))
  assert.throws(()=>db.receive(key,message(2),['t0','t0']))
  db.receive(key,message(2),['t0','t1'])
  assert.deepEqual(db.ready(key).map(x=>x.id),['t0','t1'])
  const [a,b,c]=db.tasks(key)
  assert.throws(()=>db.claim(key,c,'worker',true))
  db.checkpoint(key,db.claim(key,b,'worker',true),'succeeded','b1')
  assert.throws(()=>db.claim(key,c,'worker',true))
  db.checkpoint(key,db.claim(key,a,'worker',true),'succeeded','a1')
  assert.deepEqual(db.ready(key).map(x=>x.id),['t2'])
  db.receive(key,message(3),['t2'])
  db.checkpoint(key,db.claim(key,c,'worker',true),'failed','c1')
  assert.deepEqual(db.ready(key),[])
})

test('C10 claim requires grant, checkpoint owner and version, OFF keeps work', t => {
  const db=new CoreStore(':memory:')
  t.after(()=>db.close())
  db.create(key)
  db.receive(key,message(0))
  const [task]=db.ready(key)
  assert.throws(()=>db.claim(key,task,'worker',false))
  const live=db.claim(key,task,'worker',true)
  assert.throws(()=>db.claim(key,task,'other',true))
  assert.throws(()=>db.checkpoint(key,{...live,owner:'other'},'paused','bad'))
  const next=db.checkpoint(key,live,'running','step1')
  assert.throws(()=>db.checkpoint(key,live,'succeeded','stale'))
  db.receive(key,message(1,'/urgent-off'))
  assert.equal(db.tasks(key)[0].status,'running')
  const paused=db.checkpoint(key,next,'paused','step2')
  assert.throws(()=>db.claim(key,task,'old',true))
  const resumed=db.claim(key,paused,'other',true)
  assert.equal(resumed.checkpoint,'step2')
  assert.equal(db.resume(key).mode,'OFF')
  const child=db.fork(key,'B')
  db.receive(child,{...message(0),key:child})
  assert.throws(()=>db.checkpoint(child,resumed,'succeeded','wrong'))
  assert.throws(()=>db.claim(child,task,'other',true))
  const done=db.checkpoint(key,resumed,'succeeded','result')
  assert.throws(()=>db.checkpoint(key,done,'failed','overwrite'))
  assert.throws(()=>db.claim(key,done,'other',true))
})

test('C11 interrupted work stays blocked until reconciled, no payload persisted', t => {
  const path=tempFile(t)
  const db=new CoreStore(path)
  db.create(key)
  const e={...message(0,'/urgent demo-private-text'),attachments:['demo-image-handle']}
  db.receive(key,e)
  const running=db.claim(key,db.ready(key)[0],'worker',true)
  db.checkpoint(key,running,'running','step1')
  db.receive(key,message(1),['t0'])
  db.close()
  const bytes=readFileSync(path)
  for (const s of ['demo-private-text','demo-image-handle','/urgent'])
    assert.equal(bytes.includes(s),false)
  const restart=new CoreStore(path)
  t.after(()=>restart.close())
  assert.equal(restart.receive(key,e).intent,null)
  assert.deepEqual(restart.ready(key),[])
  const [held]=restart.tasks(key)
  assert.equal(held.checkpoint,'step1')
  assert.throws(()=>restart.claim(key,held,'new',true))
  restart.checkpoint(key,held,'succeeded','verified')
  assert.equal(restart.ready(key)[0].id,'t1')
})

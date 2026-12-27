import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as tick } from 'node:timers/promises'
import { CoreStore } from '../../native/core/store.mts'
import { runReady, type Assignment } from '../../native/core/run.mts'

const key = {host:'fixture', profile:'test', session:'independent', generation:0}
const job = (id:string, writes:string[]=[], reads:string[]=[]): Assignment => ({id,writes,reads})
const ok = (id:string) => ({status:'succeeded' as const, reference:'checked.'+id})

function setup(t:TestContext, plan:Assignment[], needs:Record<string,string[]>={}) {
  const db = new CoreStore(':memory:')
  t.after(() => db.close())
  db.create(key)
  for (const {id} of plan)
    db.receiveNext(key, {key,id,text:'synthetic',origin:'human_direct',accepted:true}, needs[id])
  return db
}

test('refill as soon as a short prerequisite finishes, without waiting for the slow sibling', async t => {
  const plan = [job('slow'),job('fix',['module']),job('review',[],['module']),job('extra')]
  const db = setup(t, plan, {review:['fix']})
  const slow = Promise.withResolvers<void>(), hold = Promise.withResolvers<void>()
  const started:string[] = []
  const run = runReady(db,key,plan,{
    owner:'controller', capacity:() => 2, authorized:() => true,
    async execute(task) {
      started.push(task.id)
      if (task.id === 'slow') await slow.promise
      if (task.id === 'review') await hold.promise
      return ok(task.id)
    },
  })
  await tick()
  assert.deepEqual(started,['slow','fix','review'])
  assert.equal(db.task(key,'slow')?.status,'running')
  assert.equal(db.task(key,'fix')?.status,'succeeded')
  hold.resolve()
  await tick()
  assert.equal(db.task(key,'extra')?.status,'succeeded')
  slow.resolve()
  assert.deepEqual(await run, {started:4,peak:2,denied:[],uncertain:[],
    states:{succeeded:4,pending:0,running:0,paused:0,failed:0}})
  assert.equal(db.tasks(key).filter(x => x.status==='succeeded').length,4)
})

test('two readers can overlap, while a writer and a second writer must wait', async t => {
  const plan = [job('r1',[],['file']),job('r2',[],['file']),job('w1',['file']),job('w2',['file'])]
  const db = setup(t,plan)
  const seen:string[][] = []
  await runReady(db,key,plan,{
    owner:'controller', capacity:() => 4, authorized:() => true,
    async execute(task) {
      seen.push(db.tasks(key).filter(x => x.status==='running').map(x => x.id))
      await tick()
      return ok(task.id)
    },
  })
  assert.deepEqual(seen,[['r1'],['r1','r2'],['w1'],['w2']])
})

test('no grant reuse, no relaunch after a pause, no check after a failed prerequisite', async t => {
  const plan = ['allowed','denied','paused','failed','review'].map(id=>job(id))
  const db = setup(t,plan,{review:['failed']})
  const executed:string[]=[]
  const host = {
    owner:'controller', capacity:() => 2, authorized:({id}:{id:string})=>id!=='denied',
    async execute({id}:{id:string}) {
      executed.push(id)
      if (id==='failed' || id==='paused') return {status:id as 'failed'|'paused',reference:'checked'}
      return ok(id)
    },
  }
  assert.deepEqual((await runReady(db,key,plan,host)).denied,['denied'])
  await runReady(db,key,plan,host)
  assert.deepEqual(executed,['allowed','paused','failed'])
  for (const id of ['denied','review']) assert.equal(db.task(key,id)?.status,'pending')
})

test('a lost outcome holds the claim, drains siblings and prevents a blind retry', async t => {
  const plan = [job('lost',['asset']),job('sibling'),job('later',['asset'])]
  const db = setup(t,plan)
  const host = {
    owner:'fixture', capacity:() => 2, authorized:()=>true,
    async execute({id}:{id:string}) {
      if (id === 'lost') throw Error('delivery unknown')
      await tick()
      return ok(id)
    },
  }
  const result = await runReady(db,key,plan,host)
  assert.deepEqual(result.uncertain,['lost'])
  assert.equal(db.task(key,'sibling')?.status,'succeeded')
  assert.equal(db.task(key,'lost')?.status,'running')
  await runReady(db,key,plan,host)
  assert.equal(db.task(key,'later')?.status,'pending')
  assert.equal(db.task(key,'lost')?.version,1)
})

test('capacity changes curb new launches without cancelling live jobs or inheriting approval', async t => {
  const plan = [job('live'),job('next')]
  const db = setup(t,plan)
  let slots = 1
  const host = {
    owner:'fixture', capacity:()=>slots, authorized:()=>true,
    async execute({id}:{id:string}) { slots=0;return ok(id) },
  }
  await runReady(db,key,plan,host)
  assert.equal(db.task(key,'live')?.status,'succeeded')
  assert.equal(db.task(key,'next')?.status,'pending')
  await assert.rejects(runReady(db,key,[job('next'),job('next')],host))
  await assert.rejects(runReady(db,key,[job('next'),job('missing')],host),/unknown assignment/)
  await assert.rejects(runReady(db,key,plan,{...host,capacity:()=>Infinity}))
  assert.equal(db.task(key,'next')?.status,'pending')
})

test('a restarted coordinator cannot assume an unknown running assignment is independent', async t => {
  const plan = [job('orphan'),job('ready')]
  const db = setup(t,plan)
  db.claim(key,db.task(key,'orphan')!,'old',true)
  await runReady(db,key,[job('ready')],{
    owner:'new', capacity:()=>3, authorized:()=>true, execute:async t=>ok(t.id),
  })
  assert.equal(db.task(key,'ready')?.status,'pending')
})

test('switching the host session during an await cannot redirect later work or checkpoints', async t => {
  const plan = [job('first'), job('next')]
  const db = setup(t, plan)
  const selected = {...key}
  const other = {...key, session:'other'}
  db.create(other)
  for (const {id} of plan)
    db.receiveNext(other, {key:other,id,text:'synthetic',origin:'human_direct',accepted:true})
  const result = await runReady(db,selected,plan,{
    owner:'controller', capacity:()=>1, authorized:()=>true,
    async execute(task) {
      await tick()
      selected.session = other.session
      return ok(task.id)
    },
  })
  assert.deepEqual(result.uncertain,[])
  assert.deepEqual(db.tasks(key).map(t=>t.status),['succeeded','succeeded'])
  assert.deepEqual(db.tasks(other).map(t=>t.status),['pending','pending'])
})

test('a counterexample after the ordinary checks prevents delivery of a faulty result', async t => {
  const plan = [job('edit',['route']),job('smoke',[],['route']),job('audit',[],['route']),job('ship')]
  const db = setup(t,plan,{smoke:['edit'],audit:['edit'],ship:['smoke','audit']})
  // Deliberately inject the old case-sensitive behavior. No second writer.
  const candidate = (text:string) => text === '/urgent'
  await runReady(db,key,plan,{
    owner:'fixture',capacity:()=>2,authorized:()=>true,
    async execute(task) {
      if (task.id==='smoke') assert.equal(candidate('/urgent'),true)
      if (task.id==='audit' && !candidate('/UrGeNt'))
        return {status:'failed',reference:'mixed-case-counterexample'}
      return ok(task.id)
    },
  })
  assert.equal(db.task(key,'smoke')?.status,'succeeded')
  assert.equal(db.task(key,'audit')?.status,'failed')
  assert.equal(db.task(key,'ship')?.status,'pending')
  assert.deepEqual(db.ready(key),[])
})

test('the grant check runs only for work with a free slot and a non-conflicting resource', async t => {
  const plan = [job('a',['shared']),job('b',['shared']),job('c',['other'])]
  const db = setup(t,plan)
  const checks:string[]=[]
  db.claim(key,db.task(key,'a')!,'original',true)
  await runReady(db,key,plan,{
    owner:'next', capacity:()=>2,
    authorized:task=>{checks.push(task.id);return true}, execute:async task=>ok(task.id),
  })
  assert.deepEqual(checks,['c'])
  assert.equal(db.task(key,'b')?.status,'pending')
  assert.equal(db.task(key,'c')?.status,'succeeded')
})

test('an invalid completion stays unresolved, and another coordinator cannot repeat it', async t => {
  const plan = [job('work',['shared']),job('dependent',[],['shared'])]
  const db = setup(t,plan)
  const host = {
    owner:'fixture',capacity:()=>2,authorized:()=>true,
    execute:async () => ({status:'succeeded' as const,reference:''}),
  }
  assert.deepEqual((await runReady(db,key,plan,host)).uncertain,['work'])
  const later = await runReady(db,key,plan,host)
  assert.deepEqual(later.uncertain,[])
  assert.equal(later.started,0)
  assert.equal(later.peak,0)
  assert.deepEqual(later.states,{succeeded:0,running:1,pending:1,paused:0,failed:0})
  assert.equal(db.task(key,'work')?.status,'running')
  assert.equal(db.task(key,'dependent')?.version,0)
})

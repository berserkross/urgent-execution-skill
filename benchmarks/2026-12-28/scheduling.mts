/** Local scheduling experiment. Uses promises and an in-memory store, no agents. */
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { CoreStore, type Task } from '../../native/core/store.mts'
import { runReady } from '../../native/core/run.mts'

const key = {host:'synthetic', profile:'timer', session:'example', generation:0}
const graph = [
  {id:'a', units:3, needs:[]},
  {id:'b', units:1, needs:[]},
  {id:'c', units:1, needs:['b']},
  {id:'d', units:1, needs:['c']},
  {id:'join', units:1, needs:['a','d']},
]
const plan = graph.map(({id})=>({id, reads:[], writes:[]}))
const unitMs = 60
const orders = ['SBR','SRB','BSR','BRS','RSB','RBS']

async function trial(strategy:string) {
  const db = new CoreStore(':memory:')
  let busy = 0, peak = 0
  const finished = new Set<string>()
  try {
    db.create(key)
    for (const {id,needs} of graph)
      db.receiveNext(key,{key,id,accepted:true,origin:'human_direct',text:'synthetic'},needs)
    const host = {
      owner:'timer',
      capacity:()=>strategy === 'S' ? 1 : 2,
      authorized:({id}:Task) => plan.some(item => item.id === id),
      async execute({id}:Task) {
        const job = graph.find(item => item.id === id)!
        assert.ok(job.needs.every(dep=>finished.has(dep)))
        peak = Math.max(peak, ++busy)
        await delay(job.units*unitMs)
        busy--
        assert.ok(!finished.has(id))
        finished.add(id)
        return {status:'succeeded' as const,reference:'timer.'+id}
      },
    }
    const start = performance.now()
    for (let i=0; i<graph.length && finished.size<graph.length; i++) {
      // B takes only the currently ready batch. R refills from the whole plan.
      const ready = new Set(db.ready(key).map(t=>t.id))
      const selected = strategy==='B' ? plan.filter(job=>ready.has(job.id)).slice(0,2) : plan
      const {uncertain,denied} = await runReady(db,key,selected,host)
      assert.deepEqual([uncertain,denied],[[],[]])
      if (strategy!=='B') break
    }
    const elapsed = Math.round(performance.now()-start)
    assert.equal(finished.size,graph.length)
    assert.equal(peak,host.capacity())
    assert.ok(db.tasks(key).every(t=>t.status==='succeeded' && t.version===2))
    return elapsed
  } finally {
    db.close()
  }
}

const results:Record<string,number[]> = {S:[],B:[],R:[]}
for (const order of orders)
  for (const method of order) results[method].push(await trial(method))
console.log(JSON.stringify({unitMs,orders,elapsedMs:results}))

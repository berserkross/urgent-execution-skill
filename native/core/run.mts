import { handle, type Key } from './control.mts'
import type { CoreStore, Task } from './store.mts'

/** Host-defined canonical resource IDs, never inferred from a prompt or file name. */
export type Assignment = Readonly<{
  id:string
  reads:readonly string[]
  writes:readonly string[]
}>
type Completion = { status:'succeeded'|'failed'|'paused', reference:string }
type Host = {
  owner:string
  capacity:()=>number
  /** Synchronous read of a pre-existing grant, never an approval prompt. */
  authorized:(task:Task)=>boolean
  execute:(claim:Task)=>Promise<Completion>
}

function conflicts(a:Assignment, b:Assignment) {
  return a.writes.some(id => b.reads.includes(id) || b.writes.includes(id)) ||
    b.writes.some(id => a.reads.includes(id))
}

/**
 * Drain a fixed plan in priority order. The host owns grants, concurrency
 * policy, resources, independent verification and any dispatch. A slot is
 * released only after the result is checkpointed. No automatic retries.
 */
export async function runReady(db:CoreStore, session:Key, plan:readonly Assignment[], host:Host) {
  // The host can change its selected session while an execution is in flight.
  const key = {...session}
  const owner = handle(host.owner)
  const specs = new Map<string,Assignment>()
  for (const {id, reads, writes} of plan) {
    if (specs.has(id) || !Array.isArray(reads) || !Array.isArray(writes))
      throw new Error('ambiguous assignment')
    specs.set(handle(id), {id, reads:Array.from(reads, handle), writes:Array.from(writes, handle)})
  }
  const known = new Set(db.tasks(key).map(task => task.id))
  for (const id of specs.keys()) if (!known.has(id)) throw new Error('unknown assignment')
  const denied:string[] = [], uncertain:string[] = []
  const active = new Map<string, Promise<string>>()
  let started = 0, peak = 0, inFlight = 0

  async function execute(task:Task) {
    started++
    peak = Math.max(peak, ++inFlight)
    try {
      const result = await host.execute(task)
      if (!['succeeded','failed','paused'].includes(result.status)) throw new Error('missing outcome')
      db.checkpoint(key,task,result.status,result.reference)
    } catch {
      // The host might already have acted. Preserve the claim for reconciliation.
      uncertain.push(task.id)
    } finally {
      inFlight--
    }
    return task.id
  }

  try {
    while (true) {
      if (!uncertain.length) {
        const ready = new Map(db.ready(key).map(t => [t.id,t]))
        for (const [id, spec] of specs) {
          const task = ready.get(id)
          if (!task || task.status !== 'pending' || denied.includes(id)) continue
          const limit = host.capacity()
          if (!Number.isSafeInteger(limit) || limit < 0) throw new Error('invalid capacity')
          if (active.size >= limit || uncertain.length) break
          const fits = (running:readonly string[]) => running.length < limit && running.every(other => {
            const current = specs.get(other)
            return current !== undefined && !conflicts(spec, current)
          })
          const claim = db.claimIfAvailable(key, task, owner, fits, t => host.authorized(t))
          if (claim === 'denied') denied.push(id)
          else if (claim) active.set(id, execute(Object.freeze(claim)))
        }
      }
      if (!active.size) break
      active.delete(await Promise.race(active.values()))
    }
  } finally {
    await Promise.all(active.values())
  }
  // Count this run's callbacks separately from the durable state of the plan.
  const states = {pending:0, running:0, paused:0, failed:0, succeeded:0}
  for (const task of db.tasks(key)) if (specs.has(task.id)) states[task.status]++
  return {started, peak, states, denied, uncertain}
}

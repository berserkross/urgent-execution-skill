import { DatabaseSync } from 'node:sqlite'
import { handle, initial, scopeOf, transition } from './control.mts'
import type { Input, Key, Result, State } from './control.mts'

export type Task = Readonly<{
  scope: string
  id: string
  status: 'pending' | 'running' | 'paused' | 'succeeded' | 'failed'
  owner: string | null
  version: number
  checkpoint: string | null
}>
type Update = 'running' | 'paused' | 'succeeded' | 'failed'

// A receipt is also the state snapshot at that order. No transcript replay on resume.
const schema = `
  CREATE TABLE sessions(scope TEXT PRIMARY KEY) STRICT;
  CREATE TABLE events(
    scope TEXT NOT NULL REFERENCES sessions,
    id TEXT NOT NULL, lastOrder INTEGER NOT NULL CHECK(lastOrder>=0),
    mode TEXT NOT NULL CHECK(mode IN ('ON','OFF')),
    extra INTEGER NOT NULL CHECK(extra IN (0,1) AND (extra=0 OR mode='ON')),
    revision INTEGER NOT NULL CHECK(revision>=0), lastControl TEXT,
    PRIMARY KEY(scope,id), UNIQUE(scope,lastOrder)
  ) STRICT;
  CREATE INDEX by_control ON events(scope,lastOrder DESC) WHERE id=lastControl;
  CREATE TABLE tasks(
    scope TEXT NOT NULL, id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK(status IN ('pending','running','paused','succeeded','failed')),
    owner TEXT, version INTEGER NOT NULL DEFAULT 0, checkpoint TEXT,
    PRIMARY KEY(scope,id), FOREIGN KEY(scope,id) REFERENCES events(scope,id)
  ) STRICT;
  CREATE INDEX by_status ON tasks(scope,status);
  CREATE TABLE edges(
    scope TEXT NOT NULL, child TEXT NOT NULL, parent TEXT NOT NULL,
    PRIMARY KEY(scope,child,parent), CHECK(child<>parent),
    FOREIGN KEY(scope,child) REFERENCES tasks(scope,id),
    FOREIGN KEY(scope,parent) REFERENCES tasks(scope,id)
  ) STRICT;
  CREATE VIEW ready AS
    SELECT t.* FROM tasks t WHERE t.status IN ('pending','paused') AND NOT EXISTS (
      SELECT 1 FROM edges e JOIN tasks p ON p.scope=e.scope AND p.id=e.parent
      WHERE e.scope=t.scope AND e.child=t.id AND p.status<>'succeeded'
    );
  PRAGMA application_id=1430590002;
  PRAGMA user_version=2;
`

/** One local SQLite file per trust domain. No calls to a harness or model. */
export class CoreStore {
  readonly #db: DatabaseSync
  readonly #sql: ReturnType<DatabaseSync['createTagStore']>

  constructor(path: string) {
    if (!path) throw new Error('dedicated store required')
    this.#db = new DatabaseSync(path, {timeout:3000, enableForeignKeyConstraints:true})
    try {
      this.#sql = this.#db.createTagStore(32)
      this.#write(() => {
        const app = this.#sql.get`PRAGMA application_id`?.application_id
        const version = this.#sql.get`PRAGMA user_version`?.user_version
        if (app === 0 && version === 0 && !this.#sql.get`SELECT 1 FROM sqlite_schema LIMIT 1`)
          this.#db.exec(schema)
        else if (app !== 1430590002 || version !== 2)
          throw new Error('foreign or unsupported store')
      })
    } catch (err) {
      this.close()
      throw err
    }
  }

  close() { this.#db.close() }

  #write<T>(fn: () => T): T {
    this.#db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      this.#db.exec('COMMIT')
      return result
    } catch (err) {
      if (this.#db.isTransaction) this.#db.exec('ROLLBACK')
      throw err
    }
  }

  create(key: Key): State {
    const scope = scopeOf(key)
    this.#sql.run`INSERT INTO sessions(scope) VALUES (${scope})`
    return initial
  }

  /** Atomically create an empty scope if absent, without resetting existing state. */
  ensure(key: Key): State {
    const scope = scopeOf(key)
    return this.#write(() => {
      this.#sql.run`INSERT INTO sessions(scope) VALUES (${scope}) ON CONFLICT(scope) DO NOTHING`
      return this.resume(key)
    })
  }

  fork(parent: Key, session: string): Key {
    this.resume(parent)
    const child = {...parent, session}
    this.create(child)
    return child
  }

  resume(key: Key): State {
    const scope = scopeOf(key)
    // Normal ON and Extra share a revision. Check against the most recent
    // control in this scope, not just the row named by the latest snapshot.
    const row = this.#sql.get`SELECT e.mode,e.extra,e.revision,e.lastOrder,e.lastControl,
        c.id AS controlId, c.mode AS controlMode, c.extra AS controlExtra,
        c.revision AS controlRevision
      FROM events e LEFT JOIN events c ON c.scope=e.scope AND c.lastOrder=(
        SELECT lastOrder FROM events WHERE scope=e.scope AND id=lastControl
        ORDER BY lastOrder DESC LIMIT 1)
      WHERE e.scope=${scope} ORDER BY e.lastOrder DESC LIMIT 1`
    if (!row) {
      if (!this.#sql.get`SELECT 1 FROM sessions WHERE scope=${scope}`)
        throw new Error('unknown session')
      return initial
    }
    const lastControl = row.lastControl
    if ((lastControl !== null && typeof lastControl !== 'string') ||
        (row.mode !== 'ON' && row.mode !== 'OFF') ||
        (row.extra !== 0 && row.extra !== 1) || (row.extra === 1 && row.mode !== 'ON') ||
        typeof row.revision !== 'number' || typeof row.lastOrder !== 'number' ||
        row.revision > row.lastOrder+1 || (row.revision%2 === 1) !== (row.mode === 'ON') ||
        (lastControl === null ? row.revision !== 0 || row.controlId !== null :
          lastControl !== row.controlId || row.extra !== row.controlExtra ||
          row.mode !== row.controlMode || row.revision !== row.controlRevision))
      throw new Error('invalid session snapshot')
    const state: State = {mode:row.mode, revision:row.revision, lastOrder:row.lastOrder, lastControl}
    return row.extra ? {...state, extra:true} : state
  }

  receive(key: Key, input: Input, dependsOn: readonly string[] = []): Result {
    if (input.accepted === true && !Number.isSafeInteger(input.order)) throw new TypeError('invalid accepted order')
    return this.#admit(key, input, input.order, dependsOn, 'human_direct')
  }

  /** Allocate a contiguous order inside the admission transaction. An adapter
   * must explicitly opt into a non-human native command channel. */
  receiveNext(key: Key, input: Omit<Input, 'order'>, dependsOn: readonly string[] = [],
              channel: 'human_direct' | 'native_command' = 'human_direct'): Result {
    return this.#admit(key, input, null, dependsOn, channel)
  }

  #admit(key: Key, input: Omit<Input, 'order'>, order: number | null,
         dependsOn: readonly string[], channel: 'human_direct' | 'native_command'): Result {
    const scope = scopeOf(key)
    if (scopeOf(input.key) !== scope) throw new Error('wrong session')
    if (input.accepted !== true) return {status:'rejected',state:this.resume(key),intent:null}
    return this.#write(() => {
      const state = this.resume(key)
      const id = handle(input.id)
      const seen = this.#sql.get`SELECT 1 FROM events WHERE scope=${scope} AND id=${id}`
      const sequenced = {...input, order:order === null ? state.lastOrder+1 : order}
      const result = transition(state,sequenced,Boolean(seen),channel)
      if (result.status !== 'committed') return result
      const {mode, extra, revision, lastOrder, lastControl} = result.state
      this.#sql.run`INSERT INTO events(scope,id,lastOrder,mode,extra,revision,lastControl)
        VALUES (${scope},${id},${lastOrder},${mode},${extra ? 1 : 0},${revision},${lastControl})`
      if (!Array.isArray(dependsOn) || (!result.intent && dependsOn.length))
        throw new Error('invalid dependencies')
      if (result.intent) {
        this.#sql.run`INSERT INTO tasks(scope,id) VALUES (${scope},${id})`
        // Immutable edges to already existing tasks only. FKs + no self-edge imply a DAG.
        for (const parent of dependsOn)
          this.#sql.run`INSERT INTO edges(scope,child,parent) VALUES (${scope},${id},${handle(parent)})`
      }
      return result
    })
  }

  task(key: Key, id: string): Task | undefined {
    return this.#sql.get`SELECT * FROM tasks WHERE scope=${scopeOf(key)} AND id=${handle(id)}` as Task | undefined
  }

  tasks(key: Key): Task[] {
    return this.#sql.all`SELECT * FROM tasks WHERE scope=${scopeOf(key)} ORDER BY rowid` as Task[]
  }

  ready(key: Key): Task[] {
    return this.#sql.all`SELECT * FROM ready WHERE scope=${scopeOf(key)} ORDER BY id` as Task[]
  }

  /** Inspect running jobs and claim within the same write transaction.
   * Predicates must be synchronous, side-effect-free, and shared by all
   * coordinators of this session. An unknown active job must block the claim. */
  claimIfAvailable(key:Key, task:Task, owner:string, fits:(running:readonly string[])=>boolean,
                   authorized:(task:Task)=>boolean):Task | 'denied' | undefined {
    return this.#write(() => {
      if (task.scope !== scopeOf(key)) throw new Error('wrong session')
      const current = this.task(key,task.id)
      if (!current || current.status !== 'pending' || current.version !== task.version) return undefined
      const live = this.#sql.all`SELECT id FROM tasks WHERE scope=${scopeOf(key)} AND status='running'`
      if (fits(live.map(row => String(row.id))) !== true) return undefined
      const granted = authorized(Object.freeze(current)) === true
      if (!granted) return 'denied'
      return this.claim(key,current,owner,granted)
    })
  }

  /** Caller must check host grants, step barriers and resource limits before each claim. */
  claim(key: Key, task: Task, owner: string, authorized: boolean): Task {
    const scope = scopeOf(key)
    if (authorized !== true || task.scope !== scope) throw new Error('claim denied')
    const row = this.#sql.get`UPDATE tasks SET status='running',owner=${handle(owner)},version=version+1
      WHERE scope=${scope} AND id=${handle(task.id)} AND version=${task.version}
        AND EXISTS (SELECT 1 FROM ready WHERE scope=${scope} AND id=${task.id})
      RETURNING *`
    if (!row) throw new Error('task blocked or stale')
    return row as Task
  }

  /** Compare-and-swap using the exact claim or last checkpoint. Never retries an action. */
  checkpoint(key: Key, task: Task, status: Update, reference: string): Task {
    const scope = scopeOf(key)
    if (task.scope !== scope || !task.owner ||
        !['running','paused','succeeded','failed'].includes(status))
      throw new Error('invalid checkpoint')
    const row = this.#sql.get`UPDATE tasks SET status=${status},checkpoint=${handle(reference)},
        version=version+1 WHERE scope=${scope} AND id=${handle(task.id)}
        AND status='running' AND owner=${task.owner} AND version=${task.version}
      RETURNING *`
    if (!row) throw new Error('claim stale or inactive')
    return row as Task
  }
}

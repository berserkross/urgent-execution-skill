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
    revision INTEGER NOT NULL CHECK(revision>=0), lastControl TEXT,
    PRIMARY KEY(scope,id), UNIQUE(scope,lastOrder)
  ) STRICT;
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
  PRAGMA user_version=1;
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
        else if (app !== 1430590002 || version !== 1)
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
    const row = this.#sql.get`SELECT e.mode,e.revision,e.lastOrder,e.lastControl,
        c.id AS controlId, c.mode AS controlMode, c.revision AS controlRevision
      FROM events e LEFT JOIN events c ON c.scope=e.scope AND c.id=e.lastControl
      WHERE e.scope=${scope} ORDER BY e.lastOrder DESC LIMIT 1`
    if (!row) {
      if (!this.#sql.get`SELECT 1 FROM sessions WHERE scope=${scope}`)
        throw new Error('unknown session')
      return initial
    }
    if ((row.mode !== 'ON' && row.mode !== 'OFF') ||
        typeof row.revision !== 'number' || typeof row.lastOrder !== 'number' ||
        row.revision > row.lastOrder+1 || (row.revision%2 === 1) !== (row.mode === 'ON') ||
        (row.lastControl === null ? row.revision !== 0 :
          typeof row.lastControl !== 'string' || row.lastControl !== row.controlId ||
          row.mode !== row.controlMode || row.revision !== row.controlRevision))
      throw new Error('invalid session snapshot')
    return {mode:row.mode, revision:row.revision, lastOrder:row.lastOrder, lastControl:row.lastControl}
  }

  receive(key: Key, input: Input, dependsOn: readonly string[] = []): Result {
    const scope = scopeOf(key)
    if (scopeOf(input.key) !== scope) throw new Error('wrong session')
    if (input.accepted !== true) return {status:'rejected',state:this.resume(key),intent:null}
    return this.#write(() => {
      const id = handle(input.id)
      const seen = this.#sql.get`SELECT 1 FROM events WHERE scope=${scope} AND id=${id}`
      const result = transition(this.resume(key),input,Boolean(seen))
      if (result.status !== 'committed') return result
      const {mode, revision, lastOrder, lastControl} = result.state
      this.#sql.run`INSERT INTO events(scope,id,lastOrder,mode,revision,lastControl)
        VALUES (${scope},${id},${lastOrder},${mode},${revision},${lastControl})`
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

  /**
   * Assign the next contiguous Core-local order inside the same write transaction.
   * Use this at hosts whose own event sequence includes unrelated event kinds.
   */
  receiveNext(key: Key, input: Omit<Input, 'order'>, dependsOn: readonly string[] = []): Result {
    const scope = scopeOf(key)
    if (scopeOf(input.key) !== scope) throw new Error('wrong session')
    if (input.accepted !== true) return {status:'rejected',state:this.resume(key),intent:null}
    return this.#write(() => {
      const state = this.resume(key)
      const sequenced = {...input, order:state.lastOrder+1}
      const id = handle(sequenced.id)
      const seen = this.#sql.get`SELECT 1 FROM events WHERE scope=${scope} AND id=${id}`
      const result = transition(state,sequenced,Boolean(seen))
      if (result.status !== 'committed') return result
      const {mode, revision, lastOrder, lastControl} = result.state
      this.#sql.run`INSERT INTO events(scope,id,lastOrder,mode,revision,lastControl)
        VALUES (${scope},${id},${lastOrder},${mode},${revision},${lastControl})`
      if (!Array.isArray(dependsOn) || (!result.intent && dependsOn.length))
        throw new Error('invalid dependencies')
      if (result.intent) {
        this.#sql.run`INSERT INTO tasks(scope,id) VALUES (${scope},${id})`
        for (const parent of dependsOn)
          this.#sql.run`INSERT INTO edges(scope,child,parent) VALUES (${scope},${id},${handle(parent)})`
      }
      return result
    })
  }

  tasks(key: Key): Task[] {
    return this.#sql.all`SELECT * FROM tasks WHERE scope=${scopeOf(key)} ORDER BY rowid` as Task[]
  }

  ready(key: Key): Task[] {
    return this.#sql.all`SELECT * FROM ready WHERE scope=${scopeOf(key)} ORDER BY id` as Task[]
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

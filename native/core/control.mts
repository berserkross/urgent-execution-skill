/** Pure protocol. Only the trusted adapter can attest origin and acceptance. */
export type Mode = 'ON' | 'OFF'
export type Key = Readonly<{
  host: string
  profile: string
  session: string
  generation: number
}>
export type Input = Readonly<{
  key: Key
  id: string
  order: number
  origin: string
  accepted: boolean
  text: string
  attachments?: readonly string[]
}>
export type State = Readonly<{
  mode: Mode
  revision: number
  lastOrder: number
  lastControl: string | null
}>
export type Intent = { id: string, body: string, attachments: readonly string[] }
export type Result = {
  status: 'committed' | 'duplicate' | 'stale' | 'gap' | 'rejected'
  state: State
  intent: Intent | null
}
export const initial: State = Object.freeze({
  mode:'OFF', revision:0, lastOrder:-1, lastControl:null
})

const commands: readonly [string, Mode][] = [
  ['【急急如律令】','ON'], ['【return 0】','OFF'],
  ['/urgent-off','OFF'], ['/urgent','ON']
]

export function parseCommand(text: string): {mode: Mode | null, body: string} {
  if (typeof text !== 'string') throw new TypeError('raw text required')
  const end = text.search(/[\r\n]/)
  const first = end < 0 ? text : text.slice(0,end)
  for (const [token, mode] of commands) {
    if (first === token) {
      const next = end < 0 ? text.length : end + (text.startsWith('\r\n',end) ? 2 : 1)
      return {mode, body:text.slice(next)}
    }
    if (token.startsWith('/') && first.startsWith(token+' ') &&
        /\S/.test(first.slice(token.length+1))) {
      return {mode, body:text.slice(token.length+1)}
    }
  }
  return {mode:null, body:text}
}

// Opaque local handles only. No user text, paths, credentials or raw session names.
export function handle(value: string): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_.:-]{1,128}$/.test(value))
    throw new TypeError('invalid opaque handle')
  return value
}

export function scopeOf(key: Key): string {
  if (!Number.isSafeInteger(key.generation) || key.generation < 0)
    throw new TypeError('invalid generation')
  return JSON.stringify([handle(key.host),handle(key.profile),handle(key.session),key.generation])
}

/** seen must refer to this key + id, read in the same transaction as state. */
export function transition(state: State, input: Input, seen: boolean,
                           channel: 'human_direct' | 'native_command' = 'human_direct'): Result {
  if (input.accepted !== true) return {status:'rejected', state, intent:null}
  handle(input.id)
  if (!Number.isSafeInteger(input.order) || input.order < 0)
    throw new TypeError('invalid accepted order')
  if (seen) return {status:'duplicate', state, intent:null}
  if (input.order <= state.lastOrder) return {status:'stale', state, intent:null}
  if (input.order !== state.lastOrder+1) return {status:'gap', state, intent:null}

  const next = {...state, lastOrder:input.order}
  if (input.origin !== channel || (channel !== 'human_direct' && channel !== 'native_command')) return {status:'committed', state:next, intent:null}
  const {mode, body} = parseCommand(input.text)
  if (mode !== null) {
    if (mode !== state.mode) next.revision++
    next.mode = mode
    next.lastControl = input.id
  }
  const attachments = input.attachments === undefined ? [] : input.attachments
  if (!Array.isArray(attachments)) throw new TypeError('invalid attachments')
  for (const id of attachments) handle(id)
  const intent = body.trim() || attachments.length
    ? {id:input.id, body, attachments:[...attachments]} : null
  return {status:'committed', state:next, intent}
}

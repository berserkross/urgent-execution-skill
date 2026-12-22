// Standalone protocol fixture for Lite's prompt-defined controls. This is not a host adapter.
export const initial = Object.freeze({
  mode: 'OFF', revision: 0, lastOrder: -1, lastControl: null,
})

const commands = [
  ['【急急如律令】', 'ON'], ['【return 0】', 'OFF'],
  ['/urgent-off', 'OFF'], ['/urgent', 'ON'],
]

function parseBaseline(text) {
  if (typeof text !== 'string') throw new TypeError('raw text required')
  const end = text.search(/[\r\n]/)
  const first = end < 0 ? text : text.slice(0, end)
  for (const [token, mode] of commands) {
    if (first === token) {
      const next = end < 0 ? text.length : end + (text.startsWith('\r\n', end) ? 2 : 1)
      return { mode, body: text.slice(next) }
    }
    if (token.startsWith('/') && first.startsWith(token + ' ') &&
        /\S/.test(first.slice(token.length + 1))) {
      return { mode, body: text.slice(token.length + 1) }
    }
  }
  return { mode: null, body: text }
}

function baseline(state, input, seen) {
  if (input.accepted !== true) return { status: 'rejected', state, intent: null }
  if (seen) return { status: 'duplicate', state, intent: null }
  if (input.order <= state.lastOrder) return { status: 'stale', state, intent: null }
  if (input.order !== state.lastOrder + 1) return { status: 'gap', state, intent: null }
  const next = { ...state, lastOrder: input.order }
  if (input.origin !== 'human_direct') return { status: 'committed', state: next, intent: null }
  const { mode, body } = parseBaseline(input.text)
  if (mode !== null) {
    if (mode !== state.mode) next.revision += 1
    next.mode = mode
    next.lastControl = input.id
  }
  const attachments = input.attachments ?? []
  const intent = body.trim() || attachments.length ? { id: input.id, body, attachments: [...attachments] } : null
  return { status: 'committed', state: next, intent }
}

function normalizeExtra(text) {
  const end = text.search(/[\r\n]/)
  const first = end < 0 ? text : text.slice(0, end)
  const ascii = first.replace(/[A-Z]/g, letter => letter.toLowerCase())
  if (ascii === '【急急如律令extra】') return '/urgent' + text.slice(first.length)
  const slash = '/urgent-extra'
  if (ascii === slash || (ascii.startsWith(slash + ' ') && /\S/.test(first.slice(slash.length + 1)))) {
    return '/urgent' + text.slice(slash.length)
  }
  return null
}

export function parseCommand(text) {
  const normalized = normalizeExtra(text)
  const parsed = parseBaseline(normalized ?? text)
  return normalized === null ? parsed : { ...parsed, extra: true }
}

export function transition(state, input, seen) {
  if (input.accepted !== true || input.origin !== 'human_direct') return baseline(state, input, seen)
  const normalized = normalizeExtra(input.text)
  const result = baseline(state, normalized === null ? input : { ...input, text: normalized }, seen)
  if (result.status !== 'committed' || (normalized === null && parseBaseline(input.text).mode === null)) return result
  const { extra: _extra, ...next } = result.state
  return { ...result, state: normalized === null ? next : { ...next, extra: true } }
}

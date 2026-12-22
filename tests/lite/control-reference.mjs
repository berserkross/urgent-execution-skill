// Preview reference used by the Lite fixtures. The packaged Native Core remains ON/OFF.
import { parseCommand as parseBaseline, transition as baseline } from '../../native/core/control.mts'

function normalizeExtra(text) {
  const first = text.split(/[\r\n]/, 1)[0]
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

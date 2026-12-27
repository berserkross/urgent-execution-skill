// DSH 0.3.0-rc.3 offline evidence only. No authority, database, command dispatch
// or model access. An RPC and an append cannot attest who typed a message.
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { zstdDecompressSync } from 'node:zlib'
import { parseCommand } from '../core/control.mts'

const id = value => typeof value === 'string' && value.length > 0

function liveStart(header, events, inheritedEventCount) {
  if (header.type !== 'session' || header.version !== 4 || !id(header.id) ||
      typeof header.isSeeded !== 'boolean' || header.delegationDepth !== 0)
    throw new Error('expected a v4 primary session')
  let lastSeed = -1, lastFork = -1
  for (const [index, event] of events.entries()) {
    if (event.seq !== index || !Number.isSafeInteger(event.time)) throw new Error('incomplete sequence')
    if (event.type === 'session/end-seed') {
      lastSeed = index
      if (event.data.inherited === true) lastFork = index
    }
  }
  if (header.isSeeded
    ? lastFork < 0 || inheritedEventCount !== lastFork
    : lastFork !== -1 || (inheritedEventCount !== undefined && inheritedEventCount !== 0))
    throw new Error('missing or inconsistent fork boundary')
  // A later untagged restore also separates historical work from new work.
  return lastSeed + 1
}

function ownerShape(message) {
  return message?.role === 'user' && id(message.id) && message.source?.kind === 'user' &&
    id(message.source.rpcId) && !Object.hasOwn(message.source, 'principal') &&
    Array.isArray(message.content) && message.content.length === 1 &&
    message.content[0]?.type === 'text' && typeof message.content[0].text === 'string'
}

/** Count correlations on a single complete log. Caller supplies the host cut for a fork. */
export function inspectDelivery([header, ...events], inheritedEventCount) {
  const start = liveStart(header, events, inheritedEventCount)
  const messages = new Map(), requests = new Map()
  const seen = new Set(), seenRpc = new Set()
  const counts = {matches:0, repeatInserts:0, replays:0, unconfirmed:0,
    controls:{ON:0, OFF:0, Extra:0}}
  let inTurn = false
  for (const {seq, type, data, surfaceOp} of events) {
    const live = seq >= start
    if (type === 'turn/start') inTurn = live
    if (type === 'turn/end') inTurn = false
    if (type === 'agent/inbox/spliced') {
      for (const m of data.inserted) {
        if (!live) {
          if (id(m.id)) seen.add(m.id)
          if (id(m.source?.rpcId)) seenRpc.add(m.source.rpcId)
          continue
        }
        if (data.target !== 'next-turn' && data.target !== 'next-step') continue
        if (!ownerShape(m)) continue
        const prior = messages.get(m.id), rpc = m.source.rpcId
        if (prior && isDeepStrictEqual(prior, m)) counts.repeatInserts++
        // Editing or reusing an ID makes this correlation ambiguous.
        messages.set(m.id, prior === undefined || isDeepStrictEqual(prior,m) ? m : null)
        if (!requests.has(rpc)) requests.set(rpc, m.id)
        else if (requests.get(rpc) !== m.id) requests.set(rpc, null)
      }
    }
    if (type !== 'user/message' || data.source?.kind !== 'user') continue
    const rpc = data.source.rpcId
    const replay = seen.has(data.id) || seenRpc.has(rpc)
    if (id(data.id)) seen.add(data.id)
    if (id(rpc)) seenRpc.add(rpc)
    if (!live) continue
    if (replay) {
      counts.replays++
      continue
    }
    if (!inTurn || surfaceOp !== 'append' || !ownerShape(data) ||
        requests.get(rpc) !== data.id || !isDeepStrictEqual(messages.get(data.id), data)) {
      counts.unconfirmed++
      continue
    }
    counts.matches++
    const parsed = parseCommand(data.content[0].text)
    if (parsed.mode !== null) counts.controls[parsed.extra ? 'Extra' : parsed.mode]++
  }
  return counts
}

export function readSession(file) {
  const text = zstdDecompressSync(readFileSync(file), {maxOutputLength:32 * 1024 * 1024})
  return new TextDecoder('utf-8', {fatal:true}).decode(text).trimEnd().split(/\r?\n/).map(s => JSON.parse(s))
}

if (import.meta.main) {
  try {
    const [file, count] = process.argv.slice(2)
    if (!file || process.argv.length > 4 || (count !== undefined && !/^(0|[1-9][0-9]*)$/.test(count)))
      throw new Error('usage')
    console.log(JSON.stringify(inspectDelivery(readSession(file), count === undefined ? undefined : Number(count))))
  } catch {
    console.error('Expected a complete isolated session.v4.jsonl.zstd and, for forks, the host inheritedEventCount.')
    process.exitCode = 1
  }
}

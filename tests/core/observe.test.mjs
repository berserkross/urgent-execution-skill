import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectDelivery } from '../../native/dsh/observe.mjs'

const user = (id='u', text='/urgent-extra Do Private Work') => ({
  role:'user', id, source:{kind:'user', rpcId:'rpc-private-' + id},
  content:[{type:'text', text}],
})
const enqueue = (m, target='next-turn') => ({
  type:'agent/inbox/spliced', data:{target, start:0, inserted:[m]},
})
const append = m => ({type:'user/message', surfaceOp:'append', data:m})
const start = {type:'turn/start', data:{}}
const stop = {type:'turn/end', data:{}}
const fork = {type:'session/end-seed', data:{inherited:true}}
const restore = {type:'session/end-seed', data:{}}
const log = (...events) => [
  {type:'session', version:4, id:'private-session', isSeeded:events.includes(fork), delegationDepth:0},
  ...events.map((e, seq) => ({seq, time:1000+seq, ...e})),
]
const fresh = m => log(enqueue(m), start, append(m), stop)

test('queue transfer and exact replay count once, without exposing the input or IDs', () => {
  const m = user()
  const result = inspectDelivery(log(enqueue(m), start, enqueue(m, 'next-step'), append(m), append(m), stop))
  assert.deepEqual(result.controls, {ON:0, OFF:0, Extra:1})
  assert.equal(result.matches, 1)
  assert.equal(result.repeatInserts, 1)
  assert.equal(result.replays, 1)
  assert.doesNotMatch(JSON.stringify(result), /private|urgent|rpc|work/i)
})

test('no delivery from queue-only, missing queue, edited input, wrong identity or role', () => {
  const m = user()
  for (const events of [
    [enqueue(m)], [start, append(m)], [enqueue(m), append(m)], [enqueue(m), start, stop, append(m)],
    [enqueue(m), start, {...append(m), surfaceOp:'replace'}],
    [enqueue(m), start, append(user('u','/urgent'))],
    [enqueue(m), enqueue(user('u','/urgent')), start, append(m)],
    [enqueue(m), start, append({...m, id:'different'})],
    [enqueue(m), start, append({...m, source:{kind:'user', rpcId:'wrong'}})],
    [enqueue(m), start, append({...m, role:'assistant'})],
  ]) assert.equal(inspectDelivery(log(...events)).matches, 0)
})

test('ambient sources, attachments and peer inputs never qualify as owner text', () => {
  const m = user()
  for (const variant of [
    {...m, content:[...m.content, {type:'image'}]},
    {...m, source:{...m.source, principal:'peer'}},
    {...m, source:{kind:'user'}}, {...m, source:{kind:'user', rpcId:''}},
    ...['skill','agent-instructions','system','retry','tool','unknown','agent'].map(
      kind => ({...m, source:{...m.source, kind}})),
  ]) assert.equal(inspectDelivery(fresh(variant)).matches, 0)
  assert.equal(inspectDelivery(fresh(user('m','> /urgent'))).controls.ON, 0)
})

test('a nested fork needs the final inherited cut, and copied IDs cannot become new inputs', () => {
  const m = user(), n = user('n','【急急如律令】'), child = user('child','/URGENT-OFF')
  const records = log(enqueue(m),start,append(m),stop,fork,enqueue(n),start,append(n),stop,fork,
    enqueue(n),enqueue(child),start,append(n),append(child),stop)
  for (const count of [undefined,-1,0,4,8,10,99])
    assert.throws(() => inspectDelivery(records, count), /boundary/)
  const result = inspectDelivery(records, 9)
  assert.equal(result.matches, 1)
  assert.deepEqual(result.controls, {ON:0, OFF:1, Extra:0})
  assert.equal(result.replays, 1)
  assert.throws(() => inspectDelivery([{...records[0],isSeeded:false}, ...records.slice(1)]), /boundary/)
})

test('restore skips old history, rejects lost boundaries and never borrows a pending order', () => {
  const m = user()
  const records = log(enqueue(m),start,append(m),stop,restore,enqueue(m),start,append(m),stop)
  assert.equal(inspectDelivery(records).matches, 0)
  assert.throws(() => inspectDelivery([{...records[0], isSeeded:true}, ...records.slice(1)], 4), /boundary/)
  assert.throws(() => inspectDelivery([{...records[0], delegationDepth:1}, ...records.slice(1)]))
  assert.throws(() => inspectDelivery(records.filter((_,i) => i !== 3)), /sequence/)
})

test('one RPC cannot supply two distinct messages, and one message cannot acquire a different RPC', () => {
  const m = user('m','/urgent'), n = user('n','/urgent-off')
  for (const other of [{...n, source:m.source},{...n, id:m.id}]) {
    const records = log(enqueue(m),start,append(m),stop,enqueue(other),start,append(other),stop)
    const result = inspectDelivery(records)
    assert.equal(result.matches, 1)
    assert.equal(result.controls.OFF, 0)
  }
})

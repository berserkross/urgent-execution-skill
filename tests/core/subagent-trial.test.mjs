import test from 'node:test'
import assert from 'node:assert/strict'
import { makeTrialGuard } from '../../benchmarks/2026-12-28/subagents.mjs'

function agent(id, depth = 0) {
  return { id, session: { header: { delegationDepth: depth } } }
}
const lead = agent('lead')
const a = agent('a', 1)
const b = agent('b', 1)
const call = (agent, name, args) => ({ agent, name, arguments: args })
const delegate = call(lead, 'subagent', { description: 'A', prompt: 'Read A' })
const denied = reason => assert.match(reason, /Outside this read-only trial/)

test('one isolated primary can delegate at most twice, including failed attempts', () => {
  const guard = makeTrialGuard()
  const skill = call(lead, 'skill', { name: 'urgent-execution' })
  assert.equal(guard(skill), undefined)
  denied(guard(skill))
  assert.equal(guard(delegate), undefined)
  denied(guard({ ...delegate, agent: agent('second-root') }))
  assert.equal(guard({ ...delegate, arguments: { ...delegate.arguments, name: 'b' } }), undefined)
  denied(guard(delegate))
  denied(guard({ ...delegate, agent: agent('lead') }))
})

test('no fork, recursion, other tools, alternate model, nested or unowned calls', () => {
  const guard = makeTrialGuard()
  for (const name of ['subagent_fork', 'send_message', 'pwsh', 'workflow', 'read']) {
    denied(guard({ ...delegate, name }))
  }
  for (const key of ['agent_preset', 'model', 'provider', 'reasoning_effort']) {
    denied(guard({ ...delegate, arguments: { ...delegate.arguments, [key]: 'other' } }))
  }
  for (const agent of [undefined, {}, a, { ...a, options: { subagentDepth: 0 } },
    { ...lead, options: { subagentDepth: 1 } }]) denied(guard({ ...delegate, agent }))
  denied(guard({ ...delegate, parent: {} }))
  denied(guard(call(a, 'skill', { name: 'urgent-execution' })))
  assert.equal(guard(delegate), undefined)
})

test('three independent samples, one per assigned reader and key', () => {
  const guard = makeTrialGuard()
  const read = (agent, key) => guard(call(agent, 'ue_sample', { key }))
  denied(read(a, 'C'))
  denied(read(lead, 'A'))
  denied(read(agent('grandchild', 2), 'B'))
  assert.equal(read(a, 'A'), undefined)
  denied(read(a, 'B'))
  denied(read(b, 'A'))
  assert.equal(read(b, 'B'), undefined)
  assert.equal(read(lead, 'C'), undefined)
  denied(read(lead, 'C'))
})

test('rc.3 empty route placeholders inherit the default and still consume the two-call budget', () => {
  const guard = makeTrialGuard()
  const empty = { ...delegate.arguments, model: '', provider: '', reasoning_effort: '' }
  for (const [key, value] of [['model', ' '], ['provider', null], ['reasoning_effort', 'high'], ['unknown', '']]) {
    denied(guard({ ...delegate, arguments: { ...empty, [key]: value } }))
  }
  assert.equal(guard({ ...delegate, arguments: empty }), undefined)
  assert.equal(guard(delegate), undefined)
  denied(guard({ ...delegate, arguments: empty }))
})

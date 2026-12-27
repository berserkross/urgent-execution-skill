// Isolated DSH Web rc.3 benchmark only. One process, one primary session.
// This guard can only deny. Normal permission and approval checks still apply.
import { apply as registerSample } from './sample.mjs'
export const name = 'ue-subagent-trial'
export const inject = ['tools']

export function makeTrialGuard() {
  let owner, attempts = 0
  const seen = new Set()
  const readers = new Set()
  return ({ name, agent, arguments: args, parent }) => {
    const deny = 'Outside this read-only trial. Do not retry.'
    if (!agent?.session?.header || parent || !args || typeof args !== 'object') return deny
    const depth = Math.max(agent.session.header.delegationDepth ?? 0, agent.options?.subagentDepth ?? 0)
    if (depth !== 0 && depth !== 1) return deny
    if (depth === 0) {
      owner ??= agent.id
      if (!owner || agent.id !== owner) return deny
      if (name === 'skill' && args.name === 'urgent-execution' && !seen.has('skill')) {
        seen.add('skill')
        return
      }
      // rc.3 delegationModelRequest treats an empty string as omitted.
      if (name === 'subagent' && attempts < 2 &&
          Object.entries(args).every(([key, value]) =>
            ['name', 'description', 'prompt'].includes(key) ||
            (['provider', 'model', 'reasoning_effort'].includes(key) && value === ''))) {
        attempts++  // Reserve synchronously, including calls that later fail.
        return
      }
    }
    if (name === 'ue_sample' && !seen.has(args.key) && agent.id && !readers.has(agent.id) &&
        (depth === 0 ? args.key === 'C' : ['A','B'].includes(args.key))) {
      seen.add(args.key)
      readers.add(agent.id)
      return
    }
    return deny
  }
}

const guard = makeTrialGuard()
export async function apply(ctx) {
  if (process.env.UE_PILOT !== '1' || process.env.UE_SUBAGENTS !== '1') {
    throw new Error('isolated trial only')
  }
  ctx.tools.guard(guard)
  await registerSample(ctx)
  console.log('UE: read-only trial guard installed')
}

import { createHash } from 'node:crypto'
import { parseCommand } from '../core/control.mts'

const ok = text => ({kind:'success', text})
const error = text => ({kind:'error', text})
const commands = new Map([
  ['urgent', 'Enable UE2 in this session'],
  ['urgent-off', 'Disable UE2 without cancelling accepted work'],
  ['urgent-status', 'Show this session’s UE2 state and dispatch holds'],
])

function scope(profile, agent) {
  const {id, header} = agent.session
  if (typeof id !== 'string' || !id || id !== agent.id || header.id !== id)
    throw new Error('unbound session')
  return {host:'dsh-web', profile, generation:header.createdAt,
          session:createHash('sha256').update(id).digest('hex')}
}

// The ledger tracks inbox delivery only. "running" is an unresolved external
// outcome until both the exact splice and a participating flush are observed.
async function deliver(ctx, db, key, agent, intent, makeMessage, signal) {
  const task = db.task(key,intent.id)
  if (!task || task.status !== 'pending') throw new Error('missing task receipt')
  const message = makeMessage({
    content:[{type:'text',text:intent.body}],
    source:{kind:'ue2-command',commandId:intent.id}
  })
  if (!message?.id || message.role !== 'user' || message.source?.kind !== 'ue2-command' ||
      message.source.commandId !== intent.id || message.content?.length !== 1 ||
      message.content?.[0]?.text !== intent.body) throw new Error('invalid message')
  const claimed = db.claim(key,task,'ue2-inbox',true)
  const fence = db.checkpoint(key,claimed,'running','uncertain:'+message.id)
  let spliced = false
  const stop = ctx.on('session/event',(session, event) => {
    if (session === agent.session && event.type === 'agent/inbox/spliced' &&
        event.data.target === 'next-turn' &&
        event.data.inserted.some(m => m.id === message.id && m.source?.kind === 'ue2-command' && m.source.commandId === intent.id))
      spliced = true
  }, {global:true})
  try {
    if (signal.aborted) throw new Error('cancelled')
    agent.followup(message)
    const flushed = await ctx.sessions.flush(agent.session)
    if (!spliced || flushed !== true) throw new Error('missing delivery evidence')
    db.checkpoint(key,fence,'succeeded','flushed:'+message.id)
  } finally {
    stop()
  }
}

// Only the isolated Web launcher can enable this native-command channel. The
// registry itself does not authenticate a person. Never parse model transcripts.
export function register(ctx, db, profile, makeMessage) {
  const receipts = new WeakMap()
  ctx.on('session/event',(session,event) => {
    if (event.type === 'command/run' && commands.has(event.data.name))
      receipts.set(session,event.data)
    if (event.type === 'command/done' &&
        receipts.get(session)?.commandId === event.data.commandId) receipts.delete(session)
  }, {global:true})

  async function execute(name, call) {
    const {agent,commandId,rawInput,attachments,signal} = call
    if (!Array.isArray(attachments) || attachments.length)
      return error('Attachments unsupported. Keep the original draft. No submission.')
    if (!signal || signal.aborted) return error('Cancelled before admission.')
    const receipt = receipts.get(agent?.session)
    if (!receipt || receipt.commandId !== commandId || receipt.name !== name ||
        receipt.args !== rawInput || typeof rawInput !== 'string' ||
        receipt.source?.kind !== 'user' || !/^cmd-[0-9a-f]{8}-[1-9][0-9]*$/.test(commandId) ||
        typeof commandId !== 'string' || ctx.sessions.get(agent.id) !== agent.session)
      return error('Missing or mismatched native command receipt. No submission.')
    const key = scope(profile,agent)
    // rc.2 Web leadingClaim always emits "/name " + args, even for empty args.
    // Preserve every other byte. Match the original receipt before decoding.
    const suffix = rawInput === ' ' ? '' : rawInput
    if (name === 'urgent-status') {
      if (suffix !== '') return error('Status accepts no arguments. Nothing submitted.')
      const state = db.ensure(key)
      const held = db.tasks(key).filter(t => t.status !== 'succeeded').length
      return ok(`UE2 ${state.mode} · revision ${state.revision} · unresolved ${held} · tasks ${makeMessage ? 'enabled' : 'disabled'}`)
    }
    const text = '/'+name+suffix
    const parsed = parseCommand(text)
    if (!parsed.mode || (parsed.body.length && !parsed.body.trim()))
      return error('Invalid command or blank task. No change. Check the original command log.')
    if (parsed.body && (!makeMessage || typeof agent.followup !== 'function' ||
                        typeof ctx.sessions.flush !== 'function'))
      return error('Task delivery disabled or unavailable. No change. Text remains in command/run.')
    db.ensure(key)
    const result = db.receiveNext(key,{
      key,id:commandId,origin:'native_command',accepted:true,text
    },[],'native_command')
    if (result.status !== 'committed') {
      const previous = db.task(key,commandId)
      const outcome = !previous ? 'no task receipt' :
        previous.status === 'succeeded' ? 'previously flushed' : 'unresolved'
      return error(`Duplicate or refused · ${outcome}. No new delivery. Check the log before any action.`)
    }
    const label = `Admitted UE2 ${result.state.mode} · revision ${result.state.revision}`
    if (!result.intent) return ok(label)
    try {
      await deliver(ctx,db,key,agent,result.intent,makeMessage,signal)
      return ok(label+' · inbox flushed. Execution unverified.')
    } catch {
      return error(label+' · dispatch unresolved. Do not resend. Reconcile command/run and inbox.')
    }
  }

  for (const [name,description] of commands) {
    ctx.commands.register({
      name,description,recordInput:true,
      input:{hint:name === 'urgent-status' ? 'No arguments' : '[task]'},
      async handler(call) {
        try { return await execute(name,call) }
        catch { return error('UE2 admission unavailable. Check status and original log. Do not resend.') }
      }
    })
  }
}

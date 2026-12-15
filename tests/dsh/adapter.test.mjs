import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { CoreStore } from '../../native/core/store.mts'
import { register } from '../../native/dsh/adapter.mjs'

function harness(path=':memory:', tasks=true) {
  const db = new CoreStore(path)
  const commands = new Map(), live = new Map(), listeners = new Set()
  const messages = []
  const emit = (s,type,data) => {
    for (const listener of listeners) listener(s,{type,data})
  }
  const ctx = {
    commands:{register(def) { commands.set(def.name,def) }},
    sessions:{get:id=>live.get(id),flush:async()=>true},
    on(name,listener) {
      assert.equal(name,'session/event')
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
  const factory = input => ({...input,role:'user',id:'msg-'+messages.length})
  register(ctx,db,'isolated',tasks ? factory : undefined)
  const agent = (id,createdAt=1) => {
    const session={id,header:{id,createdAt}}
    live.set(id,session)
    return {id,session,followup(message) {
      messages.push(message)
      emit(session,'agent/inbox/spliced',{target:'next-turn',inserted:[message]})
    }}
  }
  const receiver=agent('s')
  let n=0
  const run=async (name,rawInput='',overrides={},source='user') => {
    const call={agent:receiver,commandId:'cmd-abcdef01-'+(++n),signal:new AbortController().signal,
                rawInput,attachments:[],...overrides}
    const {commandId,agent}=call
    if (source) emit(agent.session,'command/run',{commandId,name,args:rawInput,source:{kind:source}})
    const result=await commands.get(name).handler(call)
    emit(agent.session,'command/done',{commandId,kind:result.kind})
    return result
  }
  return {commands,run,db,ctx,receiver,agent,messages,emit,listeners}
}
function fixture(t, tasks=true) {
  const h=harness(':memory:',tasks)
  t.after(()=>h.db.close())
  return h
}

test('Web controls: exact registration, status, toggles and no empty dispatch',async t=>{
  const {commands,run,messages}=fixture(t)
  assert.deepEqual([...commands.keys()],['urgent','urgent-off','urgent-status'])
  for (const def of commands.values()) assert.notEqual(def.input?.attachments,true)
  assert.match((await run('urgent-status')).text,/OFF · revision 0/)
  assert.match((await run('urgent')).text,/ON · revision 1/)
  assert.match((await run('urgent')).text,/ON · revision 1/)
  assert.match((await run('urgent-off')).text,/OFF · revision 2/)
  assert.deepEqual(messages,[])
})

test('default package blocks tasks explicitly including OFF bodies',async t=>{
  const {run,messages}=fixture(t,false)
  assert.match((await run('urgent',' inspect')).text,/disabled/)
  assert.match((await run('urgent-status')).text,/OFF/)
  await run('urgent')
  assert.equal((await run('urgent-off',' submit')).kind,'error')
  assert.match((await run('urgent-status')).text,/ON/)
  assert.equal(messages.length,0)
})

test('no receipt, wrong source, aborted, malformed, stale agent, attachment and status body fail closed',async t=>{
  const {run,messages,agent,receiver,emit}=fixture(t)
  for (const source of [null,'tool','model','scheduled','background','sdk','peer','unknown'])
    assert.equal((await run('urgent',' task',{},source)).kind,'error')
  for (const options of [{attachments:[{type:'file'}]},{signal:AbortSignal.abort()},
                        {commandId:''},{commandId:'bad'},{attachments:null}])
    assert.equal((await run('urgent',' task',options)).kind,'error')
  for (const raw of ['\ttask','  ', '  \ntext', 'x','\n  '])
    assert.equal((await run('urgent',raw)).kind,'error')
  assert.equal((await run('urgent-status',' task')).kind,'error')
  emit(receiver.session,'user/message',{text:'/urgent',source:{kind:'user'}})
  const current=agent('s')
  assert.equal((await run('urgent')).kind,'error')
  assert.match((await run('urgent-status','',{agent:current})).text,/OFF/)
  assert.equal(messages.length,0)
})

test('task text and explicit source, duplicate delivery, next-turn identity',async t=>{
  const {run,messages,listeners}=fixture(t)
  const commandId='cmd-1234abcd-1'
  const body='  check\r\n/urgent-off  '
  const results=await Promise.all([run('urgent',body,{commandId}),run('urgent',body,{commandId})])
  assert.equal(results[0].kind,'success')
  assert.equal(results[1].kind,'error')
  assert.deepEqual(messages[0].content,[{type:'text',text:body.slice(1)}])
  assert.deepEqual(messages[0].source,{kind:'ue2-command',commandId})
  assert.match((await run('urgent-status')).text,/ON.*unresolved 0/)
  await run('urgent-off','\r\ncheck 2')
  assert.equal(messages[1].content[0].text,'check 2')
  assert.equal((await run('urgent',' changed',{commandId})).kind,'error')
  assert.equal(messages.length,2)
  assert.equal(listeners.size,1)
  assert.match((await run('urgent-status')).text,/OFF/)
})

test('restart, generation, fork and same commandId in another session',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ue2-dsh-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=join(dir,'state.sqlite')
  const first=harness(path)
  const id={commandId:'cmd-0011abcd-9'}
  await first.run('urgent',' hello',id)
  first.db.close()
  const second=harness(path)
  try {
    assert.match((await second.run('urgent-status')).text,/ON/)
    const child=second.agent('fork')
    assert.match((await second.run('urgent-status','',{agent:child})).text,/OFF/)
    await second.run('urgent-off')
    assert.equal((await second.run('urgent',' hello',id)).kind,'error')
    assert.equal(second.messages.length,0)
    assert.match((await second.run('urgent-status')).text,/OFF/)
    assert.equal((await second.run('urgent',' hello',{...id,agent:child})).kind,'success')
    assert.equal(second.messages.length,1)
    assert.match((await second.run('urgent-status','',{agent:second.agent('s',2)})).text,/OFF · revision 0/)
  } finally { second.db.close() }
})

test('OFF while flush is pending does not abort, roll back or re-enable',async t=>{
  const {run,ctx,messages}=fixture(t)
  const pending=Promise.withResolvers()
  ctx.sessions.flush=()=>pending.promise
  const result=run('urgent',' in flight')
  assert.equal(messages.length,1)
  await run('urgent-off')
  assert.match((await run('urgent-status')).text,/OFF.*unresolved 1/)
  pending.resolve(true)
  assert.equal((await result).kind,'success')
  assert.match((await run('urgent-status')).text,/OFF.*unresolved 0/)
})

for (const failure of ['missing task','pre-fence','throw after send','missing splice',
                        'wrong splice','flush false','flush throws','final write']) {
  test('failure fence: '+failure,async t=>{
    const {db,ctx,run,receiver,messages,emit}=fixture(t)
    const checkpoint=db.checkpoint.bind(db)
    if (failure==='missing task') db.task=()=>undefined
    if (failure==='pre-fence') db.checkpoint=()=>{throw new Error('disk')}
    if (failure==='throw after send') receiver.followup=m=>{messages.push(m);throw new Error('uncertain')}
    if (failure==='missing splice') receiver.followup=m=>messages.push(m)
    if (failure==='wrong splice') receiver.followup=m=>{
      messages.push(m)
      emit(receiver.session,'agent/inbox/spliced',{target:'next-turn',inserted:[{...m,id:'different'}]})
    }
    if (failure==='flush false') ctx.sessions.flush=async()=>false
    if (failure==='flush throws') ctx.sessions.flush=async()=>{throw new Error('disk')}
    if (failure==='final write') db.checkpoint=(key,task,status,ref)=>{
      if (status==='succeeded') throw new Error('disk')
      return checkpoint(key,task,status,ref)
    }
    const id={commandId:'cmd-123abc00-9'}
    const result=await run('urgent',' body',id)
    assert.equal(result.kind,'error')
    assert.match(result.text,/Do not resend/)
    assert.equal((await run('urgent',' body',id)).kind,'error')
    assert.equal(messages.length,['missing task','pre-fence'].includes(failure)?0:1)
    assert.match((await run('urgent-status')).text,/unresolved 1/)
  })
}

test('store failure denies admission without leaking exceptions',async t=>{
  const {db,run,messages}=fixture(t)
  db.receiveNext=()=>{throw new Error('private mock detail')}
  const result=await run('urgent',' task')
  assert.equal(result.kind,'error')
  assert.doesNotMatch(result.text,/private mock detail/)
  assert.deepEqual(messages,[])
  assert.match((await run('urgent-status')).text,/OFF/)
})

test('unknown external result remains held after a new connection and session resume',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ue2-unknown-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=join(dir,'state.sqlite')
  const first=harness(path)
  const id={commandId:'cmd-0011abcd-17'}
  first.ctx.sessions.flush=async()=>false
  try {
    assert.equal((await first.run('urgent',' example',id)).kind,'error')
    assert.equal(first.messages.length,1)
  } finally { first.db.close() }
  const second=harness(path)
  try {
    assert.match((await second.run('urgent-status')).text,/ON.*unresolved 1/)
    assert.equal((await second.run('urgent',' example',id)).kind,'error')
    assert.equal(second.messages.length,0)
    await second.run('urgent-off')
    assert.match((await second.run('urgent-status')).text,/OFF.*unresolved 1/)
  } finally { second.db.close() }
})

test('rc.2 Web leading claims send one separator even for no arguments',async t=>{
  const {commands,run,messages}=fixture(t,false)
  for (const cmd of commands.values()) assert.ok(cmd.input.hint)
  assert.match((await run('urgent',' ')).text,/ON/)
  assert.match((await run('urgent-status',' ')).text,/ON/)
  assert.equal((await run('urgent-status',' unexpected')).kind,'error')
  assert.match((await run('urgent-off',' ')).text,/OFF/)
  assert.deepEqual(messages,[])
})

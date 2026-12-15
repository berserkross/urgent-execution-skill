import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCommand } from '../../native/core/control.mts'
import { CoreStore } from '../../native/core/store.mts'

export const key = {host:'dsh', profile:'p', session:'s', generation:0}
function event(order:number, text:string, extra={}) {
  return {key, id:'e'+order, order, text, origin:'human_direct', accepted:true, ...extra}
}

test('C01 exact control grammar and lossless body', () => {
  for (const [command, mode] of [['【急急如律令】','ON'],['【return 0】','OFF'],
                                ['/urgent','ON'],['/urgent-off','OFF']]) {
    assert.deepEqual(parseCommand(command), {mode, body:''})
    for (const eol of ['\n','\r','\r\n']) {
      const body = '/urgent-off'+eol+'  next\r\n'
      assert.deepEqual(parseCommand(command+eol+body), {mode, body})
      if (command.startsWith('/')) {
        assert.deepEqual(parseCommand(command+'  go'+eol+body), {mode, body:' go'+eol+body})
      }
    }
  }
})

test('C02 no approximate controls', () => {
  for (const text of ['', '【急急如律令】做事','【return 0】 ', '【急急如律令】\u200b',
    ' /urgent','\n/urgent','\ufeff/urgent','\u200b/urgent','/URGENT','/urgent-x',
    '/urgentoff','/urgent ','/urgent   \nX','/urgent-off \t','/urgent\tX','/urgent\u3000X',
    '> /urgent','"/urgent"','~~~\n/urgent','说明\r/urgent','/urgent-off-x']) {
    assert.deepEqual(parseCommand(text), {mode:null, body:text})
  }
})

test('C03 state revisions, empty controls and attachments', t => {
  const db = new CoreStore(':memory:')
  t.after(()=>db.close())
  assert.equal(db.create(key).mode,'OFF')
  for (const [i, [text, mode, revision, body]] of ([
    ['/urgent','ON',1,null], ['【急急如律令】','ON',1,null],
    ['read','ON',1,'read'], ['/urgent-off now','OFF',2,'now'],
    ['【return 0】','OFF',2,null]
  ] as const).entries()) {
    const result = db.receive(key,event(i,text))
    assert.equal(result.state.mode,mode)
    assert.equal(result.state.revision,revision)
    assert.equal(result.state.lastOrder,i)
    assert.equal(result.intent?.body ?? null,body)
  }
  const r = db.receive(key,event(5,'/urgent',{attachments:['img2','img1']}))
  assert.deepEqual(r.intent, {id:'e5', body:'', attachments:['img2','img1']})
  assert.equal(db.tasks(key).length,3)
})

test('C04 only attested and accepted input can control', t => {
  const db = new CoreStore(':memory:')
  t.after(()=>db.close())
  const initial = db.create(key)
  for (const accepted of [false, null, 'true', 1, undefined]) {
    assert.equal(db.receive(key,event(0,'/urgent go',{accepted})).status,'rejected')
    assert.deepEqual(db.resume(key),initial)
  }
  let i=0
  for (const mode of ['OFF','ON']) {
    if (mode==='ON') db.receive(key,event(i++,'/urgent'))
    for (const origin of ['sdk','peer','scheduled','tool','subagent','unknown','background',
                          'system','user','human_direct ','cross_session','plugin','composer']) {
      const r=db.receive(key,event(i++,mode==='OFF'?'/urgent go':'/urgent-off go',{origin}))
      assert.equal(r.state.mode,mode)
      assert.equal(r.intent,null)
    }
  }
  assert.deepEqual(db.tasks(key),[])
})

test('C05 duplicate IDs survive renumbering, gaps never consume order', t => {
  const db = new CoreStore(':memory:')
  t.after(()=>db.close())
  db.create(key)
  const first = event(0,'/urgent go')
  db.receive(key,first)
  db.receive(key,event(1,'/urgent-off'))
  for (const [e,status] of [[first,'duplicate'],[{...first,order:2},'duplicate'],
      [event(1,'/urgent',{id:'other'}),'stale'],[event(3,'/urgent'),'gap']] as const) {
    const r=db.receive(key,e)
    assert.equal(r.status,status)
    assert.equal(r.state.mode,'OFF')
    assert.equal(r.state.lastOrder,1)
    assert.equal(r.intent,null)
  }
  assert.equal(db.receive(key,event(2,'')).status,'committed')
  assert.equal(db.receive(key,event(3,'/urgent')).state.mode,'ON')
  assert.equal(db.tasks(key).length,1)
})

test('C06 scope, fork and malformed events', t => {
  const db = new CoreStore(':memory:')
  t.after(()=>db.close())
  db.create(key)
  for (const extra of [{order:-1},{order:true},{order:1.5},{order:2**53},{id:''},
                       {text:null},{attachments:['ok',42]},{id:'\0'}]) {
    assert.throws(()=>db.receive(key,event(0,'/urgent',extra)))
  }
  db.receive(key,event(0,'/urgent parent'))
  for (const other of [{...key,host:'cc'},{...key,profile:'q'},{...key,generation:1}]) {
    assert.equal(db.create(other).mode,'OFF')
    assert.throws(()=>db.receive(key,event(1,'/urgent-off',{key:other})))
  }
  const child = db.fork(key,'child')
  assert.equal(db.resume(child).mode,'OFF')
  assert.deepEqual(db.tasks(child),[])
  assert.throws(()=>db.fork(key,'child'))
  assert.throws(()=>db.fork(key,key.session))
  assert.equal(db.resume(key).mode,'ON')
})

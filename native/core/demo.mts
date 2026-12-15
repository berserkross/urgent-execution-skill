import { CoreStore } from './store.mts'
import { parseCommand } from './control.mts'

// Synthetic host only. No prompts, credentials or host configuration are required.
const db = new CoreStore(':memory:')
const key = {host:'mock',profile:'demo',session:'parent',generation:0}
try {
  console.log('new', db.create(key))
  const event = {key, id:'first', order:0, text:'/urgent inspect', origin:'human_direct', accepted:true}
  console.log('preview', parseCommand(event.text))
  console.log('rejected', db.receive(key,{...event,accepted:false}).status)
  console.log('accepted', db.receive(key,event))
  console.log('replay', db.receive(key,event).status)
  const claim = db.claim(key,db.ready(key)[0],'demo-worker',true)
  const child = db.fork(key,'child')
  console.log('fork', db.resume(child).mode, 'parent', db.resume(key).mode)
  db.receive(key,{...event,id:'exit',order:1,text:'/urgent-off'})
  console.log('after OFF', db.resume(key).mode, db.tasks(key)[0].status)
  console.log('checkpoint', db.checkpoint(key,claim,'paused','step-1'))
  const resumed = db.claim(key,db.ready(key)[0],'demo-worker',true)
  console.log('final',db.checkpoint(key,resumed,'succeeded','demo-result'))
} finally {
  db.close()
}

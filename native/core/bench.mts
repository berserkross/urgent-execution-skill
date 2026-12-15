/** Local synthetic operations only. No host, network, or model. */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { hrtime } from 'node:process'
import assert from 'node:assert/strict'
import { parseCommand } from './control.mts'
import { CoreStore } from './store.mts'

const rounds=40
function measure(name:string, batch:number, op:(i:number)=>number) {
  const samples:number[]=[]
  let checks=0
  let index=0
  for (let r=-5; r<rounds; r++) {
    const start=hrtime.bigint()
    for (let j=0; j<batch; j++) checks+=op(index++)
    const us=Number(hrtime.bigint()-start)/1000/batch
    if (r>=0) samples.push(us)
  }
  assert.equal(checks,index)
  samples.sort((a,b)=>a-b)
  const quantile=(p:number)=>samples[Math.ceil(samples.length*p)-1].toFixed(3)
  console.log([name,batch,batch*rounds,quantile(.5),quantile(.95)].join('\t'))
}

const key={host:'mock',profile:'bench',session:'s',generation:0}
function event(i:number,text=i%2?'/urgent-off':'/urgent') {
  return {key,id:'e'+i,order:i,origin:'human_direct',accepted:true,text}
}

console.log('Node',process.version,process.platform,process.arch,'SQLite',process.versions.sqlite)
console.log('5 warm-up + 40 measured batches, microseconds/op, nearest-rank batch means')
console.log('case\tbatch\tmeasured\tp50_us\tp95_us')
const texts=['/urgent hello','【return 0】\r\nread','/urgent-x','plain']
measure('parse',5000,i=>Number((parseCommand(texts[i%4]).mode!==null)===(i%4<2)))
const mem=new CoreStore(':memory:')
try {
  mem.create(key)
  measure('toggle_memory',100,i=>Number(mem.receive(key,event(i)).state.revision===i+1))
  measure('duplicate',100,()=>Number(mem.receive(key,event(0)).status==='duplicate'))
  measure('resume_hot',100,()=>Number(mem.resume(key).mode==='OFF'))
  const ledger=mem.fork(key,'tasks')
  measure('task_cycle',20,i=>{
    mem.receive(ledger,{...event(i,'work'),key:ledger})
    const claim=mem.claim(ledger,mem.ready(ledger)[0],'worker',true)
    return Number(mem.checkpoint(ledger,claim,'succeeded','done').status==='succeeded')
  })
} finally {
  mem.close()
}
const dir=mkdtempSync(join(tmpdir(),'ue2-bench-'))
try {
  const path=join(dir,'bench.sqlite')
  const db=new CoreStore(path)
  try {
    db.create(key)
    measure('toggle_file',5,i=>Number(db.receive(key,event(i)).state.revision===i+1))
  } finally {
    db.close()
  }
  measure('reopen_file',1,()=>{
    const reopened=new CoreStore(path)
    try {
      return Number(reopened.resume(key).revision===225)
    } finally {
      reopened.close()
    }
  })
} finally {
  rmSync(dir,{recursive:true,force:true})
}

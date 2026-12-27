// Optional, local-only rc.3 integration test. Use trusted DSH program files
// and fresh isolated single-input fixtures. No shell, model or profile access.
import { strict as assert } from 'node:assert'
import { realpathSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { inspectDelivery, readSession } from '../../native/dsh/observe.mjs'

async function check(bin, files) {
  const cli = createRequire(realpathSync(bin))
  const web = createRequire(cli.resolve('@deepseek-ai/dsh-web-app'))
  const entry = web.resolve('@deepseek-ai/dsh-session')
  const pkg = JSON.parse(readFileSync(join(dirname(entry),'..','package.json'), 'utf8'))
  assert.equal(pkg.name, '@deepseek-ai/dsh-session')
  assert.equal(pkg.version, '0.3.0-rc.3')
  const {buildForkSeed} = await import(pathToFileURL(entry).href)
  const totals = {sessions:0, plain:0, ON:0, OFF:0, Extra:0, forks:0, nested:0}
  const seen = new Set()
  for (const file of files) {
    const rows = readSession(file)
    const [header,...events] = rows
    assert.equal(header.isSeeded, false)
    assert(!seen.has(header.id))
    seen.add(header.id)
    const counts = inspectDelivery(rows)
    assert.equal(counts.matches,1)
    assert.equal(counts.unconfirmed + counts.replays,0)
    assert.equal(events.filter(e=>e.type==='turn/start').length,1)
    assert.equal(events.filter(e=>e.type==='turn/end').length,1)
    const user = events.find(e=>e.type==='user/message' && e.data.source?.kind==='user')
    const end = events.find(e=>e.type==='turn/end')
    assert.equal(end.data.reason?.kind,'completed')
    assert(user.seq < end.seq)
    totals.sessions++
    if (!Object.values(counts.controls).some(Boolean)) totals.plain++
    for (const key of Object.keys(counts.controls)) totals[key] += counts.controls[key]
    for (const position of [user.seq,end.seq]) {
      const branch = buildForkSeed(events,position)
      const child = {...header,id:'synthetic-child',isSeeded:true}
      assert.equal(inspectDelivery([child,...branch],position+1).matches,0)
      assert.throws(()=>inspectDelivery([child,...branch]),/boundary/)
      totals.forks++
      const nested = buildForkSeed(branch,branch.length-1)
      const grandchild = {...child,id:'synthetic-grandchild'}
      assert.throws(()=>inspectDelivery([grandchild,...nested],position+1),/boundary/)
      assert.equal(inspectDelivery([grandchild,...nested],branch.length).matches,0)
      totals.nested++
    }
  }
  assert(totals.sessions>0)
  return totals
}

try {
  const [bin,...files] = process.argv.slice(2)
  if (!bin || !files.length) throw Error('arguments')
  console.log(JSON.stringify(await check(bin,files)))
} catch {
  console.error('Check failed. Supply a trusted rc.3 CLI bin.js and distinct isolated one-turn v4 Zstandard logs.')
  process.exitCode = 1
}

// Run only in build.py's throwaway directory, against the delivered package.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.cwd()
const require = createRequire(join(root,'entry.cjs'))
const name = '@local/ue2-dsh-s01'
const pkg = require(name+'/package.json')
assert.equal(pkg.name,name)
assert.equal(pkg.engines.dsh,'0.3.0-rc.2')
assert.equal(pkg.private,true)
for (const field of ['scripts','dependencies','optionalDependencies','peerDependencies'])
  assert.equal(pkg[field],undefined)
assert.deepEqual(pkg.dsh,{bundle:{patch:'./cordis.patch.yml'}})
const folder = join(root,'node_modules',name)
assert.equal(readFileSync(join(folder,pkg.dsh.bundle.patch),'utf8'),
  "- insert:\n    - id: ue2-dsh-s01\n      name: '@local/ue2-dsh-s01'\n")
const plugin = await import(pathToFileURL(require.resolve(name)))
assert.deepEqual(plugin.inject,['commands','sessions'])
const {stage,isolated} = await import(pathToFileURL(join(folder,'stage.mjs')))
assert.throws(()=>stage('.'))
const repo=join(root,'example')
mkdirSync(join(repo,'.git'),{recursive:true})
writeFileSync(join(repo,'.git','HEAD'),'ref: refs/heads/mock')
assert.throws(()=>stage(repo),/Git/)
const profile = stage(root)
assert.notEqual(stage(root),profile)
const home = join(root,profile)
const env = {DSH_HOME:home,DSH_AGENTS_HOME:join(home,'agents'),UE2_NATIVE_PROFILE:profile}
const argv = ['--profile',profile,'--no-open']
const dir = join(home,'profiles',profile)
assert.equal(existsSync(dir),false)
assert.throws(()=>isolated(env,argv))
mkdirSync(dir,{recursive:true})
const bundles = ['@deepseek-ai/dsh-base','@deepseek-ai/dsh-web-app',name]
const manifest = extra => writeFileSync(join(dir,'package.json'),
  JSON.stringify({dsh:{profile:{bundles:bundles.concat(extra)}}}))
manifest(['@deepseek-ai/dsh-sdk-app'])
assert.throws(()=>isolated(env,argv))
manifest([])
const patch = join(dir,'cordis.patch.yml')
writeFileSync(patch,'- insert: []')
assert.throws(()=>isolated(env,argv),/patch/)
writeFileSync(patch,'# shipped empty layer\r\n[]\r\n')
for (const patch of [{DSH_PROFILE:'web'},{DSH_PROFILE_DIR:dir},{DSH_HOME:root},
                     {DSH_AGENTS_HOME:root},{UE2_NATIVE_PROFILE:'desktop'}])
  assert.throws(()=>isolated({...env,...patch},argv))
for (const args of [[],['web'],['--profile','web'],[...argv,'--patch','example']])
  assert.throws(()=>isolated(env,args))
const {file} = isolated(env,argv)
renameSync(file,file+'.saved')
assert.throws(()=>isolated(env,argv))
renameSync(file+'.saved',file)

for (const key of ['DSH_PROFILE','DSH_PROFILE_DIR','UE2_TASK_PROFILE']) delete process.env[key]
Object.assign(process.env,env)
process.argv = [...process.argv.slice(0,2),...argv]
const session = {id:'mock',header:{id:'mock',createdAt:123}}
async function mount() {
  const commands = new Map()
  let observe, close
  await plugin.apply({
    commands:{register:cmd=>commands.set(cmd.name,cmd)},
    sessions:{get:()=>session},
    effect(fn){close=fn()},
    on(name,fn){assert.equal(name,'session/event'); observe=fn}
  })
  assert.equal(commands.size,3)
  const run = (name,seq,rawInput='')=>{
    const commandId='cmd-1234abcd-'+seq
    observe(session,{type:'command/run',data:{name,commandId,args:rawInput,source:{kind:'user'}}})
    return commands.get(name).handler({agent:{id:session.id,session},commandId,rawInput,
      signal:AbortSignal.timeout(5000),attachments:[]})
  }
  return {run,close}
}
const first=await mount()
assert.match((await first.run('urgent-status',1)).text,/OFF.*tasks disabled/)
assert.match((await first.run('urgent',2)).text,/ON/)
first.close()
const second=await mount()
assert.match((await second.run('urgent-status',3)).text,/ON/)
assert.equal((await second.run('urgent',2)).kind,'error')
second.close()
console.log('Packed entry, profile guards, mock registration, resume and replay passed')

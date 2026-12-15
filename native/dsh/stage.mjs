// Offline staging only. This helper never runs dsh or creates a profile.
import { randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, realpathSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { CoreStore } from '../core/store.mts'

function outsideGit(dir) {
  for (let p = dir; ; p = dirname(p)) {
    const git = join(p,'.git')
    if (existsSync(git) && (!lstatSync(git).isDirectory() || readdirSync(git).length))
      throw new Error('Git worktree refused')
    if (dirname(p) === p) return
  }
}

export function stage(parent) {
  if (!isAbsolute(parent)) throw new Error('absolute disposable parent required')
  const base = realpathSync(parent)
  outsideGit(base)
  const profile = 'ue2-s01-'+randomUUID().replaceAll('-','').slice(0,16)
  const home = join(base,profile)
  mkdirSync(home,{mode:0o700}) // exclusive, no overwrite or recursive creation
  for (const dir of ['agents','work','state']) mkdirSync(join(home,dir),{mode:0o700})
  const db = new CoreStore(join(home,'state','admission.sqlite'))
  db.close()
  writeFileSync(join(home,'ue2-stage'),profile,{flag:'wx',mode:0o600})
  return profile
}

export function isolated(env, argv) {
  const profile = env.UE2_NATIVE_PROFILE
  if (!/^ue2-s01-[a-f0-9]{16}$/.test(profile) ||
      argv.length !== 3 || argv[0] !== '--profile' || argv[1] !== profile ||
      argv[2] !== '--no-open' ||
      env.DSH_PROFILE || env.DSH_PROFILE_DIR)
    throw new Error('isolated launch required')
  const home = realpathSync(env.DSH_HOME)
  outsideGit(home)
  if (home !== resolve(env.DSH_HOME) || basename(home) !== profile ||
      env.DSH_AGENTS_HOME !== join(home,'agents') ||
      realpathSync(env.DSH_AGENTS_HOME) !== env.DSH_AGENTS_HOME ||
      readFileSync(join(home,'ue2-stage'),'utf8') !== profile)
    throw new Error('invalid stage')
  const profileDir = join(home,'profiles',profile)
  if (realpathSync(profileDir) !== profileDir) throw new Error('profile redirect refused')
  for (const dir of [home,profileDir]) {
    const patch = join(dir,'cordis.patch.yml')
    if (!existsSync(patch)) continue
    if (realpathSync(patch) !== patch ||
        readFileSync(patch,'utf8').replace(/^#.*$/gm,'').trim() !== '[]')
      throw new Error('unexpected user patch')
  }
  const pkg = JSON.parse(readFileSync(join(profileDir,'package.json'),'utf8'))
  const expected = ['@deepseek-ai/dsh-base','@deepseek-ai/dsh-web-app','@local/ue2-dsh-s01']
  if (JSON.stringify(pkg.dsh?.profile?.bundles) !== JSON.stringify(expected))
    throw new Error('expected only Web and UE2')
  const file = join(home,'state','admission.sqlite')
  const stat = lstatSync(file)
  if (realpathSync(file) !== file || !stat.isFile() || stat.size === 0 || stat.nlink !== 1)
    throw new Error('isolated store missing or redirected')
  return {profile,file}
}

if (import.meta.main) console.log(stage(process.argv[2]))

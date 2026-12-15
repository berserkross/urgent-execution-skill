import { CoreStore } from '../core/store.mts'
import { isolated } from './stage.mjs'
import { register } from './adapter.mjs'

export const inject = ['commands','sessions']

export async function apply(ctx) {
  const {profile,file} = isolated(process.env,process.argv.slice(2))
  // The Host's profile resolver supplies the release's own factory. A missing
  // module prevents task mode from mounting. No bundled second copy of DSH.
  let factory
  if (process.env.UE2_TASK_PROFILE === profile) {
    const llm = await import('@deepseek-ai/dsh-llm/message')
    if (typeof llm.createUserMessage !== 'function') throw new Error('missing message factory')
    factory = llm.createUserMessage
  }
  const db = new CoreStore(file)
  ctx.effect(() => {
    return () => db.close()
  }, 'UE2 admission store')
  register(ctx,db,profile,factory)
}

// Standalone test fixture for a DSH Web 0.3.0-rc.3 isolated profile.
// No file, network or subprocess operations in the tool body.
import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
export const name = 'ue-read-sample'
export const inject = ['tools']
export async function apply(ctx) {
  if (process.env.UE_PILOT !== '1') throw new Error('isolated test only')
  const cli = createRequire(realpathSync(process.argv[1]))
  const web = createRequire(cli.resolve('@deepseek-ai/dsh-web-app'))
  const { defineTool } = await import(pathToFileURL(web.resolve('@deepseek-ai/dsh-tools')).href)
  ctx.tools.register(defineTool({
    name: 'ue_sample',
    host: 'independent',
    description: 'Read one independent synthetic value A, B or C. Each takes about ten seconds. No side effects.',
    parameters: { key: { type: 'string', required: true, enum: ['A', 'B', 'C'], description: 'Sample key' } },
    output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: value }] },
    isConcurrencySafe: () => true,
    async execute({ key }, exec) {
      if (!['A','B','C'].includes(key)) throw new Error('invalid key')
      const start = performance.now()
      await delay(10000, null, { signal: exec.signal })
      const end = performance.now()
      return JSON.stringify({key, value: {A:17,B:23,C:31}[key],
        startMs: Math.round(start), endMs: Math.round(end)})
    },
  }))
}

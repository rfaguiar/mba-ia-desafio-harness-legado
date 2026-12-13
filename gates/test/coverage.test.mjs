import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProject } from './project.mjs'

test('verifica o arquivo que está numa pasta chamada node_modules dentro de src/', (t) => {
  const api = 'api/src/services/node_modules/escondido.ts'
  const web = 'web/src/node_modules/interno/escondido.ts'
  const project = createProject({
    'api/vitest.integration.config.mts': 'export default {}\n',
    [api]: "import '../../repositories/x'\nimport 'express'\nexport const a: any = process.env.AI_MODE\nexport const b: number = 'dez'\n",
    [web]: "import '../../../../api/src/main'\nexport const a: any = import.meta.env\n",
  })
  t.after(project.remove)

  const { list } = project.gates('G1', 'G2', 'G5', 'G6', 'G8', 'G10')

  const expected = [
    ...['G1', 'G2', 'G5', 'G6', 'G10'].map((rule) => `${rule} ${api}`),
    ...['G2', 'G5', 'G8', 'G10'].map((rule) => `${rule} ${web}`),
  ]
  for (const line of expected) assert.ok(list.includes(line), `${line}\n${list.join('\n')}`)
})

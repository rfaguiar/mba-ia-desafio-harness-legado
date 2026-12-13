import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { formatList } from '../lib/report.mjs'
import { guard, requireExplained, runTool } from '../lib/tool.mjs'
import { createProject } from './project.mjs'

test('lista uma linha por regra e arquivo, em ordem', () => {
  const list = formatList([
    { rule: 'G10', file: 'api/src/a.ts' },
    { rule: 'G9', file: 'web/src/b.ts' },
    { rule: 'G9', file: 'api/src/b.ts' },
    { rule: 'G9', file: 'web/src/b.ts' },
    { rule: 'G1', file: 'web/src/z.ts' },
  ])
  assert.deepEqual(list, ['G1 web/src/z.ts', 'G9 api/src/b.ts', 'G9 web/src/b.ts', 'G10 api/src/a.ts'])
})

test('cita a dependência sem uso', () => {
  const list = formatList([
    { rule: 'G10', file: 'api/package.json', dependency: 'is-odd' },
    { rule: 'G10', file: 'api/package.json', dependency: 'is-even' },
  ])
  assert.deepEqual(list, ['G10 api/package.json is-even', 'G10 api/package.json is-odd'])
})

const node = (script, options) => runTool(process.execPath, ['-e', script], { cwd: process.cwd(), ...options })

async function brokenBy(script, options) {
  const { violations, details } = await guard(['G2', 'G5'], 'gates/config/x.mjs', async () => {
    requireExplained(await node(script, options), [])
    return { violations: [], details: '' }
  })
  assert.deepEqual(violations, [
    { rule: 'G2', file: 'gates/config/x.mjs' },
    { rule: 'G5', file: 'gates/config/x.mjs' },
  ])
  return details
}

test('conta ferramenta quebrada como falha das regras dela', async () => {
  assert.match(await brokenBy('console.error("estourou"); process.exit(2)'), /estourou/)
  assert.match(await brokenBy('setTimeout(() => {}, 60000)', { timeout: 200 }), /não terminou/)
})

test('não considera quebrada a ferramenta que aponta a violação ao falhar', async () => {
  const result = await node('process.exit(1)')
  assert.doesNotThrow(() => requireExplained(result, [{ rule: 'G1', file: 'a.ts' }]))
})

test('mostra as outras regras quando uma ferramenta quebra', (t) => {
  const project = createProject({ 'api/src/erro.ts': "export const prazo: number = 'dez'\n" })
  t.after(project.remove)
  project.write('gates/config/eslint.config.mjs', 'export default [{{\n')

  const { code, list } = project.gates()

  assert.equal(code, 1)
  const config = 'gates/config/eslint.config.mjs'
  for (const line of ['G1 api/src/erro.ts', `G2 ${config}`, `G5 ${config}`]) assert.ok(list.includes(line), line)
})

test('filtra pelas regras pedidas e recusa regra desconhecida', (t) => {
  const project = createProject({ 'api/src/erro.ts': "export const prazo: number = 'dez'\n" })
  t.after(project.remove)

  const only = project.gates('G1')
  assert.deepEqual(only.list, ['G1 api/src/erro.ts'])
  assert.equal(only.code, 1)

  const unknown = project.gates('G1', 'G99')
  assert.notEqual(unknown.code, 0)
  assert.match(unknown.output, /G99/)
  assert.match(unknown.output, /Regras válidas: G1, G2/)
  assert.deepEqual(unknown.list, [])
})

test('para e manda rodar a subida quando faltam dependências', (t) => {
  const project = createProject()
  t.after(project.remove)
  fs.unlinkSync(path.join(project.root, 'api/node_modules'))

  const { code, output, list } = project.gates()

  assert.notEqual(code, 0)
  assert.match(output, /api\/node_modules/)
  assert.match(output, /npm run up/)
  assert.deepEqual(list, [])
})

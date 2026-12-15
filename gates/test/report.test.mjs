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

// As regras que deixam de ser conferidas com cada arquivo quebrado, inclusive o que mais de uma ferramenta carrega.
const BROKEN_MODULES = {
  'gates/config/dependency-cruiser.cjs': ['G4', 'G6', 'G7', 'G8', 'G9', 'G12', 'G13', 'G14'],
  'gates/lib/literals.mjs': ['G4', 'G6', 'G7', 'G8', 'G9', 'G10', 'G11', 'G12', 'G13', 'G14'],
  'gates/lib/unit-tests.mjs': ['G3'],
}
// O lint também carrega literals.mjs, e a G13 tem uma linha de cada ferramenta: a do lint aponta a configuração dele.
const BROKEN_ALSO = { 'gates/lib/literals.mjs': ['G13 gates/config/eslint.config.mjs'] }
const BROKEN_FORMS = {
  'com erro de sintaxe': 'const = 1\n',
  'que falha ao carregar': "throw new Error('estourou')\n",
}
for (const [file, rules] of Object.entries(BROKEN_MODULES)) {
  for (const [form, code] of Object.entries(BROKEN_FORMS)) {
    test(`aponta o módulo ${form} nas regras dele e roda as outras: ${file}`, (t) => {
      const project = createProject({ 'api/src/erro.ts': "export const prazo: number = 'dez'\n" })
      t.after(project.remove)
      project.write(file, `${fs.readFileSync(path.join(project.root, file), 'utf8')}\n${code}`)

      const { code: exit, list, output } = project.gates('G1', ...rules)

      assert.equal(exit, 1, output)
      const expected = [...rules.map((rule) => `${rule} ${file}`), ...(BROKEN_ALSO[file] ?? [])]
      assert.deepEqual(list, ['G1 api/src/erro.ts', ...formatList(expected.map(toViolation))], output)
    })
  }
}

function toViolation(line) {
  const [rule, file] = line.split(' ')
  return { rule, file }
}

test('conta a ferramenta que falha sem dizer nada', (t) => {
  const project = createProject()
  t.after(project.remove)
  project.write('gates/lib/unit-tests.mjs', 'throw undefined\n')

  const { code, list, output } = project.gates('G1', 'G3')

  assert.equal(code, 1, output)
  assert.deepEqual(list, ['G3 gates/lib/unit-tests.mjs'], output)
})

test('aponta o módulo dos gates que falta, em vez de culpar a instalação', (t) => {
  const project = createProject()
  t.after(project.remove)
  fs.rmSync(path.join(project.root, 'gates/lib/references.mjs'))

  const { code, list, output } = project.gates('G1', 'G4')

  assert.equal(code, 1, output)
  assert.deepEqual(list, ['G4 gates/lib/references.mjs'], output)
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

test('aceita as regras próprias como argumento e recusa o resto', (t) => {
  const project = createProject()
  t.after(project.remove)

  const own = project.gates('G11', 'G12', 'G13', 'G14')
  assert.equal(own.code, 0, own.output)
  assert.match(own.output, /Nenhuma violação nas regras verificadas: G11, G12, G13, G14\.$/m)

  const unknown = project.gates('G14', 'G15')
  assert.notEqual(unknown.code, 0)
  assert.match(unknown.output, /Regra desconhecida: G15\./)
  assert.match(unknown.output, /Regras válidas: G1, .*G10, G11, G12, G13, G14\./)
})

test('junta numa só regra as linhas de duas ferramentas', (t) => {
  const project = createProject({
    'web/src/pages/Rede.tsx': "import axios from 'axios'\nexport const a = () => fetch('/x')\nexport default axios\n",
    'web/src/pages/SoFetch.tsx': "export const a = () => fetch('/x')\n",
    'web/src/pages/SoAxios.tsx': "import type { AxiosInstance } from 'axios'\nexport type A = AxiosInstance\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G13')

  assert.equal(code, 1, output)
  assert.deepEqual(list, ['G13 web/src/pages/Rede.tsx', 'G13 web/src/pages/SoAxios.tsx', 'G13 web/src/pages/SoFetch.tsx'])
  assert.match(output, /web\/src\/pages\/Rede\.tsx:2:\d+ .*\(gates\/no-network-outside-api\)/)
  assert.match(output, /G13 web\/src\/pages\/Rede\.tsx -> axios/)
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

test('conta o arquivo com erro de sintaxe em cada regra que deixa de conferi-lo, mesmo pedida sozinha', (t) => {
  const broken = 'export const = process.env.X\n'
  const project = createProject({
    ...Object.fromEntries(
      [
        ...['api/src/http/rota.ts', 'api/src/services/servico.ts', 'api/src/integrations/ia.ts', 'api/src/config/env.ts'],
        ...['web/src/pages/Tela.tsx', 'web/src/config/env.ts', 'web/src/velho.js'],
      ].map((file) => [file, broken]),
    ),
    'api/prisma/seed.ts': broken,
    'api/vitest.integration.config.mts': 'export default {}\n',
  })
  t.after(project.remove)
  const api = ['http/rota.ts', 'integrations/ia.ts', 'services/servico.ts'].map((file) => `api/src/${file}`)
  const web = ['pages/Tela.tsx', 'velho.js'].map((file) => `web/src/${file}`)
  const config = ['api/src/config/env.ts', 'web/src/config/env.ts']
  const everything = [...api, ...web, ...config, 'api/prisma/seed.ts']
  const expected = {
    G2: everything,
    G4: ['api/src/http/rota.ts'],
    G5: [...api, ...web],
    G6: ['api/src/services/servico.ts'],
    G7: everything.filter((file) => file !== 'api/src/integrations/ia.ts'),
    G8: [...web, 'web/src/config/env.ts'],
    G9: [...api, ...web, ...config],
    G10: everything,
    G11: [...api, ...web],
    G12: [...api, 'api/src/config/env.ts'],
    G13: [...web, 'web/src/config/env.ts'],
  }

  for (const [rule, files] of Object.entries(expected)) {
    const { code, list, output } = project.gates(rule)
    assert.equal(code, 1, `${rule}\n${output}`)
    const missing = files.map((file) => `${rule} ${file}`).filter((line) => !list.includes(line))
    assert.deepEqual(missing, [], output)
    // As outras linhas da G10 são o que só o arquivo quebrado usaria.
    if (rule !== 'G10') assert.equal(list.length, files.length, output)
  }
})

test('conta o arquivo de domain/ com erro de sintaxe na G14', (t) => {
  const project = createProject({ 'api/src/domain/papel.ts': 'export const = 1\n' })
  t.after(project.remove)

  const { code, list, output } = project.gates('G14')

  assert.equal(code, 1, output)
  assert.deepEqual(list, ['G14 api/src/domain/papel.ts'], output)
})

test('não culpa as outras regras por um arquivo com erro de sintaxe que elas não conferem', (t) => {
  const project = createProject({ 'api/src/domain/papel.ts': 'export const = 1\n' })
  t.after(project.remove)

  const { code, output } = project.gates('G4', 'G6', 'G8')

  assert.equal(code, 0, output)
})

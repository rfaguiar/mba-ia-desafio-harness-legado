import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProject } from './project.mjs'

const WRONG = "export const prazo: number = 'dez'\n"

test('acusa erro de tipo em api e em web', (t) => {
  const planted = [
    'api/src/erro.ts',
    'api/src/nova/pasta/erro.mts',
    'api/src/solto.js',
    'api/prisma/apoio.ts',
    'api/apoio.ts',
    'web/src/erro.ts',
    'web/src/components/Selo.tsx',
    'web/src/solto.jsx',
    'web/apoio.ts',
  ]
  const files = Object.fromEntries(planted.map((file) => [file, WRONG]))
  files['api/src/solto.js'] = files['web/src/solto.jsx'] = "/** @type {number} */\nexport const prazo = 'dez'\n"
  const project = createProject(files)
  t.after(project.remove)
  project.write('api/vitest.config.mts', `${WRONG}export default {}\n`)
  project.write('web/vite.config.ts', `${WRONG}export default {}\n`)

  const { code, list } = project.gates('G1')

  assert.equal(code, 1)
  const expected = [...planted, 'api/vitest.config.mts', 'web/vite.config.ts'].map((file) => `G1 ${file}`)
  assert.deepEqual(list, expected.sort())
})

test('aprova um projeto sem erro de tipo, inclusive nos arquivos de configuração', (t) => {
  const project = createProject()
  t.after(project.remove)

  const { code, list, output } = project.gates('G1')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('conta configuração quebrada como falha da G1', (t) => {
  const project = createProject({ 'api/src/erro.ts': WRONG })
  t.after(project.remove)
  project.write('gates/config/tsconfig.web.json', '{ quebrado')

  const { code, list } = project.gates('G1')

  assert.equal(code, 1)
  assert.deepEqual(list, ['G1 api/src/erro.ts', 'G1 gates/config/tsconfig.web.json'])
})

test('não deixa arquivo de declaração do projeto fora da verificação', (t) => {
  const declaration = 'export declare const prazo: TipoInexistente\n'
  const planted = ['api/prisma/tipos.d.ts', 'api/src/tipos.d.ts', 'api/tipos.d.ts', 'web/src/tipos.d.ts', 'web/tipos.d.ts']
  const project = createProject(Object.fromEntries(planted.map((file) => [file, declaration])))
  t.after(project.remove)

  const { list } = project.gates('G1')

  assert.deepEqual(list, planted.map((file) => `G1 ${file}`))
})

test('verifica também o que o include do compilador deixa de fora', (t) => {
  // Arquivo ou pasta com ponto no nome, e JavaScript com o mesmo nome de um TypeScript.
  const planted = ['api/src/.oculto/a.ts', 'api/src/.b.ts', 'api/src/par.js', 'web/src/.c.ts', 'web/.oculto.ts']
  const files = Object.fromEntries(planted.map((file) => [file, WRONG]))
  files['api/src/par.js'] = "/** @type {number} */\nexport const prazo = 'dez'\n"
  const project = createProject({ ...files, 'api/src/par.ts': 'export {}\n' })
  t.after(project.remove)

  const { list } = project.gates('G1')

  assert.deepEqual(list, planted.map((file) => `G1 ${file}`).sort())
})

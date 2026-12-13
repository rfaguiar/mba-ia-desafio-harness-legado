import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { createProject } from './project.mjs'

const source = (body) => `import { beforeAll, describe, expect, it } from 'vitest'\n${body}\n`
const PASSING = source("it('passa', () => expect(1).toBe(1))")

test('acusa teste que falha, não carrega, é pulado ou não roda', (t) => {
  const planted = {
    'api/src/falha.test.ts': source("it('falha', () => expect(1).toBe(2))"),
    'api/src/nao-carrega.test.ts': "import './nao-existe'\n",
    'api/src/pulado.test.ts': source("it('passa', () => {})\nit.skip('pulado', () => {})"),
    'api/src/grupo-pulado.test.ts': source("describe.skip('grupo', () => { it('pulado', () => {}) })"),
    'api/src/so-um.test.ts': source("it.only('só este', () => {})\nit('outro', () => {})"),
    'api/src/a-fazer.test.ts': source("it.todo('depois')"),
    'api/src/vazio.test.ts': 'export {}\n',
    'api/src/preparo.test.ts': source("beforeAll(() => { throw new Error('preparo') })\nit('passa', () => {})"),
    'api/src/fora/excluido.test.ts': PASSING,
  }
  const project = createProject(planted)
  t.after(project.remove)
  project.write(
    'api/vitest.config.mts',
    "export default { test: { include: ['src/**/*.test.ts'], exclude: ['src/fora/**'] } }\n",
  )

  const { code, list, output } = project.gates('G3')

  assert.equal(code, 1, output)
  assert.deepEqual(list, Object.keys(planted).map((file) => `G3 ${file}`).sort())
})

test('acusa o erro fora dos testes no arquivo que o causou', (t) => {
  const planted = {
    'api/src/solta.test.ts': source("it('passa', () => { void Promise.reject(new Error('rejeição solta')); expect(1).toBe(1) })"),
    'api/src/depois.test.ts': source("it('passa', async () => { setTimeout(() => { throw new Error('estouro tardio') }); await new Promise((r) => setTimeout(r, 20)) })"),
  }
  const project = createProject({ ...planted, 'api/src/falha.test.ts': source("it('falha', () => expect(1).toBe(2))") })
  t.after(project.remove)

  const { code, list, output } = project.gates('G3')

  assert.equal(code, 1, output)
  assert.deepEqual(list, ['G3 api/src/depois.test.ts', 'G3 api/src/falha.test.ts', 'G3 api/src/solta.test.ts'])
  assert.match(output, /rejeição solta/)
  assert.match(output, /estouro tardio/)
})

test('acusa o erro fora dos testes que a configuração manda ignorar', (t) => {
  const project = createProject({
    'api/src/solta.test.ts': source("it('passa', () => { void Promise.reject(new Error('rejeição solta')) })"),
  })
  t.after(project.remove)
  project.write('api/vitest.config.mts', 'export default { test: { dangerouslyIgnoreUnhandledErrors: true } }\n')

  const { list } = project.gates('G3')

  assert.deepEqual(list, ['G3 api/src/solta.test.ts'])
})

test('não deixa arquivo no repositório', (t) => {
  const project = createProject()
  t.after(project.remove)
  const files = () =>
    fs
      .readdirSync(project.root, { recursive: true })
      .filter((file) => !file.split(path.sep).includes('node_modules'))
      .sort()
  const before = files()

  const { code, list, output } = project.gates('G3')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
  assert.deepEqual(files(), before)
})

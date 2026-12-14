import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { check } from '../lib/unit-tests.mjs'
import { createProject } from './project.mjs'

const source = (body) => `import { beforeAll, beforeEach, it } from 'vitest'\n${body}\n`
const PASSING = source("it('passa', () => {})")
const LOOP = 'for (;;) {}'
const SILENCE = 4000

/** Os tempos curtos do Vitest mantêm a espera dos gates no mínimo, que aqui é `SILENCE`. */
function configured(t, files, options = '') {
  const project = createProject(files)
  t.after(project.remove)
  project.write(
    'api/vitest.config.mts',
    `export default { test: { include: ['src/**/*.test.ts'], testTimeout: 1000, hookTimeout: 1000, ${options} } }\n`,
  )
  return project
}

async function listed(project, options) {
  const { violations, details } = await check({ root: project.root, silence: SILENCE, ...options })
  return { list: violations.map(({ file }) => file).sort(), details }
}

test('acusa cada arquivo que não termina, mesmo com mais deles do que processos, e não perde o que os outros têm', async (t) => {
  const stuck = {
    'api/src/a-teste.test.ts': source(`it('antes', () => {})\nit('prende', () => { ${LOOP} })`),
    'api/src/b-preparo.test.ts': source(`beforeAll(() => { ${LOOP} })\nit('a', () => {})`),
    'api/src/c-cada.test.ts': source(`beforeEach(() => { ${LOOP} })\nit('a', () => {})`),
    'api/src/d-topo.test.ts': source("await new Promise(() => {})\nit('a', () => {})"),
    'api/src/e-producao.test.ts': source("import { conta } from './conta'\nit('a', () => { conta() })"),
  }
  const failing = {
    'api/src/f-falha.test.ts': source("it('falha', () => { throw new Error('valor errado') })"),
    'api/src/g-solta.test.ts': source("it('passa', () => { void Promise.reject(new Error('rejeição solta')) })"),
  }
  const project = configured(
    t,
    { ...stuck, ...failing, 'api/src/conta.ts': `${LOOP}\nexport const conta = () => 1\n`, 'api/src/h-passa.test.ts': PASSING },
    'maxWorkers: 2',
  )

  const { list, details } = await listed(project)

  assert.deepEqual(list, [...Object.keys(stuck), ...Object.keys(failing)], details)
  assert.match(details, /a-teste\.test\.ts: não terminou/)
  assert.match(details, /valor errado/)
  assert.match(details, /rejeição solta/)
})

test('não perde a falha nem o erro solto de quem terminou antes do travamento', async (t) => {
  const project = configured(t, {
    'api/src/falha.test.ts': source("it('falha', () => { throw new Error('valor errado') })"),
    'api/src/prende.test.ts': source(`await new Promise((done) => setTimeout(done, 1500))\nit('prende', () => { ${LOOP} })`),
    'api/src/solta.test.ts': source("it('passa', () => { void Promise.reject(new Error('rejeição solta')) })"),
  })

  const { list, details } = await listed(project)

  assert.deepEqual(list, ['api/src/falha.test.ts', 'api/src/prende.test.ts', 'api/src/solta.test.ts'], details)
})

test('acusa o teste preso também quando os testes rodam em threads sem isolamento', async (t) => {
  const project = configured(
    t,
    { 'api/src/prende.test.ts': source(`it('prende', () => { ${LOOP} })`), 'api/src/vizinho.test.ts': PASSING },
    "pool: 'threads', isolate: false, maxWorkers: 1",
  )

  const { list, details } = await listed(project)

  assert.deepEqual(list, ['api/src/prende.test.ts'], details)
})

test('para de tentar no tempo total, e diz quais arquivos só esperavam na fila', async (t) => {
  const project = configured(
    t,
    { 'api/src/base.test.ts': source(LOOP), 'api/src/espera.test.ts': source(LOOP), 'api/src/outro.test.ts': source(LOOP) },
    'maxWorkers: 1',
  )

  const { list, details } = await listed(project, { total: 1 })

  assert.deepEqual(list, ['api/src/base.test.ts', 'api/src/espera.test.ts', 'api/src/outro.test.ts'], details)
  assert.equal(details.match(/: não terminou: /g).length, 1, details)
  assert.equal(details.match(/: não rodou: esperava na fila/g).length, 2, details)
})

test('aponta a configuração quando o que trava está fora dos testes', async (t) => {
  for (const setup of [`export default () => { ${LOOP} }`, 'export default () => new Promise(() => setInterval(() => {}, 1000))']) {
    const project = configured(t, { 'api/preparo.ts': `${setup}\n` }, "globalSetup: './preparo.ts'")

    const { list, details } = await listed(project)

    assert.deepEqual(list, ['api/vitest.config.mts'], details)
    assert.match(details, /fora dos testes/)
  }
})

test('espera o teste lento que avisa quanto tempo precisa e a suíte que avança', async (t) => {
  const slow = (wait, limit) => source(`it('demora', async () => { await new Promise((done) => setTimeout(done, ${wait})) }, ${limit})`)
  const project = configured(
    t,
    {
      'api/src/a-avisa.test.ts': slow(5500, 8000),
      'api/src/b-sem-limite.test.ts': slow(5500, 0),
      'api/src/c-passo.test.ts': source("for (let i = 0; i < 4; i++) it(`passo ${i}`, () => new Promise((done) => setTimeout(done, 900)))"),
      'api/src/d-passo.test.ts': source("for (let i = 0; i < 4; i++) it(`passo ${i}`, () => new Promise((done) => setTimeout(done, 900)))"),
    },
    'maxWorkers: 1',
  )

  const { list, details } = await listed(project, { silence: 3000 })

  assert.deepEqual(list, [], details)
})

test('a ferramenta usa uma pasta temporária que some com a dos gates', async (t) => {
  const project = configured(t, {
    'temporaria/.manter': '',
    'api/src/prende.test.ts': source(
      "import fs from 'node:fs'\nimport os from 'node:os'\nimport path from 'node:path'\n" +
        `it('prende', () => { fs.writeFileSync(path.join(os.tmpdir(), 'sobra'), process.env.TMPDIR ?? ''); ${LOOP} })`,
    ),
    'api/src/grava.test.ts': source(
      "import fs from 'node:fs'\nimport os from 'node:os'\nimport path from 'node:path'\n" +
        "it('grava', () => { fs.writeFileSync(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'teste-')), 'a'), '') })",
    ),
  })
  const before = process.env.TMPDIR
  process.env.TMPDIR = path.join(project.root, 'temporaria')
  t.after(() => (before === undefined ? delete process.env.TMPDIR : (process.env.TMPDIR = before)))

  const { list, details } = await listed(project)

  assert.deepEqual(list, ['api/src/prende.test.ts'], details)
  assert.deepEqual(fs.readdirSync(process.env.TMPDIR), ['.manter'])
})

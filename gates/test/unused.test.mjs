import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProject } from './project.mjs'

const json = (value) => `${JSON.stringify(value)}\n`

function packages({ api = {}, web = {} } = {}) {
  return {
    'api/package.json': json({
      name: 'api',
      private: true,
      scripts: { test: 'vitest run', 'test:integration': 'vitest run --config vitest.integration.config.mts' },
      dependencies: api.dependencies,
      devDependencies: { vitest: '*', ...api.devDependencies },
    }),
    'web/package.json': json({
      name: 'web',
      private: true,
      type: 'module',
      scripts: { dev: 'vite' },
      dependencies: web.dependencies,
      devDependencies: { vite: '*', '@vitejs/plugin-react': '*', ...web.devDependencies },
    }),
    'web/index.html': '<script type="module" src="/src/main.tsx"></script>\n',
  }
}

/** Importa o arquivo por um teste, para só o export que sobra ser acusado. */
function withTest(name, source) {
  return {
    [`api/src/${name}.ts`]: `export const usado = 1\n${source}\n`,
    [`api/src/${name}.test.ts`]: `import { it } from 'vitest'\nimport { usado } from './${name}'\nit('usa', () => usado)\n`,
  }
}

function listOf(t, files) {
  const project = createProject({ ...packages(), ...files })
  t.after(project.remove)
  return project.gates('G10')
}

test('aprova um projeto sem código nem dependência sem uso', (t) => {
  const { code, list, output } = listOf(t, {
    ...withTest('dominio', ''),
    'web/src/main.tsx': "import './estilo.css'\n",
    'web/src/estilo.css': "@import './base.css';\n@import url(tema.css);\n",
    'web/src/base.css': '.a {}\n',
    'web/src/tema.css': '.b {}\n',
  })

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('acusa arquivo, export e dependência sem uso', (t) => {
  const exports = {
    valor: 'export const sobra = 2',
    funcao: 'export function sobra() {}',
    padrao: 'export default 2',
    tipo: 'export type Sobra = string',
    interface: 'export interface Sobra { a: number }',
    enum: 'export enum Sobra { A }',
    'so-interno': 'export const sobra = 2\nconsole.log(sobra)',
  }
  const orphans = [
    'api/src/antigo.ts',
    'api/src/index.ts',
    'api/src/.oculto/antigo.ts',
    'api/src/dist/antigo.ts',
    'web/src/Antigo.tsx',
    'web/src/index.ts',
    'web/src/antigo.js',
    'web/src/antigo.css',
    'web/src/antigo.scss',
  ]
  const dependencies = {
    api: { dependencies: { 'is-odd': '1' }, devDependencies: { 'is-number': '1' } },
    web: { dependencies: { 'is-string': '1' }, devDependencies: { 'is-even': '1' } },
  }
  const { code, list, output } = listOf(t, {
    ...packages(dependencies),
    '.gitignore': 'node_modules\ndist\n',
    ...Object.assign({}, ...Object.entries(exports).map(([name, source]) => withTest(name, source))),
    ...Object.fromEntries(orphans.map((file) => [file, file.includes('.ts') || file.endsWith('.js') ? 'export {}\n' : '.a {}\n'])),
    'api/src/main.ts': 'export const naEntrada = 1\n',
    'api/src/sem-declaracao.test.ts': "import { it } from 'vitest'\nimport 'nao-declarado'\nit('usa', () => {})\n",
  })

  assert.equal(code, 1, output)
  assert.match(output, /api\/src\/tipo\.ts:2 sem uso: Sobra/)
  const files = [...orphans, ...Object.keys(exports).map((name) => `api/src/${name}.ts`), 'api/src/main.ts']
  const expected = [
    ...files.map((file) => `G10 ${file}`),
    'G10 api/package.json is-number',
    'G10 api/package.json is-odd',
    'G10 web/package.json is-even',
    'G10 web/package.json is-string',
  ]
  assert.deepEqual(list, expected.sort())
})

test('não deixa marcação nem arquivo de supressões esconder export', (t) => {
  const planted = {
    ...withTest('publico', '/** @public */\nexport const sobra = 2'),
    ...withTest('beta', '/**\n * Ainda em teste.\n * @beta\n */\nexport const sobra = 2'),
    ...withTest('apelido', '/** @alias outro */\nexport const sobra = 2'),
  }
  const suppressed = {
    version: 1,
    suppressions: { 'src/suprimido.ts': { exports: { sobra: {} } } },
  }
  const { code, list, output } = listOf(t, {
    ...planted,
    ...withTest('suprimido', 'export const sobra = 2'),
    'api/knip-suppressions.json': json(suppressed),
    'web/src/main.tsx': '/** @public */\nexport {}\n',
  })

  assert.equal(code, 1, output)
  assert.deepEqual(list, ['apelido', 'beta', 'publico', 'suprimido'].map((n) => `G10 api/src/${n}.ts`).concat('G10 web/src/main.tsx'))
})

test('acusa a marcação em qualquer forma de comentário e em qualquer arquivo da parte', (t) => {
  const marked = {
    'linha-public': '// @public\nexport const sobra = 2',
    'linha-beta': '// @beta\nexport type Sobra = string',
    'bloco-public': '/* @public */\nexport const sobra = 2',
    'bloco-alias': '/*\n  @alias\n*/\nexport const sobra = 2',
    'no-meio': '/* interno, @beta por enquanto */\nexport const sobra = 2',
    especificador: 'const sobra = 2\nexport { /* @public */ sobra }',
  }
  const outside = {
    'api/prisma/apoio.ts': '// @public\nexport {}\n',
    'web/apoio.js': '/* @beta */\nexport {}\n',
    'web/src/Tela.tsx': 'export const Tela = () => <div>{/* @public */}</div>\n',
  }
  const { code, list, output } = listOf(t, {
    ...Object.assign({}, ...Object.entries(marked).map(([name, source]) => withTest(name, source))),
    ...withTest('parecido', "// @publico, @betamax e @aliases não são marcações\nexport const nota = '// @public'"),
    'api/src/parecido.test.ts': "import { it } from 'vitest'\nimport { nota, usado } from './parecido'\nit('usa', () => [usado, nota])\n",
    ...outside,
    'web/src/main.tsx': "export { Tela } from './Tela'\n",
  })

  assert.equal(code, 1, output)
  const inTools = list.filter((line) => !line.includes('apoio') && !line.includes('main.tsx'))
  const expected = Object.keys(marked).map((name) => `G10 api/src/${name}.ts`).concat('G10 web/src/Tela.tsx')
  assert.deepEqual(inTools, expected.sort())
  for (const file of ['api/prisma/apoio.ts', 'web/apoio.js']) assert.match(output, new RegExp(`${file}: marcação`))
})

test('acusa o namespace reexportado sem uso e aceita o usado', (t) => {
  const source = (body) => ({ ...withTest('alvo', body), 'api/src/fonte.ts': 'export const f = 1\n' })
  const forms = {
    'export * as': "export * as tudo from './fonte'",
    'export type * as': "export type * as tudo from './fonte'",
    'export import =': "export import tudo = require('./fonte')",
  }
  const usesSource = { 'api/src/fonte.test.ts': "import { it } from 'vitest'\nimport { f } from './fonte'\nit('usa', () => f)\n" }
  for (const [form, body] of Object.entries(forms)) {
    const { list } = listOf(t, { ...source(body), ...usesSource })
    assert.deepEqual(list, ['G10 api/src/alvo.ts'], form)
  }

  const { code, list, output } = listOf(t, {
    ...source("export * as tudo from './fonte'"),
    'api/src/alvo.test.ts': "import { it } from 'vitest'\nimport { tudo, usado } from './alvo'\nit('usa', () => [usado, tudo.f])\n",
  })
  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('acusa a configuração da ferramenta escondida no package.json', (t) => {
  const { 'api/package.json': manifest } = packages()
  const hidden = { ...JSON.parse(manifest), knip: { ignore: ['src/**'] } }
  const { list } = listOf(t, { 'api/package.json': json(hidden), 'api/src/antigo.ts': 'export {}\n' })

  assert.ok(list.includes('G10 api/package.json'), list.join('\n'))
})

test('acusa dependência sem uso em qualquer seção do package.json', (t) => {
  const sections = (prefix) => ({
    optionalDependencies: { [`${prefix}-opcional`]: '1', 'usado-opcional': '1' },
    peerDependencies: { [`${prefix}-par`]: '1', [`${prefix}-par-opcional`]: '1', 'usado-par': '1' },
    peerDependenciesMeta: { [`${prefix}-par-opcional`]: { optional: true } },
    devDependencies: { knip: '1', '@types/jest': '1' },
  })
  const files = packages()
  for (const part of ['api', 'web']) {
    const file = `${part}/package.json`
    const manifest = JSON.parse(files[file])
    const added = sections(part)
    files[file] = json({ ...manifest, ...added, devDependencies: { ...manifest.devDependencies, ...added.devDependencies } })
  }
  const uses = "import 'usado-opcional'\nimport 'usado-par'\n"
  const { code, list, output } = listOf(t, {
    ...files,
    'api/src/main.ts': uses,
    'web/src/main.tsx': uses,
  })

  assert.equal(code, 1, output)
  const names = (part) => ['@types/jest', 'knip', `${part}-opcional`, `${part}-par`, `${part}-par-opcional`]
  const expected = ['api', 'web'].flatMap((part) => names(part).map((name) => `G10 ${part}/package.json ${name}`))
  assert.deepEqual(list, expected.sort())
})

test('acusa arquivo sem uso que não é código nem folha de estilo', (t) => {
  const orphans = ['api/src/utils/tabela.json', 'web/src/utils/dados.json', 'web/src/logo.svg', 'web/src/leia.txt']
  const used = {
    'api/src/dados/importado.json': '{}\n',
    'api/src/dados/lido.txt': 'x\n',
    'web/src/icones/um.svg': '<svg/>\n',
    'web/src/por-url.svg': '<svg/>\n',
    'web/src/no-css.svg': '<svg/>\n',
    'web/src/no-html.svg': '<svg/>\n',
  }
  const { code, list, output } = listOf(t, {
    ...Object.fromEntries(orphans.map((file) => [file, '{}\n'])),
    ...used,
    'api/src/main.ts': [
      "import dados from './dados/importado.json'",
      "import path from 'node:path'",
      "console.log(dados, path.join(__dirname, 'dados', 'lido.txt'))",
      '',
    ].join('\n'),
    'web/index.html': '<link rel="icon" href="/src/no-html.svg">\n<script type="module" src="/src/main.tsx"></script>\n',
    'web/src/main.tsx': [
      "import './estilo.css'",
      "console.log(new URL('./por-url.svg', import.meta.url), import.meta.glob('./icones/*.svg'))",
      '',
    ].join('\n'),
    'web/src/estilo.css': '.a { background: url(no-css.svg); }\n',
  })

  assert.equal(code, 1, output)
  assert.deepEqual(list, orphans.map((file) => `G10 ${file}`).sort())
})

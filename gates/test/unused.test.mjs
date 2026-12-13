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

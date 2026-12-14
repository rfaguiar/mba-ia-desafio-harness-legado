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
  })

  assert.equal(code, 1, output)
  assert.deepEqual(list, ['apelido', 'beta', 'publico', 'suprimido'].map((n) => `G10 api/src/${n}.ts`))
})

test('não deixa a marcação esconder export em qualquer forma de comentário', (t) => {
  const marked = {
    'linha-public': '// @public\nexport const sobra = 2',
    'linha-beta': '// @beta\nexport type Sobra = string',
    'bloco-public': '/* @public */\nexport const sobra = 2',
    'bloco-alias': '/*\n  @alias\n*/\nexport const sobra = 2',
    'no-meio': '/* interno, @beta por enquanto */\nexport const sobra = 2',
    especificador: 'const sobra = 2\nexport { /* @public */ sobra }',
  }
  const { code, list, output } = listOf(t, {
    ...Object.assign({}, ...Object.entries(marked).map(([name, source]) => withTest(name, source))),
    ...withTest('parecido', "// @publico, @betamax e @aliases não são marcações\nexport const nota = '// @public'"),
    'api/src/parecido.test.ts': "import { it } from 'vitest'\nimport { nota, usado } from './parecido'\nit('usa', () => [usado, nota])\n",
    'api/src/apoio.d.ts': '/** @public */\nexport type Sobra = string\n',
  })

  assert.equal(code, 1, output)
  const expected = [...Object.keys(marked), 'apoio.d'].map((name) => `G10 api/src/${name}.ts`)
  assert.deepEqual(list, expected.sort())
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
  const orphans = ['api/src/utils/tabela.json', 'web/src/icones/excluido.svg', 'web/src/utils/dados.json', 'web/src/logo.svg', 'web/src/leia.txt']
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
      "console.log(new URL('./por-url.svg', import.meta.url), import.meta.glob(['./icones/*.svg', '!./icones/excluido.svg']))",
      '',
    ].join('\n'),
    'web/src/estilo.css': '.a { background: url(no-css.svg); }\n',
  })

  assert.equal(code, 1, output)
  assert.deepEqual(list, orphans.map((file) => `G10 ${file}`).sort())
})

test('não acusa como sem uso o que só é citado por apelido ou por composes', (t) => {
  const used = {
    'web/src/por-paths.ts': 'export const a = 1\n',
    'web/src/por-regex.ts': 'export const b = 1\n',
    'web/src/por-barra.ts': 'export const c = 1\n',
    'web/src/telas/uma.ts': 'export default 1\n',
    'web/src/estilos/tema.css': '.a {}\n',
    'web/src/estilos/base.module.css': '.base {}\n',
    'web/src/estilos/dados.json': '{}\n',
    'web/src/estilos/logo.svg': '<svg/>\n',
  }
  const { code, list, output } = listOf(t, {
    ...used,
    'web/tsconfig.json': json({ compilerOptions: { baseUrl: '.', paths: { '~/*': ['src/*'] } } }),
    'web/vite.config.ts': [
      "import react from '@vitejs/plugin-react'",
      "import { fileURLToPath } from 'node:url'",
      "const estilos = fileURLToPath(new URL('./src/estilos', import.meta.url))",
      'export default { plugins: [react()], resolve: { alias: [',
      "  { find: /^re:(.*)$/, replacement: '/src/$1' },",
      "  { find: '@e', replacement: estilos },",
      "  { find: 'raiz', replacement: '/src' },",
      '] } }',
      '',
    ].join('\n'),
    'web/src/main.tsx': [
      "import { a } from '~/por-paths'",
      "import { b } from 're:por-regex'",
      "import { c } from 'raiz/por-barra'",
      "import './app.module.css'",
      "import dados from '@e/dados.json'",
      "console.log(a, b, c, dados, new URL('@e/logo.svg', import.meta.url), import.meta.glob('raiz/telas/*.ts'))",
      '',
    ].join('\n'),
    'web/src/app.module.css': "@import '@e/tema.css';\n.a { composes: base from './estilos/base.module.css'; }\n",
  })

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('aceita o arquivo e o export que o apelido só alcança no servidor ou no build, e acusa o resto', (t) => {
  const { list, output } = listOf(t, {
    'web/vite.config.ts':
      "import react from '@vitejs/plugin-react'\nexport default ({ command }) => ({ plugins: [react()], resolve: { alias: { '@b': new URL(command === 'serve' ? './src/b-dev.ts' : './src/b-prod.ts', import.meta.url).pathname } } })\n",
    'web/src/main.tsx': "import { b } from '@b'\nimport { c } from './barril'\nconsole.log(b, c)\n",
    'web/src/barril.ts': "export * from '@b'\nexport const c = 1\n",
    'web/src/b-dev.ts': 'export const b = 1\n',
    'web/src/b-prod.ts': 'export const b = 2\nexport const sobra = 3\n',
    'web/src/b-outro.ts': 'export const b = 4\n',
  })

  assert.deepEqual(list, ['G10 web/src/b-outro.ts', 'G10 web/src/b-prod.ts', 'G10 web/src/barril.ts'], output)
  assert.match(output, /b-prod\.ts:2 sem uso: sobra/)
  assert.doesNotMatch(output, /b-prod\.ts sem uso/)
})

test('conta o uso do pacote a que o Vite leva, mesmo com o tsconfig levando a um arquivo', (t) => {
  const { list, output } = listOf(t, {
    'web/package.json': json({ name: 'web', private: true, type: 'module', dependencies: { openai: '*', multer: '*' }, devDependencies: { vite: '*', '@vitejs/plugin-react': '*' } }),
    'web/tsconfig.json': json({ compilerOptions: { paths: { '#ia': ['./src/falsa.ts'] } } }),
    'web/vite.config.ts':
      "import react from '@vitejs/plugin-react'\nexport default ({ command }) => ({ plugins: [react()], resolve: { alias: { '#ia': command === 'build' ? 'openai' : new URL('./src/falsa.ts', import.meta.url).pathname } } })\n",
    'web/src/main.tsx': "import Cliente from '#ia'\nnew Cliente()\n",
    'web/src/falsa.ts': 'export default class {}\n',
  })

  assert.deepEqual(list, ['G10 web/package.json multer'], output)
})

test('segue a folha de estilo em cada forma de carregar outra, com parcial, extensão omitida e índice de pasta', (t) => {
  const used = [
    'com-extensao.scss', '_parcial.scss', '_com-extensao-parcial.scss', 'pasta/_index.scss', 'indice/index.scss', 'base/_cores.scss',
    '_repassado.scss', '_lista-1.scss', '_lista-2.scss', '_carregada.scss', '_por-apelido.scss', '_indentada.sass', '_solta-1.sass', '_solta-2.sass',
    'less-sem-extensao.less', 'less-opcao.less', 'puro.css', '_na-raiz.scss',
  ]
  const orphans = ['_orfa.scss', '_com.scss', 'sass/_math.scss', '_tela.scss', '_mostra.scss']
  const { list, output } = listOf(t, {
    ...packages({ web: { devDependencies: { 'sass-tema': '*' } } }),
    'web/tsconfig.json': json({ compilerOptions: { baseUrl: '.', paths: { '~/*': ['src/*'] } } }),
    ...Object.fromEntries([...used, ...orphans].map((file) => [`web/src/${file}`, '\n'])),
    'web/src/main.tsx': "import './a.scss'\nimport './b.sass'\nimport './c.less'\n",
    'web/src/a.scss': [
      "@use 'sass:math';",
      "@use './com-extensao.scss';",
      "@use 'parcial' as p with ($nome: 'com', $b: 1);",
      "@use 'com-extensao-parcial.scss' as *;",
      "@use 'pasta';",
      "@use './indice';",
      '@use "base/cores";',
      "@use '~/por-apelido';",
      "@use 'sass-tema/tema';",
      "@use '/src/na-raiz';",
      "@forward 'repassado' show mostra, $tela;",
      "@import 'lista-1', 'lista-2';",
      "@import 'puro.css' screen, tela;",
      "@include meta.load-css('carregada');",
    ].join('\n'),
    'web/src/b.sass': "@use 'indentada'\n@import solta-1, solta-2\n",
    'web/src/c.less': "@import 'less-sem-extensao';\n@import (reference) 'less-opcao';\n",
  })

  assert.deepEqual(list, orphans.map((file) => `G10 web/src/${file}`).sort(), output)
})

test('acusa na API a folha de estilo que nada cita, e aceita a citada por código ou por outra folha', (t) => {
  const { list, output } = listOf(t, {
    ...Object.fromEntries(['antigo.css', 'antigo.scss', 'antigo.less', 'so-comentada.css'].map((file) => [`api/src/${file}`, '.a {}\n'])),
    'api/src/modelos/email.scss': "@use 'cores';\n@import './base.css';\n/* @import '../so-comentada.css'; */\n",
    'api/src/modelos/_cores.scss': '\n',
    'api/src/modelos/base.css': '\n',
    'api/src/main.ts': "import path from 'node:path'\nconsole.log(path.join(__dirname, 'modelos', 'email.scss'))\n",
  })

  const orphans = ['antigo.css', 'antigo.less', 'antigo.scss', 'so-comentada.css']
  assert.deepEqual(list, orphans.map((file) => `G10 api/src/${file}`), output)
})

test('não conta como uso o que a folha de estilo só cita em comentário ou texto', (t) => {
  const orphans = ['bloco.css', 'aberto.css', 'linha-scss.css', 'linha-less.css', 'texto.css', 'comentada.svg']
  const used = ['depois-de-url.css', 'depois-de-texto.css', 'com-barras.css', 'usada.svg']
  const { list, output } = listOf(t, {
    ...Object.fromEntries([...orphans, ...used].map((file) => [`web/src/${file}`, '\n'])),
    'web/src/main.tsx': "import './a.css'\nimport './b.scss'\nimport './c.less'\n",
    'web/src/a.css': [
      "/* @import './bloco.css'; don't */",
      "@import url(https://exemplo.com/*.css); @import './depois-de-url.css';",
      `.a { content: "/*"; background: url(usada.svg); } .b { content: "@import './texto.css'"; }`,
      "@import './depois-de-texto.css'; /* aberto: @import './aberto.css';",
    ].join('\n'),
    'web/src/b.scss': "// @import './linha-scss.css'; don't\n// url(comentada.svg)\n@import url(//exemplo.com/a.css), './com-barras.css';\n@import './com-barras.css';\n",
    'web/src/c.less': "// @import './linha-less.css';\n",
  })

  assert.deepEqual(list, orphans.map((file) => `G10 web/src/${file}`).sort(), output)
})

test('não acusa e-mail nem @ solto em comentário que não esconde nada', (t) => {
  const { code, list, output } = listOf(t, {
    ...withTest('contato', '// Dúvidas: suporte@beta.com.br ou admin@public.net, ou @alias\nexport const outro = usado'),
    'api/src/contato.test.ts': "import { it } from 'vitest'\nimport { outro, usado } from './contato'\nit('usa', () => [usado, outro])\n",
  })

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('não perde o uso da dependência quando o baseUrl aponta para fora da parte', (t) => {
  const { list, output } = listOf(t, {
    ...packages({ api: { dependencies: { 'is-odd': '1' } } }),
    'api/tsconfig.json': json({ compilerOptions: { baseUrl: '../outra' }, include: ['src'] }),
    'api/src/main.ts': "import 'is-odd'\n",
  })

  assert.deepEqual(list, [], output)
})

test('acusa export sem uso nos arquivos que os plugins da ferramenta registram como entrada', (t) => {
  const planted = [
    'api/src/entrada.test.ts',
    'api/prisma/seed.ts',
    'web/src/main.tsx',
    'web/src/do-html.ts',
    'web/src/do-script.ts',
    'web/src/do-build.ts',
    'api/src/do-preparo.ts',
  ]
  const { 'web/package.json': manifest, ...base } = packages()
  const { code, list, output } = listOf(t, {
    ...base,
    'web/package.json': json({ ...JSON.parse(manifest), scripts: { dev: 'vite', gerar: 'node src/do-script.ts' } }),
    'web/index.html': [
      '<script type="module" src="/src/main.tsx"></script>',
      '<script type="module" src="/src/do-html.ts"></script>',
      '',
    ].join('\n'),
    'web/vite.config.ts': [
      "import react from '@vitejs/plugin-react'",
      'export const sobra = 1',
      "export default { plugins: [react()], build: { rollupOptions: { input: ['index.html', 'src/do-build.ts'] } } }",
      '',
    ].join('\n'),
    'api/vitest.config.mts':
      "export default { test: { include: ['src/**/*.test.ts'], setupFiles: ['./src/do-preparo.ts'] } }\n",
    'api/src/entrada.test.ts': "import { it } from 'vitest'\nexport const sobra = 1\nit('roda', () => {})\n",
    'api/prisma/seed.ts': 'export const sobra = 1\n',
    'web/src/main.tsx': 'export type Sobra = string\n',
    'web/src/do-html.ts': 'export class Sobra {}\n',
    'web/src/do-script.ts': 'export const sobra = 1\n',
    'web/src/do-build.ts': 'export const sobra = 1\n',
    'api/src/do-preparo.ts': 'export const sobra = 1\n',
  })

  assert.equal(code, 1, output)
  assert.deepEqual(list, [...planted, 'web/vite.config.ts'].map((file) => `G10 ${file}`).sort())
})

test('aceita o export que a ferramenta consome por convenção', (t) => {
  const { code, list, output } = listOf(t, {
    ...packages(),
    'api/package.json': json({
      name: 'api',
      private: true,
      scripts: { test: 'vitest run', 'test:integration': 'vitest run --config vitest.integration.config.mts' },
      devDependencies: { vitest: '*', prettier: '*' },
    }),
    'api/.prettierrc.mjs': "import 'prettier'\nexport default {}\n",
    'api/src/barril.ts': "export * from './fonte'\n",
    'api/src/__mocks__/barril.ts': 'export const ler = () => 3\n',
    'api/src/barril.test.ts': "import { it } from 'vitest'\nimport { ler } from './barril'\nit('usa', () => ler)\n",
    'api/vitest.config.mts':
      "export default { test: { include: ['src/**/*.test.ts'], globalSetup: './src/preparo-global.ts' } }\n",
    'web/vite.config.ts': "import react from '@vitejs/plugin-react'\nexport default { plugins: [react()] }\n",
    'api/src/preparo-global.ts': 'export function setup() {}\nexport function teardown() {}\n',
    'api/src/fonte.ts': 'export const ler = () => 1\n',
    'api/src/__mocks__/fonte.ts': 'export const ler = () => 2\n',
    'api/src/main.ts': "import { ler } from './fonte'\nimport './globo'\nler()\n",
    'api/src/globo.ts': 'export {}\n',
    'web/src/main.tsx': "console.log(import.meta.glob('./telas/*.ts'))\n",
    'web/src/telas/uma.ts': 'export default 1\nexport const titulo = 2\n',
  })

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('só conta no import.meta.glob o export que ele lê, e nunca o de tipo', (t) => {
  const module = 'export default 1\nexport const titulo = 2\nexport enum Cor { A }\n'
  const types = 'interface Interna { a: 1 }\nexport type { Interna }\nexport type { Interna as Outra }\n'
  const folders = {
    tudo: ['', [module, 'const a = 1\nexport { a }\nexport function f() {}\nexport class C {}\n'], ['export interface I { a: 1 }\n', 'export type T = 1\n', types]],
    asterisco: [", { import: '*' }", [module], ['export type T = 1\n']],
    padrao: [", { import: 'default' }", ['export default 1\n', 'const a = 1\nexport { a as default }\n'], [module, 'export const a = 1\n']],
    nomeado: [", { 'import': `titulo`, eager: true }", ['export const titulo = 1\n'], [module]],
    'com-crase': ['CRASE', [module], ['export type T = 1\n']],
    convertido: [", { import: 'default' } as const", ['export default 1\n'], [module]],
    'em-texto': [", { query: '?raw', import: 'default' }", ['export {}\n'], [module, 'export default 1\n']],
    'em-endereco': [", { as: 'url' }", ['export {}\n'], ['export default 1\n']],
    'em-consulta': [", { query: { raw: true } }", [], ['export default 1\n']],
    'com-dado': [", { query: { versao: '1' } }", ['export default 1\n'], []],
    'de-outro-objeto': [null, [], ['export const a = 1\n']],
    desconhecido: [', { import: nome() }', [module], ['export type T = 1\n']],
  }
  const files = {}
  const orphans = []
  for (const [folder, [, used, unused]] of Object.entries(folders)) {
    used.forEach((source, index) => (files[`web/src/${folder}/usado-${index}.ts`] = source))
    unused.forEach((source, index) => {
      files[`web/src/${folder}/sobra-${index}.ts`] = source
      orphans.push(`G10 web/src/${folder}/sobra-${index}.ts`)
    })
  }
  const globs = Object.entries(folders).map(([folder, [options]]) => {
    const pattern = `'./${folder}/*.ts'`
    if (options === 'CRASE') return `console.log(import.meta.glob([\`./${folder}/*.ts\`, \`!./${folder}/fora/*.ts\`]), import.meta.glob(\`~/crase-e-apelido/*.ts\`))`
    if (options !== null) return `console.log(import.meta.glob(${pattern}${options}))`
    return `console.log(import.meta.glob(${pattern}, { query: '?raw' }), class { static glob = String; a = new.target?.glob(${pattern}) })`
  })
  const { list, output } = listOf(t, {
    ...files,
    'web/tsconfig.json': json({ compilerOptions: { baseUrl: '.', paths: { '~/*': ['src/*'] } } }),
    'web/src/crase-e-apelido/usado.ts': 'export const a = 1\n',
    'web/src/fora/usado.ts': 'export const a = 1\n',
    'web/src/fora/excluido.ts': 'export const a = 1\n',
    'web/src/main.tsx': [
      "const nome = () => 'x'",
      ...globs,
      "console.log(import.meta.glob(['./fora/*.ts', '!./fora/excluido.ts']))",
      '',
    ].join('\n'),
  })

  assert.deepEqual(list, [...orphans, 'G10 web/src/fora/excluido.ts'].sort(), output)
})

test('lê o import.meta.glob com a opção base, com ** e com exclusão por apelido', (t) => {
  const one = 'export const a = 1\n'
  const { list, output } = listOf(t, {
    'web/tsconfig.json': json({ compilerOptions: { paths: { '~/*': ['./src/*'] } } }),
    'web/src/relativa/usado.ts': one,
    'web/src/relativa/excluido.ts': one,
    'web/src/da-raiz/usado.ts': one,
    'web/src/com-barra/usado.ts': one,
    'web/src/vizinha/usado.ts': one,
    'web/src/fundo/a/em-todo-lugar.ts': one,
    'web/src/recheada/usado.ts': one,
    'web/src/recheada/velho.ts': one,
    'web/src/apelidada/usado.ts': one,
    'web/src/apelidada/velha.ts': one,
    // Outro arquivo os importa, mas o que sobra neles não é lido pelo glob.
    'web/src/recheada/velho-importado.ts': 'export const a = 1\nexport const sobra = 2\n',
    'web/src/main.tsx': [
      "import { a } from './recheada/velho-importado'",
      "console.log(a, import.meta.glob(['./*.ts', '!./excluido.ts'], { base: './relativa' }))",
      "console.log(import.meta.glob('./*.ts', { base: '/src/da-raiz' }), import.meta.glob('/src/com-barra/*.ts', { base: './nada' }))",
      "console.log(import.meta.glob('../vizinha/*.ts', { base: './relativa' }), import.meta.glob('**/em-todo-lugar.ts'))",
      "console.log(import.meta.glob(['./recheada/*.ts', '!**/velho*.ts']), import.meta.glob(['~/apelidada/*.ts', '!~/apelidada/velha.ts']))",
      '',
    ].join('\n'),
  })

  const unused = ['apelidada/velha', 'recheada/velho-importado', 'recheada/velho', 'relativa/excluido']
  assert.deepEqual(list, unused.map((name) => `G10 web/src/${name}.ts`), output)
})

test('lê o padrão do import.meta.glob com a gramática do build do Vite', (t) => {
  const one = 'export const a = 1\n'
  const read = ['classe/a', 'classe/1', 'curinga/ab', 'aninhadas/a', 'aninhadas/bc', 'escape/[id]', '[slug]/vizinho', 'exclui/z', 'apelido/a1', 'oculto/a']
  const unread = ['classe/A', 'curinga/abc', 'aninhadas/b', 'escape/i', 'exclui/a', 'extglob/a', 'apelido/b1', 'oculto/.b']
  const { list, output } = listOf(t, {
    ...Object.fromEntries([...read, ...unread].map((name) => [`web/src/${name}.ts`, one])),
    'web/tsconfig.json': json({ compilerOptions: { paths: { '~/*': ['./src/*'] } } }),
    'web/src/[slug]/pagina.ts': "console.log(import.meta.glob('./viz*.ts'))\n",
    'web/src/main.tsx': [
      "import './[slug]/pagina'",
      "const aninhadas = import.meta.glob([",
      "  // @public: comentário no meio da lista",
      "  './aninhadas/{a,{bc,d}}.ts',",
      '])',
      "console.log(aninhadas, import.meta.glob('./classe/[a-z0-9].ts'), import.meta.glob('./curinga/??.ts'))",
      "console.log(import.meta.glob('./escape/\\\\[id\\\\].ts'), import.meta.glob(['./exclui/*.ts', '!./exclui/[a-y].ts']))",
      "console.log(import.meta.glob('./extglob/@(a|b).ts'), import.meta.glob('~/apelido/a?.ts'), import.meta.glob('./oculto/*.ts'))",
      '',
    ].join('\n'),
  })

  assert.deepEqual(list, unread.map((name) => `G10 web/src/${name}.ts`).sort(), output)
})

test('conta no import.meta.glob o que o barril carregado repassa, e só o que ele lê', (t) => {
  const { list, output } = listOf(t, {
    'web/src/main.tsx':
      "console.log(import.meta.glob('./telas/*/index.ts'), import.meta.glob('./nomeadas/index.ts', { import: 'titulo' }), import.meta.glob('./textos/index.ts', { query: '?raw' }))\n",
    'web/src/telas/uma/index.ts': "export * from '../../origem'\nexport { b } from '../../escrito'\nexport * as tudo from '../../espaco'\n",
    'web/src/origem.ts': "export const a = 1\nexport * from './mais-fundo'\n",
    'web/src/mais-fundo.ts': "export const c = 1\nexport * from './origem'\n",
    'web/src/escrito.ts': 'export const b = 1\n',
    'web/src/telas/tres/index.ts': "export { h as i, default } from '../../trocado'\nexport { j } from '@/apelidado'\n",
    'web/src/trocado.ts': 'export const h = 1\nexport default 2\nexport const i = 3\n',
    'web/src/apelidado.ts': 'export const j = 1\n',
    'web/tsconfig.json': json({ compilerOptions: { paths: { '@/*': ['./src/*'] } } }),
    'web/src/espaco.ts': 'export const d = 1\nexport default 2\n',
    'web/src/telas/duas/index.ts': "export * from '../../com-padrao'\n",
    'web/src/com-padrao.ts': 'export const e = 1\nexport default 2\n',
    'web/src/telas/tipos/index.ts': "export * from '../../com-tipo'\n",
    'web/src/com-tipo.ts': 'export const f = 1\nexport type Sobra = 2\n',
    'web/src/nomeadas/index.ts': "export * from '../nomeada'\n",
    'web/src/nomeada.ts': 'export const titulo = 1\nexport const sobra = 2\n',
    'web/src/textos/index.ts': "export * from '../em-texto'\n",
    'web/src/em-texto.ts': 'export const g = 1\n',
  })

  const unused = ['com-padrao', 'com-tipo', 'em-texto', 'nomeada', 'textos/index', 'trocado']
  assert.deepEqual(list, unused.map((name) => `G10 web/src/${name}.ts`), output)
  assert.match(output, /trocado\.ts:3 sem uso: i\n/)
  assert.doesNotMatch(output, /trocado\.ts:[12] /)
})

test('conta o uso por apelido e por import.meta.glob do arquivo que só vale com sinal de uso', (t) => {
  const { list, output } = listOf(t, {
    'web/tsconfig.json': json({ compilerOptions: { paths: { '@/*': ['./src/*'], raiz: ['./server.js'] } } }),
    'web/vite.config.ts': "import react from '@vitejs/plugin-react'\nexport default { plugins: [react()], resolve: { alias: { '#lento': new URL('./src/vite.bench.ts', import.meta.url).pathname } } }\n",
    'web/server.js': 'console.log(1)\n',
    'web/src/lento.bench.ts': 'console.log(1)\n',
    'web/src/vite.bench.ts': 'console.log(1)\n',
    'web/src/consulta.bench.ts': 'console.log(1)\n',
    'web/src/globo/um.bench.ts': 'console.log(1)\n',
    'web/src/__mocks__/falso.ts': 'console.log(1)\n',
    'web/src/solto.bench.ts': 'console.log(1)\n',
    'web/src/__mocks__/solto.ts': 'console.log(1)\n',
    // O próprio arquivo não conta como uso dele.
    'web/src/proprio.bench.ts': "import '@/proprio.bench'\n",
    'web/src/main.tsx': [
      "import 'raiz'",
      "import '@/lento.bench'",
      "import '#lento'",
      "import './consulta.bench?worker'",
      "import '@/__mocks__/falso'",
      "console.log(import.meta.glob('./globo/*.bench.ts'))",
      '',
    ].join('\n'),
  })

  assert.deepEqual(list, ['__mocks__/solto', 'proprio.bench', 'solto.bench'].map((name) => `G10 web/src/${name}.ts`), output)
})

test('acusa o que sobra num __mocks__', (t) => {
  const { list, output } = listOf(t, {
    'api/src/fonte.ts': 'export const ler = () => 1\n',
    'api/src/__mocks__/fonte.ts': 'export const ler = () => 2\nexport const sobra = 3\n',
    'api/src/__mocks__/morto.ts': 'export const nada = 1\n',
    'api/src/main.ts': "import { ler } from './fonte'\nler()\n",
  })

  assert.deepEqual(list, ['G10 api/src/__mocks__/fonte.ts', 'G10 api/src/__mocks__/morto.ts'], output)
})

const testWith = (body) => `import { expect, it } from 'vitest'\n${body}\n`

test('aceita o snapshot de um teste que o usa e acusa o órfão', (t) => {
  const { list, output } = listOf(t, {
    'api/src/a.test.ts': testWith("it('a', () => expect(1).toMatchSnapshot())"),
    'api/src/__snapshots__/a.test.ts.snap': '\n',
    'api/src/b.test.ts': testWith("it('b', () => expect(() => { throw 1 }).toThrowErrorMatchingSnapshot())"),
    'api/src/__snapshots__/b.test.ts.snap': '\n',
    'api/src/sem-matcher.test.ts': testWith("it('c', () => expect(1).toBe(1)) // toMatchSnapshot"),
    'api/src/__snapshots__/sem-matcher.test.ts.snap': '\n',
    'api/src/__snapshots__/apagado.test.ts.snap': '\n',
  })

  const orphans = ['apagado', 'sem-matcher'].map((name) => `G10 api/src/__snapshots__/${name}.test.ts.snap`)
  assert.deepEqual(list, orphans, output)
})

test('aceita o arquivo de nome montado em execução numa pasta citada, e acusa o que fica fora do padrão', (t) => {
  const { list, output } = listOf(t, {
    'api/src/fixtures.test.ts': testWith(
      "import fs from 'node:fs'\nit('a', () => expect(fs.readdirSync(`${__dirname}/__fixtures__`)).toBeDefined())",
    ),
    'api/src/main.ts': [
      "import path from 'node:path'",
      'const email = (nome: string) => [',
      "  path.join(__dirname, 'templates', `${nome}.html`),",
      '  `${__dirname}/textos/${nome}.txt`,',
      '  path.join(__dirname, `assinaturas/${nome}.html`),',
      "  __dirname + '/avisos/' + nome + '.md',",
      ']',
      "email('a')",
      '',
    ].join('\n'),
    'api/src/templates/aviso.html': '<p/>\n',
    'api/src/textos/aviso.txt': 'x\n',
    'api/src/assinaturas/aviso.html': '<p/>\n',
    'api/src/__fixtures__/um.json': '{}\n',
    'api/src/avisos/aviso.md': 'x\n',
    'api/src/avisos/resto.txt': 'x\n',
    'api/src/templates/resto.txt': 'x\n',
    'api/src/outra/resto.html': '<p/>\n',
  })

  assert.deepEqual(list, ['G10 api/src/avisos/resto.txt', 'G10 api/src/outra/resto.html', 'G10 api/src/templates/resto.txt'], output)
})

// O que um arquivo de configuração do projeto pode fazer enquanto a ferramenta o executa.
const NOISE = {
  'uma linha': "console.log('configurando')",
  'sem quebra de linha': "process.stdout.write('configurando')",
  'várias linhas': "console.log('um\\ndois\\n\\ntrês')",
  'JSON de relatório': `console.log('{"issues":[]}')`,
  'resposta dos apelidos imitada': "console.log('balcao-aliases:[]')",
  'saída de erro': "console.error('aviso'); process.stderr.write('sem quebra')",
  'ao terminar': "process.on('exit', () => process.stdout.write('fim'))",
  'recurso aberto': 'setInterval(() => {}, 1000)',
  'outra pasta': "process.chdir('/')",
}

const noisyConfigs = (noise) => ({
  'api/vitest.config.mts': `${noise}\nexport default { test: { include: ['src/**/*.test.ts'] } }\n`,
  'web/vite.config.ts': [
    "import react from '@vitejs/plugin-react'",
    noise,
    "export default { plugins: [react()], resolve: { alias: { '@nucleo': new URL('./src/nucleo', import.meta.url).pathname } } }",
    '',
  ].join('\n'),
})

test('acusa o que não tem uso mesmo quando a configuração do projeto escreve na saída', (t) => {
  const unused = { dependencies: { 'is-odd': '1' }, optionalDependencies: { 'is-even': '1' } }
  const files = packages()
  for (const part of ['api', 'web']) {
    files[`${part}/package.json`] = json({ ...JSON.parse(files[`${part}/package.json`]), ...unused })
    files[`${part}/src/sobrou.ts`] = 'export {}\n'
  }
  const expected = ['api', 'web'].flatMap((part) => [
    `G10 ${part}/package.json is-even`,
    `G10 ${part}/package.json is-odd`,
    `G10 ${part}/src/sobrou.ts`,
  ])

  for (const [form, noise] of Object.entries(NOISE)) {
    const { list, output } = listOf(t, {
      ...files,
      ...noisyConfigs(noise),
      'web/src/nucleo/usado.ts': 'export const usado = 1\n',
      'web/src/main.tsx': "import { usado } from '@nucleo/usado'\nconsole.log(usado)\n",
    })
    assert.deepEqual(list, expected, `${form}\n${output}`)
  }
})

test('aprova o projeto limpo mesmo quando a configuração dele escreve na saída', (t) => {
  const { code, list, output } = listOf(t, noisyConfigs(Object.values(NOISE).join('\n')))

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

const ORPHANS = {
  'api/server.js': 'export {}\n',
  'web/server.js': 'export {}\n',
  'api/src/lento.bench.ts': 'export {}\n',
  'api/src/__mocks__/nada.ts': 'export {}\n',
}

test('acusa o arquivo sem uso que a ferramenta aceita só pelo nome', (t) => {
  const { list, output } = listOf(t, ORPHANS)

  assert.deepEqual(list, Object.keys(ORPHANS).map((file) => `G10 ${file}`).sort(), output)
})

test('aceita o arquivo de nome especial que tem uso', (t) => {
  const { 'api/package.json': manifest } = packages()
  const { scripts, ...rest } = JSON.parse(manifest)
  const { code, list, output } = listOf(t, {
    ...ORPHANS,
    'api/package.json': json({ ...rest, scripts: { ...scripts, bench: 'vitest bench', start: 'node server.js' } }),
    'web/vite.config.ts': "import react from '@vitejs/plugin-react'\nimport './server'\nexport default { plugins: [react()] }\n",
    'api/src/nada.ts': 'export {}\n',
    'api/src/nada.test.ts': "import './nada'\n",
    'api/src/__mocks__/fs.ts': 'export const readFileSync = () => 1\n',
  })

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

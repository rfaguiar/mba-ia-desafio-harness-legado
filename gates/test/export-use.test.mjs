import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProject } from './project.mjs'

const SCRIPTS = { test: 'vitest run', 'test:integration': 'vitest run --config vitest.integration.config.mts' }
const json = (value) => `${JSON.stringify(value)}\n`

/** Cada módulo com um arquivo que o usa, nas duas partes: na API por um teste, e no front a partir da entrada. */
function listOf(t, modules, files = {}) {
  const names = Object.keys(modules)
  const planted = names.flatMap((name) => {
    const [source, use] = modules[name]
    const content = use.replaceAll('MODULO', `./${name}`)
    return [
      [`api/src/${name}.ts`, `${source}\n`],
      [`api/src/${name}.test.ts`, `${content}\n`],
      [`web/src/${name}.ts`, `${source}\n`],
      [`web/src/${name}.uso.ts`, `${content}\n`],
    ]
  })
  const project = createProject({
    'api/package.json': json({ name: 'api', private: true, scripts: SCRIPTS, devDependencies: { vitest: '*' } }),
    'web/package.json': json({ name: 'web', private: true, scripts: { dev: 'vite' }, devDependencies: { vite: '*' } }),
    'web/vite.config.ts': 'export default {}\n',
    'web/index.html': '<script type="module" src="/src/main.tsx"></script>\n',
    ...Object.fromEntries(planted),
    'web/src/main.tsx': `${names.map((name) => `import './${name}.uso'`).join('\n')}\nexport {}\n`,
    ...files,
  })
  t.after(project.remove)
  return project.gates('G10')
}

const inBothParts = (names) => ['api', 'web'].flatMap((part) => names.map((name) => `G10 ${part}/src/${name}.ts`)).sort()

const VALUE = "import { usado } from 'MODULO'\nconsole.log(usado)"
const TYPE = "import type { Usado } from 'MODULO'\nconsole.log({} as Usado)"

test('acusa o export citado só no próprio arquivo, mesmo no tipo de outro export usado', (t) => {
  const modules = {
    'interface-no-parametro': ['export interface S { a: string }\nexport const usado = (s: S) => s.a', VALUE],
    'type-no-parametro': ['export type S = string\nexport function usado(s: S) { return s }', VALUE],
    'no-retorno': ["export interface S { a: string }\nexport function usado(): S { return { a: '' } }", VALUE],
    'no-generico': ['export type S = string\nexport const usado = new Map<S, number>()', VALUE],
    'na-restricao': ['export type S = string\nexport const usado = <T extends S>(a: T) => a', VALUE],
    'na-anotacao': ["export type S = string\nexport const usado: S = 'a'", VALUE],
    'enum-no-parametro': ['export enum S { A }\nexport const usado = (s: S) => s', VALUE],
    'classe-no-parametro': ['export class S {}\nexport const usado = (s: S) => s', VALUE],
    'const-por-typeof': ['export const S = { a: 1 }\nexport const usado = (s: typeof S) => s', VALUE],
    'em-propriedade': ['export interface S { a: string }\nexport interface Usado { s: S }', TYPE],
    'em-heranca': ['export interface S { a: string }\nexport interface Usado extends S { b: string }', TYPE],
    'em-uniao': ['export type S = string\nexport type Usado = S | number', TYPE],
    'em-metodo': ['export type S = string\nexport class usado { m(b: S) { return b } }', VALUE],
    'classe-estendida': ['export class S {}\nexport class usado extends S {}', VALUE],
    'por-outra-funcao': ["export interface S { a: string }\nconst f = (): S => ({ a: '' })\nexport const usado = () => f()", VALUE],
    padrao: ['interface S { a: 1 }\nexport default S\nexport const usado = (s: S) => s', VALUE],
    'em-lista': ['type S = string\nconst usado = (s: S) => s\nexport { usado }\nexport type { S }', VALUE],
    'elemento-registrado': ["export class S extends HTMLElement {}\ncustomElements.define('x-s', S)\nexport const usado = 2", VALUE],
    'em-namespace': ['export namespace usado { export const a = 1; export const sobra = 2 }', VALUE.replace('(usado)', '(usado.a)')],
  }
  const { code, list, output } = listOf(t, modules)

  assert.equal(code, 1, output)
  assert.deepEqual(list, inBothParts(Object.keys(modules)), output)
})

test('acusa o export que só um comentário ou um import por efeito alcança', (t) => {
  const two = 'export const usado = 1\nexport const sobra = 2'
  const modules = {
    'por-jsdoc': [two, `/** @type {import('MODULO').sobra} */\n${VALUE}`],
    'por-import-de-jsdoc': [two, `/** @import { sobra } from 'MODULO' */\n${VALUE}`],
    'por-efeito': ['export const sobra = 2', "import 'MODULO'"],
    'por-efeito-dinamico': ['export const sobra = 2', "export {}\nawait import('MODULO')"],
    'por-efeito-dinamico-sem-await': ['export const sobra = 2', "export {}\nfunction carrega() {\n  void import('MODULO')\n}\ncarrega()"],
  }
  const { list, output } = listOf(t, modules)

  assert.deepEqual(list, inBothParts(Object.keys(modules)), output)
})

test('acusa o nome repassado por um barril quando só o original é usado', (t) => {
  const { list, output } = listOf(
    t,
    {
      'barril/index': ["export { y } from './y'\nexport type { T } from './y'\nexport { x } from './x'", "import { x } from '.'\nconsole.log(x)"],
      'barril/x': ['export const x = 1', "import { x } from './x'\nconsole.log(x)"],
      'barril/y': ['export const y = 1\nexport type T = 1', "import { y, type T } from './y'\nconsole.log(y as T)"],
    },
    {
      'api/src/barril/index.test.ts': "import { x } from '.'\nconsole.log(x)\n",
      'web/src/barril/index.uso.ts': "import { x } from '.'\nconsole.log(x)\n",
    },
  )

  assert.deepEqual(list, inBothParts(['barril/index']), output)
})

test('aceita o tipo da assinatura que outro arquivo importa, em cada forma', (t) => {
  const source = 'export interface S { a: 1 }\nexport const usado = (s: S) => s'
  const using = (type) => `${VALUE}\nconst s: ${type} = { a: 1 }\nconsole.log(s)`
  const { code, list, output } = listOf(t, {
    'import-type': [source, `import type { S } from 'MODULO'\n${using('S')}`],
    'import-misto': [source, `import { type S as Q } from 'MODULO'\n${using('Q')}`],
    'import-em-linha': [source, using("import('MODULO').S")],
    'por-namespace': [source, `import * as m from 'MODULO'\n${using('m.S')}`],
    'por-modulo-inteiro': [source, "import * as m from 'MODULO'\nconsole.log(Object.keys(m))"],
    'modulo-dinamico-entregue': [source, "const m = await import('MODULO')\nconsole.log(m)"],
    'namespace-usado': ['export namespace usado { export const a = 1 }', VALUE.replace('(usado)', '(usado.a)')],
    'por-link': [source, `import type { S } from 'MODULO'\n/** {@link S} */\n${using('S')}`],
    'repassado/index': ["export * from './fonte'", "import { usado, type S } from '.'\nconst s: S = { a: 1 }\nconsole.log(usado(s))"],
    'repassado/fonte': [source, "import { usado } from './fonte'\nconsole.log(usado)"],
  }, {
    'api/src/repassado/index.test.ts': "import { usado, type S } from '.'\nconst s: S = { a: 1 }\nconsole.log(usado(s))\n",
    'web/src/repassado/index.uso.ts': "import { usado, type S } from '.'\nconst s: S = { a: 1 }\nconsole.log(usado(s))\n",
  })

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

const DEPENDENCIES = {
  'api/package.json': json({ name: 'api', private: true, scripts: SCRIPTS, dependencies: { zod: '*' }, devDependencies: { vitest: '*' } }),
  'web/package.json': json({ name: 'web', private: true, scripts: { dev: 'vite' }, dependencies: { axios: '*' }, devDependencies: { vite: '*' } }),
}
// Tem uso direto em cada parte, então o que os barris abaixo repassam dela não aparece por conta própria.
const FONTE = { fonte: ['export const y = 1\nexport type T = 1', "import { y, type T } from 'MODULO'\nconsole.log(y as T)"] }
const STAR = "export * from './fonte'"

test('acusa o barril com um `export *` que não leva nenhum nome usado', (t) => {
  const own = 'export const usado = 1'
  const modules = {
    valor: [`${STAR}\n${own}`, VALUE],
    tipo: [`export type * from './fonte'\n${own}`, VALUE],
    'so-o-asterisco': [STAR, "import 'MODULO'"],
    'ponte-sem-uso': [`${STAR}\n${own}`, VALUE],
    'sobre-ponte': ["export * from './ponte-sem-uso'\nexport const outro = 1", VALUE.replaceAll('usado', 'outro')],
    'por-namespace': [`${STAR}\n${own}`, "import * as m from 'MODULO'\nconsole.log(m.usado)"],
    'por-import-dinamico': [`${STAR}\n${own}`, "const { usado } = await import('MODULO')\nconsole.log(usado)"],
    'nome-proprio': [`${STAR}\nexport const y = 2`, "import { y } from 'MODULO'\nconsole.log(y)"],
    'nome-repassado': [`${STAR}\nexport { y } from './fonte'`, "import { y } from 'MODULO'\nconsole.log(y)"],
    'um-dos-dois': ["export * from './fonte'\nexport * from './outra'", "import { z } from 'MODULO'\nconsole.log(z)"],
    'ponte-encoberta': [STAR, "import 'MODULO'"],
    'sobre-encoberta': ["export * from './ponte-encoberta'\nexport const y = 2", "import { y } from 'MODULO'\nconsole.log(y)"],
    'so-o-nome': ["export { y } from './ponte-dupla'\nexport const usado = 1", VALUE],
    vazio: [`export * from './sem-export'\n${own}`, VALUE],
  }
  const used = { ...FONTE, outra: ['export const z = 1', "import { z } from 'MODULO'\nconsole.log(z)"], 'sem-export': ['console.log(1)\nexport {}', "import 'MODULO'"] }
  // A mesma ponte repassada pelo nome, sem uso, e pelo asterisco, com uso: só a primeira sobra.
  const bridge = { 'ponte-dupla': [STAR, "import 'MODULO'"], 'sobre-dupla': ["export * from './ponte-dupla'", "import { y } from 'MODULO'\nconsole.log(y)"] }
  const { code, list, output } = listOf(t, { ...modules, ...used, ...bridge })

  assert.equal(code, 1, output)
  assert.deepEqual(list, inBothParts(Object.keys(modules)), output)
  assert.match(output, /api\/src\/valor\.ts:1 sem uso: \* from '\.\/fonte'/)
})

test('acusa o `export *` sem uso na entrada, no teste, na configuração e de um pacote', (t) => {
  const { list, output } = listOf(t, FONTE, {
    ...DEPENDENCIES,
    'api/src/main.ts': `${STAR}\n`,
    'api/src/outro.test.ts': `${STAR}\n`,
    'api/src/pacote.ts': "export * from 'zod'\nexport const usado = 1\n",
    'api/src/pacote.test.ts': "import { usado } from './pacote'\nconsole.log(usado)\n",
    'api/src/do-node.ts': "export * from 'node:path'\nexport const usado = 1\n",
    'api/src/do-node.test.ts': "import { usado } from './do-node'\nconsole.log(usado)\n",
    'web/vite.config.ts': "export * from './src/fonte'\nexport default {}\n",
    'web/src/main.tsx': `import './fonte.uso'\nimport { usado } from './pacote'\nconsole.log(usado)\n${STAR}\n`,
    'web/src/pacote.ts': "export * from 'axios'\nexport const usado = 1\n",
  })
  const expected = ['api/src/do-node.ts', 'api/src/main.ts', 'api/src/outro.test.ts', 'api/src/pacote.ts', 'web/src/main.tsx', 'web/src/pacote.ts', 'web/vite.config.ts']

  assert.deepEqual(list, expected.map((file) => `G10 ${file}`), output)
})

test('aceita o `export *` quando um nome passa por ele, em cada forma', (t) => {
  const named = "import { y } from 'MODULO'\nconsole.log(y)"
  const { code, list, output } = listOf(t, {
    ...FONTE,
    valor: [STAR, named],
    'por-tipo': [STAR, "import type { T } from 'MODULO'\nconsole.log({} as T)"],
    'tipo-por-tipo': ["export type * from './fonte'", "import type { T } from 'MODULO'\nconsole.log({} as T)"],
    'tipo-em-linha': [STAR, "const t = {} as import('MODULO').T\nconsole.log(t)"],
    'com-outro-nome': [STAR, "import { y as z } from 'MODULO'\nconsole.log(z)"],
    'ponte-um': [STAR, "import 'MODULO'"],
    'ponte-dois': ["export * from './ponte-um'", "import 'MODULO'"],
    cadeia: ["export * from './ponte-dois'", named],
    'nomeado-depois': ["export { y as w } from './ponte-tres'", "import { w } from 'MODULO'\nconsole.log(w)"],
    'ponte-tres': [STAR, "import 'MODULO'"],
    'por-namespace': [STAR, "import * as m from 'MODULO'\nconsole.log(m.y)"],
    'por-tipo-no-namespace': [STAR, "import * as m from 'MODULO'\nconsole.log({} as m.T)"],
    'por-modulo-inteiro': [STAR, "import * as m from 'MODULO'\nconsole.log(Object.keys(m))"],
    'ponte-namespace': [STAR, "import 'MODULO'"],
    'como-namespace': ["export * as n from './ponte-namespace'", "import { n } from 'MODULO'\nconsole.log(n.y)"],
    'por-import-dinamico': [STAR, "const { y } = await import('MODULO')\nconsole.log(y)"],
    'dinamico-entregue': [STAR, "const m = await import('MODULO')\nconsole.log(m)"],
    'com-then': [STAR, "export {}\nvoid import('MODULO').then(({ y }) => console.log(y))"],
    'em-ciclo-um': [`${STAR}\nexport * from './em-ciclo-dois'`, "import { y, c } from 'MODULO'\nconsole.log(y, c)"],
    'em-ciclo-dois': ["export * from './em-ciclo-um'\nexport const c = 1", named],
    'do-node': ["export * from 'node:path'", "import { join } from 'MODULO'\nconsole.log(join('a'))"],
    'tipo-do-node': ["export * from 'node:path'", "import type { ParsedPath } from 'MODULO'\nconsole.log({} as ParsedPath)"],
    'sobre-node': ["export * from './ponte-do-node'", "import { join } from 'MODULO'\nconsole.log(join('a'))"],
    'ponte-do-node': ["export * from 'node:path'", "import 'MODULO'"],
  })

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('aceita o `export *` de um pacote em uso, de um mock e de um arquivo citado pela configuração', (t) => {
  const { code, list, output } = listOf(t, FONTE, {
    ...DEPENDENCIES,
    'api/src/pacote.ts': "export * from 'zod'\n",
    'api/src/pacote.test.ts': "import { z } from './pacote'\nconsole.log(z)\n",
    'api/src/__mocks__/fonte.ts': "export * from '../fonte'\n",
    'api/src/mock.test.ts': "import { vi } from 'vitest'\nvi.mock('./fonte')\n",
    'api/vitest.config.mts': "export default { test: { globalSetup: './src/preparo.ts' } }\n",
    'api/src/preparo.ts': "export * from './ciclo'\n",
    'api/src/ciclo.ts': 'export function setup() {}\n',
    'api/src/ciclo.test.ts': "import { setup } from './ciclo'\nsetup()\n",
    'web/src/pacote.ts': "export type * from 'axios'\n",
    'web/src/main.tsx': "import './fonte.uso'\nimport type { AxiosError } from './pacote'\nconsole.log({} as AxiosError)\nconsole.log(import.meta.glob('./telas/*.ts'))\n",
    'web/src/telas/a.ts': "export * from '../fonte'\n",
  })

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

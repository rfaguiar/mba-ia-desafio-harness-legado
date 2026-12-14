import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inBothParts, json, listOf, SCRIPTS } from './project.mjs'

const LAZY = 'const lazy = <T,>(f: () => Promise<{ default: T }>) => f\n'
const REPO = 'interface Repo { a: number }\nconst criar = (repo: Repo) => repo.a\n'

// Cada forma carrega o módulo inteiro e lê dele só o `a`.
const READS_A = {
  'devolvido-por-funcao': "async function f() { return import('MODULO') }\nconst { a } = await f()\nconsole.log(a)",
  'devolvido-apos-preparo': "async function f(v: string) {\n  console.log(v)\n  return import('MODULO')\n}\nconst { a: b } = await f('5')\nconsole.log(b)",
  'variavel-declarada': "let m: typeof import('MODULO')\nm = await import('MODULO')\nconsole.log(m.a)",
  'variavel-no-preparo': "let m: typeof import('MODULO')\nasync function antes() { m = await import('MODULO') }\nawait antes()\nconsole.log(m!.a)",
  'variavel-sem-tipo': "let m\nm = await import('MODULO')\nconsole.log(m.a)",
  'funcao-curta': "const f = () => import('MODULO')\nconst { a } = await f()\nconsole.log(a)",
  'funcao-com-then': "const f = () => import('MODULO')\nvoid f().then((m) => console.log(m.a))",
  'then-desestruturado': "const f = () => import('MODULO')\nvoid f().then(({ a }) => console.log(a))",
  'em-promessa': "const p = import('MODULO')\nconsole.log((await p).a)",
  'em-promise-all': "const ps = [import('MODULO')]\nconst [m] = await Promise.all(ps)\nconsole.log(m!.a)",
  'em-objeto': "const o = { f: () => import('MODULO') }\nconsole.log((await o.f()).a)",
  'em-lista': "const l = [() => import('MODULO')]\nfor (const f of l) console.log((await f()).a)",
  'em-expect': "await expect(import('MODULO')).resolves.toHaveProperty('a')",
  'em-expect-com-objeto': "const m = await import('MODULO')\nexpect(m).toMatchObject({ a: 1 })",
  'por-generico': "const igual = <T,>(x: T) => x\nconst m = igual(await import('MODULO'))\nconsole.log(m.a)",
  'para-interface': `${REPO}const m = await import('MODULO')\nconsole.log(criar(m))`,
  'para-interface-por-then': `${REPO}void import('MODULO').then(criar)`,
  'para-fabrica': "interface Repo { a: number }\nconst usa = (f: () => Promise<Repo>) => f\nusa(() => import('MODULO'))",
  'retorno-com-tipo': "interface Repo { a: number }\nasync function f(): Promise<Repo> { return import('MODULO') }\nconsole.log(await f())",
  'desestruturado-depois': "const f = () => import('MODULO')\nlet a\n;({ a } = await f())\nconsole.log(a)",
  'namespace-entregue': `import * as repo from 'MODULO'\n${REPO}console.log(criar(repo))`,
  'namespace-em-objeto': "import * as repo from 'MODULO'\nconst o = { repo }\nconsole.log(o.repo.a)",
  'namespace-em-objeto-entregue': "import * as repo from 'MODULO'\nconst f = (d: { repo: { a: number } }) => d\nf({ repo })",
  'namespace-em-constante': "import * as repo from 'MODULO'\nconst r = repo\nconsole.log(r.a)",
  'namespace-espalhado': "import * as repo from 'MODULO'\nconst r: { a: number } = { ...repo }\nconsole.log(r)",
  'namespace-para-typeof': "import * as repo from 'MODULO'\nconst criar = (r: typeof repo) => r.a\nconsole.log(criar(repo))",
  'namespace-por-indice': "import * as repo from 'MODULO'\nconst r = repo\nconsole.log(r['a'])",
  'namespace-por-chave': "import * as repo from 'MODULO'\nconst k = 'a' as const\nconsole.log(repo[k])",
  'tipo-por-indice': "type M = typeof import('MODULO')\nconsole.log({} as M['a'])",
  'typeof-do-namespace': "import type * as m from 'MODULO'\nconst f = (x: Pick<typeof m, 'a'>) => x\nconsole.log(f)",
  'import-igual': "import m = require('MODULO')\nconsole.log(m.a)",
  'import-actual': "const { a } = await vi.importActual('MODULO')\nconsole.log(a)",
  'import-actual-com-tipo': "const m = await vi.importActual<typeof import('MODULO')>('MODULO')\nconsole.log(m.a)",
  'import-actual-com-apelido': "import { vi as v } from 'vitest'\nconst { a } = await v.importActual('MODULO')\nconsole.log(a)",
  'import-actual-por-namespace': "import * as tudo from 'vitest'\nconst { a } = await tudo.vitest.importActual('MODULO')\nconsole.log(a)",
  'import-mock': "const { a } = await vi.importMock('MODULO')\nconsole.log(a)",
}

const planted = (source, uses = READS_A) => Object.fromEntries(Object.entries(uses).map(([name, use]) => [name, [source, use]]))

const EXTRAS = {
  valor: 'export const sobra = 2',
  funcao: 'export function sobra() {}',
  padrao: 'export default 2',
  tipo: 'export type Sobra = string',
  interface: 'export interface Sobra { b: string }',
}

for (const [name, extra] of Object.entries(EXTRAS)) {
  test(`acusa o export sem uso de um módulo carregado inteiro: ${name}`, (t) => {
    const { code, list, output } = listOf(t, planted(`export const a = 1\n${extra}`))

    assert.equal(code, 1, output)
    assert.deepEqual(list, inBothParts(Object.keys(READS_A)), output)
  })
}

// Como um serviço e o teste dele recebem um repositório.
const REPO_IN_USE = {
  'por-parametro': 'const f = ({ repo: { a } }: { repo: typeof repo }) => a\nconsole.log(f({ repo }))',
  'por-tipo-inferido': 'const deps = { repo }\nconst f = (d: typeof deps) => d.repo.a\nconsole.log(f(deps))',
  'em-classe': 'class S {\n  constructor(private r: typeof repo) {}\n  m() { return this.r.a }\n}\nconsole.log(new S(repo).m())',
  'por-interface-opcional': 'const f = (r: Partial<{ a: number }>) => r.a\nconsole.log(f(repo))',
  'como-padrao': 'const f = (r = repo) => r.a\nconsole.log(f())',
  'por-generico-com-limite': 'const f = <T extends { a: number }>(r: T) => r.a\nconsole.log(f(repo))',
  'espalhado-com-mais': 'const f = (r: { a: number; z: number }) => r.a\nconsole.log(f({ ...repo, z: 1 }))',
  'em-condicional': 'const r = Math.random() ? repo : undefined\nconsole.log(r?.a)',
}
const MOCKED = {
  espionado: "vi.spyOn(repo, 'a')",
  'vi-mocked': 'const r = vi.mocked(repo)\nconsole.log(r.a)',
  'tipo-mocked': "let m: import('vitest').Mocked<typeof repo>\nm = vi.mocked(repo)\nconsole.log(m.a)",
}

test('confere o repositório entregue a quem o usa, e o mockado', (t) => {
  const module = "import * as repo from 'MODULO'\n"
  const uses = Object.fromEntries(Object.entries(REPO_IN_USE).map(([name, use]) => [name, module + use]))
  const mocked = (extra) => ({
    'api/package.json': json({ name: 'api', private: true, scripts: SCRIPTS, devDependencies: { vitest: '*' } }),
    ...Object.fromEntries(
      Object.entries(MOCKED).flatMap(([name, use]) => [
        [`api/src/${name}.ts`, `export const a = 1\n${extra}`],
        [`api/src/${name}.test.ts`, `import { vi } from 'vitest'\n${module.replace('MODULO', `./${name}`)}${use}\n`],
      ]),
    ),
  })
  const clean = listOf(t, planted('export const a = 1', uses), mocked(''))
  const extra = listOf(t, planted('export const a = 1\nexport const sobra = 2', uses), mocked('export const sobra = 2\n'))
  const onlyApi = Object.keys(MOCKED).map((name) => `G10 api/src/${name}.ts`)

  assert.deepEqual(clean.list, [], clean.output)
  assert.deepEqual(extra.list, [...inBothParts(Object.keys(uses)), ...onlyApi].sort(), extra.output)
})

test('aceita o módulo carregado inteiro de que todo export é lido', (t) => {
  const { code, list, output } = listOf(t, planted('export const a = 1'))

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('acusa o módulo carregado inteiro de que nenhum nome é lido', (t) => {
  const uses = {
    'em-objeto-sem-leitor': "export {}\nconst o = { f: () => import('MODULO') }\nconsole.log(typeof o)",
    'so-existe': "const m = await import('MODULO')\nexpect(m).toBeDefined()",
    'so-falha': "await expect(import('MODULO')).rejects.toThrow()",
    'em-mock': "export {}\nvi.mock(import('MODULO'), async (original) => ({ ...(await original()), a: 2 }))",
    'em-mock-com-tipo': "export {}\nvi.mock('MODULO', async (original) => ({ ...(await original<typeof import('MODULO')>()), a: 2 }))",
  }
  const { list, output } = listOf(t, planted('export const a = 1', uses))

  assert.deepEqual(list, inBothParts(Object.keys(uses)), output)
})

test('aceita todos os exports do módulo entregue a quem não diz os nomes', (t) => {
  const uses = {
    'object-keys': "const f = () => import('MODULO')\nconsole.log(Object.keys(await f()))",
    'indice-dinamico': "const f = () => import('MODULO')\nconst m = (await f()) as Record<string, number>\nconsole.log(m[location.href])",
    'indice-keyof': "import * as m from 'MODULO'\nconst f = (k: keyof typeof m) => m[k]\nconsole.log(f('a'))",
    'para-any': "const f = (x: any) => x\nf(await import('MODULO'))",
    'para-unknown': "const f = (x: unknown) => x\nf(() => import('MODULO'))",
    'como-any': "const m = (await import('MODULO')) as any\nconsole.log(m.a)",
    'por-then': "void import('MODULO').then(console.log)",
    'em-registro': "const telas: Record<string, () => Promise<unknown>> = { a: () => import('MODULO') }\nconsole.log(telas)",
    'espalhado': "import * as m from 'MODULO'\nconsole.log({ ...m })",
    'espalhado-em-constante': "import * as m from 'MODULO'\nconst r = { ...m }\nconsole.log(r.a, r.b)",
    'com-resto': "const { a, ...resto } = await import('MODULO')\nconsole.log(a, resto)",
    'no-for-in': "const f = () => import('MODULO')\nfor (const k in await f()) console.log(k)",
    'generico-sem-retorno': "const guarda = <T,>(x: T) => { console.log(x) }\nguarda(await import('MODULO'))",
    'no-instantaneo': "const m = await import('MODULO')\nexpect(m).toMatchSnapshot()",
    'typeof-para-any': "import type * as m from 'MODULO'\nconsole.log({} as Partial<typeof m>)",
    'import-igual': "import m = require('MODULO')\nconsole.log(m)",
    'import-actual': "console.log(await vi.importActual('MODULO'))",
  }
  const { code, list, output } = listOf(t, planted('export const a = 1\nexport const b = 2', uses))

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('segue o módulo por um barril e por outro arquivo', (t) => {
  const outside = "import { carrega } from './carrega'\nconst { a } = await carrega()\nconsole.log(a)"
  const { list, output } = listOf(t, {
    carrega: ["export const carrega = () => import('./barril')", outside],
    barril: ["export * from './fonte'\nexport { c } from './outra'", "import 'MODULO'"],
    fonte: ['export const a = 1\nexport const b = 2', "import 'MODULO'"],
    outra: ['export const c = 1', "import { c } from 'MODULO'\nconsole.log(c)"],
  })

  assert.deepEqual(list, inBothParts(['barril', 'fonte']), output)
})

test('pede só o `default` do componente carregado sob demanda', (t) => {
  const uses = {
    direto: `${LAZY}console.log(lazy(() => import('MODULO')))`,
    'com-return': `${LAZY}console.log(lazy(() => { return import('MODULO') }))`,
    assincrono: `${LAZY}console.log(lazy(async () => import('MODULO')))`,
    'em-constante': `${LAZY}const f = () => import('MODULO')\nconsole.log(lazy(f))`,
  }
  const component = 'export default () => null'
  const react = {
    'web/package.json': json({ name: 'web', private: true, scripts: { dev: 'vite' }, dependencies: { react: '*' }, devDependencies: { vite: '*' } }),
    'web/src/main.tsx': `import { lazy } from 'react'\nconst Tela = lazy(() => { return import('./tela') })\nconsole.log(<Tela />)\n${Object.keys(uses).map((name) => `import './${name}.uso'\n`).join('')}`,
  }
  const clean = listOf(t, planted(component, uses), { ...react, 'web/src/tela.tsx': `${component}\n` })
  const extra = listOf(t, planted(`${component}\nexport const sobra = 1`, uses), { ...react, 'web/src/tela.tsx': `${component}\nexport const sobra = 1\n` })

  assert.deepEqual(clean.list, [], clean.output)
  assert.deepEqual(extra.list, [...inBothParts(Object.keys(uses)), 'G10 web/src/tela.tsx'].sort(), extra.output)
})

test('confere com os tipos do vitest o módulo recarregado num teste', (t) => {
  const load = "async function carrega(valor: string) {\n  vi.resetModules()\n  vi.stubEnv('LIMITE', valor)\n  return import('./limites')\n}\n"
  const body = "it('lê', async () => {\n  const { limites } = await carrega('5')\n  expect(limites).toBe(5)\n})\n"
  const files = (extra) => ({
    'api/package.json': json({ name: 'api', private: true, scripts: SCRIPTS, devDependencies: { vitest: '*' } }),
    'api/src/limites.ts': `export const limites = 5\n${extra}`,
    'api/src/limites.test.ts': `import { expect, it, vi } from 'vitest'\n${load}${body}`,
    'api/src/outro.ts': `export const b = 1\n${extra}`,
    'api/src/outro.test.ts': "import { expect, it, vi } from 'vitest'\nimport * as outro from './outro'\nvi.mock(import('./outro'))\nit('b', async () => {\n  expect(vi.mocked(outro).b).toBe(1)\n  await expect(import('./outro')).resolves.toHaveProperty('b')\n})\n",
  })

  assert.deepEqual(listOf(t, {}, files('')).list, [])
  const { list, output } = listOf(t, {}, files('export const LIMITE_ANTIGO = 50\n'))
  assert.ok(list.includes('G10 api/src/limites.ts'), output)
})

test('acusa o nome entre aspas que ninguém importa e aceita o importado', (t) => {
  const source = "const a = 1\nexport { a, a as 'outro nome' }"
  const { list, output } = listOf(t, {
    sobra: [source, "import { a } from 'MODULO'\nconsole.log(a)"],
    usado: [source, "import { a, 'outro nome' as b } from 'MODULO'\nconsole.log(a, b)"],
    'usado-por-indice': [source, "import * as m from 'MODULO'\nconsole.log(m.a, m['outro nome'])"],
  })

  assert.deepEqual(list, inBothParts(['sobra']), output)
})

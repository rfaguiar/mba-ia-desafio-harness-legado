import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProject } from './project.mjs'

// A configuração real de integração tem um bloco vazio, que o lint acusa.
const CLEAN = { 'api/vitest.integration.config.mts': 'export default {}\n' }

/** Cada chave é um arquivo com uma só forma de violação; a lista precisa ter uma linha por arquivo. */
function assertEachIsReported(t, rule, files, extras = {}) {
  const project = createProject({ ...CLEAN, ...files, ...extras })
  t.after(project.remove)

  const { code, list, output } = project.gates(rule)

  assert.equal(code, 1, output)
  assert.deepEqual(list, Object.keys(files).map((file) => `${rule} ${file}`).sort())
}

test('acusa any e itens sem uso em cada forma', (t) => {
  assertEachIsReported(t, 'G2', {
    'api/src/any-parametro.ts': 'export function f(a: any) { return a }\n',
    'api/src/any-variavel.ts': 'export const a: any = 1\n',
    'api/src/any-retorno.ts': 'export function f(): any { return 1 }\n',
    'api/src/any-generico.ts': 'export const a: Record<string, any> = {}\n',
    'api/src/any-array.ts': 'export const a: any[] = []\n',
    'web/src/any-conversao.ts': 'export const a = 1 as any\n',
    'api/src/sem-uso-variavel.ts': 'export function f() { const a = 1 }\n',
    'api/src/sem-uso-parametro.ts': 'export function f(a: number, b: number) { return b }\n',
    'web/src/sem-uso-import.tsx': "import type { Stats } from 'node:fs'\nexport {}\n",
    'api/src/sem-uso-catch.ts': 'export function f() { try { f() } catch (err) { return 1 } }\n',
    'web/src/sem-uso.js': 'const a = 1\nexport {}\n',
    'api/src/sem-uso.mts': 'const a = 1\nexport {}\n',
    'api/sem-uso.cjs': 'const a = 1\n',
  })
})

test('não deixa comentário esconder violação', (t) => {
  assertEachIsReported(t, 'G2', {
    'api/src/oculto-arquivo.ts': '/* eslint-disable */\nexport function f(a: any) { return a }\n',
    'api/src/oculto-linha.ts': '// eslint-disable-next-line\nexport const a: any = 1\n',
    'api/src/so-comentario.ts': '// eslint-disable-next-line\nexport const a = 1\n',
    'web/src/ignora.ts': "// @ts-ignore\nexport const a: number = 'dez'\n",
    'web/src/espera.ts': "// @ts-expect-error motivo longo o bastante\nexport const a: number = 'dez'\n",
    'web/src/sem-checagem.ts': "// @ts-nocheck\nexport const a: number = 'dez'\n",
    'api/src/sem-checagem.js': "// @ts-nocheck\nexport const a = 'dez'\n",
  })
})

test('não aceita arquivo de supressões', (t) => {
  const suppressed = { 'api/src/antigo.ts': { '@typescript-eslint/no-explicit-any': { count: 1 } } }
  assertEachIsReported(t, 'G2', {
    'api/src/antigo.ts': 'export const a: any = 1\n',
  }, { 'eslint-suppressions.json': JSON.stringify(suppressed) })
})

test('proíbe o caminho calculado que as ferramentas não enxergam', (t) => {
  assertEachIsReported(t, 'G2', {
    'api/src/dinamico.ts': "export const f = (nome: string) => import('./' + nome)\n",
    'api/src/modelo.ts': 'export const f = (nome: string) => import(`./${nome}`)\n',
    'web/src/dinamico.ts': 'export const f = (nome: string) => import(nome)\n',
    'api/src/exige.js': "const nome = 'x'\nexport const f = () => require(nome)\n",
    'api/src/cria.ts': "import { createRequire } from 'node:module'\nexport const f = createRequire(__filename)\n",
    'api/src/cria-membro.ts': "import module from 'node:module'\nexport const f = module.createRequire(__filename)\n",
  })
})

test('acusa leitura de ambiente em cada forma', (t) => {
  assertEachIsReported(t, 'G5', {
    'api/src/ponto.ts': 'export const a = process.env.AI_MODE\n',
    'api/src/colchete.ts': "export const a = process['env'].AI_MODE\n",
    'api/src/opcional.ts': 'export const a = process?.env\n',
    'api/src/chave.ts': "const chave = 'env'\nexport const a = process[chave]\n",
    'api/src/desestrutura.ts': 'const { env } = process\nexport const a = env\n',
    'api/src/desestrutura-nome.ts': 'const { env: ambiente } = process\nexport const a = ambiente\n',
    'api/src/desestrutura-depois.ts': 'let env\n;({ env } = process)\nexport const a = env\n',
    'api/src/desestrutura-parametro.ts': 'export const f = ({ env }: NodeJS.Process) => env\n',
    'api/src/desestrutura-aninhada.ts': 'const { process: { env } } = globalThis\nexport const a = env\n',
    'api/src/importa.ts': "import { env } from 'node:process'\nexport const a = env\n",
    'api/src/importa-nome.ts': "import { env as ambiente } from 'process'\nexport const a = ambiente\n",
    'api/src/reexporta.ts': "export { env } from 'node:process'\n",
    'api/src/modulo.ts': "import * as processo from 'node:process'\nexport const a = processo.env\n",
    'api/src/modulo-padrao.ts': "import processo from 'node:process'\nexport const a = processo.env\n",
    'api/src/global.ts': 'export const a = globalThis.process.env\n',
    'api/src/apelido.ts': 'const p = process\nexport const a = p.env\n',
    'api/src/conversao.ts': 'export const a = (process as any).env\n',
    'api/src/conversao-apelido.ts': 'const p = process\nexport const a = (p as unknown as { env: object }).env\n',
    'api/src/nao-nulo.ts': 'export const a = process!.env\n',
    'api/src/solto.js': 'export const a = process.env.AI_MODE\n',
    'api/src/teste.test.ts': 'export const a = process.env.AI_MODE\n',
    'web/src/ponto.ts': 'export const a = import.meta.env.VITE_API_URL\n',
    'web/src/colchete.ts': "export const a = import.meta['env']\n",
    'web/src/desestrutura.ts': 'const { env } = import.meta\nexport const a = env\n',
    'web/src/apelido.ts': 'const meta = import.meta\nexport const a = meta.env\n',
    'web/src/Tela.tsx': 'export const a = (import.meta as any).env\n',
  })
})

test('aceita a leitura em config e o uso do valor fora dela', (t) => {
  const project = createProject({
    ...CLEAN,
    'api/src/config/env.ts': 'export const env = process.env\n',
    'web/src/config/env.ts': 'export const env = import.meta.env\n',
    'api/src/usa.ts': "import { env } from './config/env'\nexport const modo = env.AI_MODE\n",
    'web/src/usa.ts': "import { env } from './config/env'\nexport const url = env.VITE_API_URL\n",
    'api/src/outro.ts': 'const process = { env: 1 }\nexport const a = process.env\n',
    'api/src/objeto.ts': 'export const f = (config: { env: string }) => config.env\n',
    'api/prisma/fora-de-src.ts': 'export const a = process.env.AI_MODE\n',
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G5')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('lê o ambiente também nos arquivos que o include do compilador deixa de fora', (t) => {
  const read = 'export const a = process.env.AI_MODE\n'
  const planted = { 'api/src/.oculto/a.ts': read, 'api/src/.b.ts': read, 'api/src/par.js': read }
  const project = createProject({ ...CLEAN, ...planted, 'api/src/par.ts': 'export {}\n' })
  t.after(project.remove)

  const { list } = project.gates('G2', 'G5')

  assert.deepEqual(list, Object.keys(planted).map((file) => `G5 ${file}`).sort())
})

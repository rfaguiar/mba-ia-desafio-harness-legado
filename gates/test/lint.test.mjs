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

test('não toma new.target por import.meta', (t) => {
  const own = (read) => `export class Conta {\n  static env = 1\n  valor: unknown\n  constructor() {\n    ${read}\n  }\n}\n`
  const project = createProject({
    ...CLEAN,
    'api/src/ponto.ts': own('this.valor = new.target.env'),
    'web/src/ponto.ts': own('this.valor = new.target.env'),
    'web/src/desestrutura.ts': own('const { env } = new.target\n    this.valor = env'),
    'web/src/refletido.ts': own("this.valor = Reflect.get(new.target, 'env')"),
    'web/src/meta.ts': own('this.valor = import.meta.env'),
  })
  t.after(project.remove)

  const { list, output } = project.gates('G5')

  assert.deepEqual(list, ['G5 web/src/meta.ts'], output)
})

test('lê o ambiente também nos arquivos que o include do compilador deixa de fora', (t) => {
  const read = 'export const a = process.env.AI_MODE\n'
  const planted = { 'api/src/.oculto/a.ts': read, 'api/src/.b.ts': read, 'api/src/par.js': read }
  const project = createProject({ ...CLEAN, ...planted, 'api/src/par.ts': 'export {}\n' })
  t.after(project.remove)

  const { list } = project.gates('G2', 'G5')

  assert.deepEqual(list, Object.keys(planted).map((file) => `G5 ${file}`).sort())
})

test('acusa o ambiente obtido por qualquer via que alcance process ou import.meta', (t) => {
  assertEachIsReported(t, 'G5', {
    'api/src/exige.ts': "export const a = require('process').env\n",
    'api/src/exige-desestrutura.ts': "const { env } = require('node:process')\nexport const a = env\n",
    'api/src/exige-apelido.js': "const p = require('process')\nexport const a = p.env\n",
    'api/src/exige-modulo.ts': "export const a = module.require('process').env\n",
    'api/src/importa-dinamico.ts': "export const f = async () => (await import('node:process')).env\n",
    'api/src/importa-entao.ts': "export const f = () => import('process').then((m) => m.env)\n",
    'api/src/resto.ts': 'const { ...tudo } = process\nexport const a = tudo.env\n',
    'api/src/refletido.ts': "export const a = Reflect.get(process, 'env')\n",
    'api/src/refletido-global.ts': "export const a = Reflect.get(globalThis, 'process')\n",
    'api/src/refletido-tipo.ts': "export const f = (p: NodeJS.Process) => Reflect.get(p, 'env')\n",
    'api/src/entradas.ts': "export const a = Object.entries(process).find(([k]) => k === 'env')\n",
    'api/src/espalhado.ts': 'export const a = { ...process }\n',
    'api/src/chave-dinamica.ts': 'export const f = (k: string) => (process as unknown as Record<string, unknown>)[k]\n',
    'api/src/modulo-refletido.ts': "import p from 'node:process'\nexport const a = Reflect.get(p, 'env')\n",
    'api/src/modulo-valores.ts': "import * as p from 'process'\nexport const a = Object.values(p)\n",
    'api/src/reexporta-padrao.ts': "export { default as p } from 'node:process'\n",
    'api/src/exporta.ts': 'export default process\n',
    'web/src/refletido.ts': "export const a = Reflect.get(import.meta, 'env')\n",
    'web/src/resto.ts': 'const { ...tudo } = import.meta\nexport const a = tudo\n',
    'web/src/valores.ts': 'export const a = Object.values(import.meta)\n',
  })
})

test('aceita o uso de process e import.meta que não entrega o ambiente', (t) => {
  const project = createProject({
    ...CLEAN,
    'api/src/uso.ts': [
      "import { cwd } from 'node:process'",
      "process.on('SIGINT', () => process.exit(0))",
      "if (typeof process !== 'undefined') process.stdout.write(process.cwd() + cwd())",
      'const { argv, pid } = process',
      'export const a = [argv, pid, process && process.pid]',
      "export const f = async () => (await import('node:process')).cwd()",
      "export const g = () => require('node:process').cwd()",
      '',
    ].join('\n'),
    'web/src/uso.ts': "export const a = new URL('./x.svg', import.meta.url)\nif (import.meta.hot) import.meta.hot.accept()\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G5')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('proíbe o require usado por outra via', (t) => {
  assertEachIsReported(t, 'G2', {
    'api/src/modulo.js': "export const a = module.require('./x')\n",
    'api/src/apelido.js': 'export const pedir = require\n',
    'api/src/call.js': "export const a = require.call(null, './x')\n",
    'api/src/aplica.js': "export const a = require.apply(null, ['./x'])\n",
    'api/src/liga.js': "export const a = require.bind(null)\n",
    'api/src/argumento.js': "export const f = (g) => g(require)\n",
    'api/src/principal.js': "export const a = require.main.require('./x')\n",
    'web/src/sequencia.js': "export const a = (0, require)('./x')\n",
  })
})

test('acusa any escrito em JSDoc no JavaScript', (t) => {
  assertEachIsReported(t, 'G2', {
    'api/src/tipo.js': '/** @type {any} */\nexport let a\n',
    'api/src/parametro.js': '/** @param {Array<any>} a */\nexport const f = (a) => a\n',
    'web/src/asterisco.js': '/** @returns {*} */\nexport const f = () => 1\n',
    'web/src/definicao.jsx': '/** @typedef {{ a: any }} Coisa */\nexport const a = 1\n',
    'api/solto.mjs': "/** @type {?} */\nexport const a = 1\n",
  })
})

test('acusa fetch e XMLHttpRequest globais em cada forma: G13', (t) => {
  assertEachIsReported(t, 'G13', {
    'web/src/pages/Direto.tsx': "export const a = () => fetch('/x')\n",
    'web/src/pages/Painel.tsx': "export const a = () => window.fetch('/x')\n",
    'web/src/pages/Global.ts': "export const a = () => globalThis.fetch('/x')\n",
    'web/src/pages/Proprio.ts': "export const a = () => self.fetch('/x')\n",
    'web/src/pages/Colchete.ts': "export const a = () => window['fetch']('/x')\n",
    'web/src/pages/ColcheteModelo.ts': 'export const a = () => globalThis[`fetch`](\'/x\')\n',
    'web/src/components/Busca.tsx': "const buscar = globalThis.fetch\nexport const a = () => buscar('/x')\n",
    'web/src/components/Renomeado.ts': "const { fetch: buscar } = window\nexport const a = () => buscar('/x')\n",
    'web/src/components/Abreviado.ts': "const { fetch } = globalThis\nexport const a = () => fetch('/x')\n",
    'web/src/components/AspasSimples.ts': "const { 'fetch': buscar } = window\nexport const a = () => buscar('/x')\n",
    'web/src/components/AspasDuplas.ts': 'const { "fetch": buscar } = globalThis\nexport const a = () => buscar(\'/x\')\n',
    'web/src/utils/aspasSimples.ts': "const { 'XMLHttpRequest': Pedido } = self\nexport const a = () => new Pedido()\n",
    'web/src/utils/aspasDuplas.ts': 'const { "XMLHttpRequest": Pedido } = window\nexport const a = () => new Pedido()\n',
    'web/src/components/ChaveModelo.ts': 'const { [`fetch`]: buscar } = window\nexport const a = () => buscar(\'/x\')\n',
    'web/src/utils/chaveModelo.ts': 'const { [`XMLHttpRequest`]: Pedido } = globalThis\nexport const a = () => new Pedido()\n',
    'web/src/pages/ChaveConstante.ts': "const metodo = 'fetch'\nexport const a = () => window[metodo]('/x')\n",
    'web/src/pages/ChaveConstanteGlobal.ts': "const metodo = 'fetch'\nexport const a = () => globalThis[metodo]('/x')\n",
    'web/src/utils/chaveConstante.ts':
      "const chave = 'XMLHttpRequest'\nconst { [chave]: Pedido } = window\nexport const a = () => new Pedido()\n",
    'web/src/utils/chaveConstanteGlobal.ts':
      "const chave = 'XMLHttpRequest'\nconst { [chave]: Pedido } = globalThis\nexport const a = () => new Pedido()\n",
    'web/src/utils/envio.ts': 'export const a = () => new XMLHttpRequest()\n',
    'web/src/utils/janela.ts': 'export const a = () => new window.XMLHttpRequest()\n',
    'web/src/utils/guardado.ts': 'const Pedido = XMLHttpRequest\nexport const a = () => new Pedido()\n',
    'web/src/utils/tipo.ts': 'export type A = XMLHttpRequest\n',
    'web/src/main.test.ts': "export const a = () => fetch('/x')\n",
  })
})

test('não confunde nome local ou função da API com o global: G13', (t) => {
  const project = createProject({
    ...CLEAN,
    'web/src/api/tickets.ts': 'export const fetchTickets = () => 1\nexport const listTickets = () => 2\n',
    'web/src/pages/Lista.tsx':
      "import { fetchTickets, listTickets } from '../api/tickets'\nfunction fetch() { return 1 }\nexport const a = () => fetch() + fetchTickets() + listTickets()\n",
    'web/src/pages/Variavel.ts': 'const axios = { get: () => 1 }\nexport const a = () => axios.get()\n',
    'web/src/pages/Parametro.ts': 'export const a = (fetch: () => number) => fetch()\n',
    'web/src/pages/Objeto.ts': 'const loja = { fetch: () => 1 }\nexport const a = () => loja.fetch()\n',
    'web/src/pages/ObjetoAspas.ts': "const loja = { fetch: () => 1 }\nconst { 'fetch': buscar } = loja\nexport const a = () => buscar()\n",
    'web/src/pages/Texto.ts': "export const a = 'fetch e XMLHttpRequest'\n",
    'web/src/pages/ObjetoModelo.ts': 'const loja = { fetch: () => 1 }\nconst { [`fetch`]: buscar } = loja\nexport const a = () => buscar()\n',
    'web/src/pages/ObjetoChave.ts':
      "const k = 'fetch'\nconst loja = { fetch: () => 1 }\nconst { [k]: buscar } = loja\nexport const a = () => loja[k]() + buscar()\n",
    'web/src/pages/ChaveTexto.ts':
      'export const a = (nome: string) => { const { [nome]: valor } = window; return [valor, window[nome]] }\n',
    'web/src/pages/Interpolado.ts':
      "const sufixo: string = 'Lento'\nconst { [`fetch${sufixo}`]: buscar } = window\nexport const a = () => [buscar, window[`fetch${sufixo}`]]\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G13')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('não confunde o fetch de um objeto tipado por pacote instalado com o global: G13', (t) => {
  const project = createProject({
    ...CLEAN,
    'node_modules/cliente-rede/package.json': '{ "name": "cliente-rede", "types": "index.d.ts" }\n',
    'node_modules/cliente-rede/index.d.ts':
      'export declare const cliente: { fetch(url: string): number; XMLHttpRequest: number }\n',
    'web/src/pages/Pacote.ts':
      "import { cliente } from 'cliente-rede'\nexport const a = () => cliente.fetch('/x') + cliente['fetch']('/y') + cliente.XMLHttpRequest\n",
    'web/src/pages/Desestruturado.ts': "import { cliente } from 'cliente-rede'\nconst { fetch } = cliente\nexport const a = () => fetch('/x')\n",
    'web/src/pages/Aspas.ts':
      "import { cliente } from 'cliente-rede'\nconst { 'fetch': buscar, \"XMLHttpRequest\": Pedido } = cliente\nexport const a = () => buscar('/x') + Pedido\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G13')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('aceita a rede em web/src/api/ e fora do front: G13', (t) => {
  const project = createProject({
    ...CLEAN,
    'web/src/api/saude.ts': "export const a = () => fetch('/x')\nexport const b = () => new XMLHttpRequest()\n",
    'web/src/api/sub/janela.ts': "export const a = () => window.fetch('/x')\n",
    'api/src/services/externo.ts': "export const a = () => fetch('http://x')\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G13')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProject } from './project.mjs'

const FORMS = {
  importacao: (path) => `import x from '${path}'\nexport default x\n`,
  'so-tipo': (path) => `import type { X } from '${path}'\nexport type A = X\n`,
  'tipo-interno': (path) => `import { type X } from '${path}'\nexport type A = X\n`,
  efeito: (path) => `import '${path}'\n`,
  reexporta: (path) => `export { X } from '${path}'\n`,
  'reexporta-tudo': (path) => `export * from '${path}'\n`,
  'reexporta-tipo': (path) => `export type { X } from '${path}'\n`,
  dinamico: (path) => `export const a = import('${path}')\n`,
  'dinamico-modelo': (path) => `export const a = import(\`${path}\`)\n`,
  exige: (path) => `export const a = require('${path}')\n`,
  'importa-igual': (path) => `import x = require('${path}')\nexport default x\n`,
  'tipo-importado': (path) => `export type A = import('${path}').X\n`,
  'typeof-importado': (path) => `export type A = typeof import('${path}')\n`,
  'exige-entre-parenteses': (path) => `export const a = (require)('${path}')\n`,
  'exige-resolvido': (path) => `export const a = require(require.resolve('${path}'))\n`,
  'exige-emendado': (path) => `export const a = require('${path.slice(0, 4)}' + '${path.slice(4)}')\n`,
  'dinamico-emendado': (path) => `export const a = import('${path.slice(0, 4)}' + \`${path.slice(4)}\`)\n`,
  'dinamico-por-constante': (path) => `const alvo = '${path}'\nexport const a = import(alvo)\n`,
}

const TARGETS = {
  'api/src/estilo-api.css': '.api {}\n',
  'api/src/repositories/dados.ts': 'export class X {}\n',
  'api/src/http/erro.ts': 'export class X {}\n',
  'api/src/domain/papel.ts': 'export class X {}\n',
}

/** Um arquivo por forma de import do caminho, na pasta dada. */
function everyForm(folder, name, path) {
  const files = Object.entries(FORMS).map(([form, source]) => [`${folder}/${name}-${form}.ts`, source(path)])
  files.push([`${folder}/${name}-jsdoc.js`, `/** @type {import('${path}').X} */\nexport let a\n`])
  return Object.fromEntries(files)
}

function assertForbidden(t, rule, planted) {
  const project = createProject({ ...TARGETS, ...planted })
  t.after(project.remove)

  const { code, list, output } = project.gates(rule)

  assert.equal(code, 1, output)
  assert.deepEqual(list, Object.keys(planted).map((file) => `${rule} ${file}`).sort())
}

test('acusa import proibido em cada forma: G4', (t) => {
  assertForbidden(t, 'G4', {
    ...everyForm('api/src/http', 'repositorio', '../repositories/dados'),
    ...everyForm('api/src/http', 'prisma', '@prisma/client'),
    'api/src/http/routes/sub.ts': "import '@prisma/client/runtime/library'\n",
    'api/src/http/gerado.ts': "import '.prisma/client'\n",
    'api/src/http/camada.test.ts': "import '../repositories/dados'\n",
    'api/src/http/.oculto/dentro.ts': "import '@prisma/client'\n",
    'api/src/http/interpolado.ts': 'export const a = (nome: string) => import(`../repositories/${nome}`)\n',
  })
})

test('acusa import proibido em cada forma: G6', (t) => {
  assertForbidden(t, 'G6', {
    ...everyForm('api/src/services', 'express', 'express'),
    ...everyForm('api/src/services', 'multer', 'multer'),
    ...everyForm('api/src/services', 'camada', '../http/erro'),
    'api/src/services/tipos-express.ts': "import type { Request } from 'express-serve-static-core'\nexport type A = Request\n",
    'api/src/services/camada.test.ts': "import '../http/erro'\n",
  })
})

test('acusa import proibido em cada forma: G7', (t) => {
  assertForbidden(t, 'G7', {
    ...everyForm('api/src/jobs', 'pacote', 'openai'),
    'api/src/services/sub.ts': "import 'openai/error'\n",
    'api/prisma/apoio.ts': "import 'openai'\n",
    'web/src/no-front.ts': "import 'openai'\n",
  })
})

test('acusa import proibido em cada forma: G8', (t) => {
  assertForbidden(t, 'G8', {
    ...everyForm('web/src/utils', 'papel', '../../../api/src/domain/papel'),
    'web/src/referencia.ts': '/// <reference path="../../api/src/domain/papel.ts" />\nexport {}\n',
    'web/src/sufixo.ts': "import texto from '../../api/src/domain/papel.ts?raw'\nexport default texto\n",
    'web/src/manifesto.ts': "import pacote from '../../api/package.json'\nexport default pacote\n",
    'web/apoio.ts': "import '../api/src/domain/papel'\n",
  })
})

test('acusa o Prisma fora de repositories/ em cada forma: G12', (t) => {
  const load = (call) => `import { vi } from 'vitest'\nexport const a = vi.${call}('@prisma/client')\n`
  assertForbidden(t, 'G12', {
    ...everyForm('api/src/services', 'prisma', '@prisma/client'),
    'api/src/jobs/gerado.ts': "import '.prisma/client'\n",
    'api/src/jobs/subcaminho.ts': "import '@prisma/client/runtime/library'\n",
    'api/src/integrations/reexporta.ts': "export type { Prisma } from '@prisma/client'\n",
    'api/src/composition/banco.ts': "export type Cliente = typeof import('@prisma/client')\n",
    'api/src/services/contagem.test.ts': load('importActual'),
    'api/src/services/automatico.test.ts': load('importMock'),
    'api/src/services/original.test.ts':
      "import { vi } from 'vitest'\nvi.mock('@prisma/client', async (importOriginal) => ({ ...(await importOriginal<object>()) }))\n",
    'api/src/services/emendado.ts': "const base = '@prisma'\nexport const a = import(`${base}/client`)\n",
  })
})

test('aceita o Prisma em repositories/ e o cliente compartilhado fora dela', (t) => {
  const project = createProject({
    'api/src/repositories/prisma.ts': "import { PrismaClient } from '@prisma/client'\nexport const prisma = new PrismaClient()\n",
    'api/src/repositories/consulta-extra.ts': "import { Prisma } from '@prisma/client'\nexport const a = Prisma\n",
    'api/src/services/saude.ts': "import { prisma } from '../repositories/prisma'\nexport const a = prisma\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G12')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('acusa import de domain/ para fora em cada forma: G14', (t) => {
  assertForbidden(t, 'G14', {
    ...everyForm('api/src/domain', 'repositorio', '../repositories/dados'),
    ...everyForm('api/src/domain', 'pacote', 'zod'),
    ...everyForm('api/src/domain', 'node', 'node:crypto'),
    'api/src/domain/sem-prefixo.ts': "import { randomUUID } from 'crypto'\nexport const a = randomUUID\n",
    'api/src/domain/nao-instalado.ts': "import x from 'pacote-que-nao-existe'\nexport default x\n",
    'api/src/domain/referencia.ts': '/// <reference path="../repositories/dados.ts" />\nexport {}\n',
    'api/src/domain/referencia-tipos.ts': '/// <reference types="node" />\nexport {}\n',
    'api/src/domain/sub/fundo.ts': "import '../../config/env'\n",
    'api/src/domain/papel.test.ts': "import { it } from 'vitest'\nit('roda', () => {})\n",
    'api/src/domain/emendado.ts': "const base = '../repositories'\nexport const a = import(`${base}/dados`)\n",
    'api/src/domain/carga.ts': "export type Ambiente = typeof import('../config/env')\n",
  })
})

test('acusa o teste em domain/ que importa vitest: G14', (t) => {
  assertForbidden(t, 'G14', { 'api/src/domain/regra.test.ts': "import { expect, it } from 'vitest'\nit('soma', () => expect(1).toBe(1))\n" })
})

test('aceita import entre arquivos de domain/', (t) => {
  const project = createProject({
    ...TARGETS,
    'api/src/domain/errors.ts': 'export class E {}\n',
    'api/src/domain/sub/item.ts': "import { X } from '../papel'\nexport const a = X\n",
    'api/src/domain/resumo.ts': "import { X } from './papel'\nimport type { E } from './errors'\nexport type R = E\nexport const a = X\n",
    'api/src/services/usa.ts': "import { X } from '../domain/papel'\nexport const a = X\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G14')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('acusa axios fora de web/src/api/, mesmo sem o pacote instalado: G13', (t) => {
  assertForbidden(t, 'G13', {
    ...everyForm('web/src/pages', 'axios', 'axios'),
    'web/src/hooks/useDados.ts': "import type { AxiosInstance } from 'axios'\nexport type A = AxiosInstance\n",
    'web/src/utils/subcaminho.ts': "import 'axios/unsafe/core/buildFullPath'\n",
    'web/src/main.test.ts': "import axios from 'axios'\nexport default axios\n",
  })
})

test('aceita axios em web/src/api/', (t) => {
  const project = createProject({ 'web/src/api/cliente.ts': "import axios from 'axios'\nexport default axios\n" })
  t.after(project.remove)

  const { code, list, output } = project.gates('G13')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('aceita import permitido', (t) => {
  const project = createProject({
    ...TARGETS,
    'api/src/integrations/ia.ts': "import OpenAI from 'openai'\nexport default OpenAI\n",
    'api/src/services/dados.ts': "export { X } from '../repositories/dados'\n",
    'api/src/http/rota.ts': "import express from 'express'\nimport './erro'\nexport default express\n",
    'web/src/api/cliente.ts': 'export const a = 1\n',
    'web/src/usa.ts': "export { a } from './api/cliente'\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G4', 'G6', 'G7', 'G8', 'G9')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('cita todos os arquivos do ciclo', (t) => {
  const cycle = {
    'api/src/domain/volta-1.ts': "import './volta-2'\n",
    'api/src/domain/volta-2.ts': "export const a = import('./volta-3')\n",
    'api/src/domain/volta-3.ts': "export * from './volta-1'\n",
    'web/src/par-1.ts': "import type { B } from './par-2'\nexport type A = B\n",
    'web/src/par-2.ts': "import type { A } from './par-1'\nexport type B = A\n",
    'api/src/services/misto-1.ts': "export type { B as A } from './misto-2.mjs'\nexport const a = 1\n",
    'api/src/services/misto-2.mts': "import { a } from './misto-1.js'\nexport type B = typeof a\n",
  }
  const project = createProject({ ...cycle, 'api/src/fora-do-ciclo.ts': "import './domain/volta-1'\n" })
  t.after(project.remove)

  const { code, list, output } = project.gates('G9')

  assert.equal(code, 1, output)
  assert.deepEqual(list, Object.keys(cycle).map((file) => `G9 ${file}`).sort())
})

test('acusa o módulo carregado por require indireto: G4, G6 e G7', (t) => {
  const forms = {
    modulo: (path) => `export const a = module.require('${path}')\n`,
    apelido: (path) => `const pedir = require\nexport const a = pedir('${path}')\n`,
    call: (path) => `export const a = require.call(null, '${path}')\n`,
    apply: (path) => `export const a = require.apply(null, ['${path}'])\n`,
    bind: (path) => `export const a = require.bind(null)('${path}')\n`,
    repassado: (path) => `const usar = (g) => g('${path}')\nexport const a = usar(require)\n`,
    criado: (path) => `import { createRequire } from 'node:module'\nexport const a = createRequire(__filename)('${path}')\n`,
  }
  const plant = (folder, path) =>
    Object.fromEntries(Object.entries(forms).map(([form, source]) => [`${folder}/${form}.js`, source(path)]))

  assertForbidden(t, 'G4', plant('api/src/http', '../repositories/dados'))
  assertForbidden(t, 'G4', plant('api/src/http', '@prisma/client'))
  assertForbidden(t, 'G6', plant('api/src/services', 'express'))
  assertForbidden(t, 'G6', plant('api/src/services', '../http/erro'))
  assertForbidden(t, 'G7', plant('api/src/jobs', 'openai'))
})

// Cada forma de montar o caminho com uma constante do arquivo: PASTA é o começo dele, e FIM, o resto.
const JOINED_FORMS = {
  interpolada: "const base = 'PASTA'\nexport const a = import(`${base}FIM`)\n",
  emendada: "const base = 'PASTA'\nexport const a = require(base + 'FIM')\n",
  'por-outra': "const raiz = 'PASTA'\nconst base = `${raiz}`\nconst alvo = base + 'FIM'\nexport const a = import(alvo)\n",
  'com-conversao': "const base = 'PASTA' as const\nexport const a = import((`${base as string}FIM`) as string)\n",
  'de-objeto': "const RAIZES = { x: { y: 'PASTA' } } as const\nexport const a = import(`${RAIZES.x['y']}FIM`)\n",
  'declarada-depois': "export const a = () => import(`${base}FIM`)\nlet base = 'PASTA'\n",
  'numa-funcao': "const base = './nada'\nexport const a = () => {\n  const base = 'PASTA'\n  return import(`${base}FIM`)\n}\nexport const b = base\n",
  'por-require-indireto': "const base = 'PASTA'\nexport const a = module.require(`${base}FIM`)\n",
  'pelo-vitest': "import { vi } from 'vitest'\nconst base = 'PASTA'\nexport const a = vi.importActual(`${base}FIM`)\n",
}

const JOINED_TARGETS = [
  ['G4', 'api/src/http', '../repositories', '/dados'],
  ['G4', 'api/src/http/prisma', '@prisma', '/client'],
  ['G6', 'api/src/services', '../http', '/erro'],
  ['G6', 'api/src/services/pacote', 'exp', 'ress'],
  ['G7', 'api/src/utils', 'open', 'ai'],
  ['G8', 'web/src', '../..', '/api/src/domain/papel'],
]

test('segue a constante do arquivo no caminho emendado ou interpolado: G4, G6, G7 e G8', (t) => {
  const planted = JOINED_TARGETS.flatMap(([rule, folder, start, end]) =>
    Object.entries(JOINED_FORMS).map(([name, code]) => [rule, `${folder}/${name}.ts`, code.replaceAll('PASTA', start).replaceAll('FIM', end)]),
  )
  const project = createProject({ ...TARGETS, ...Object.fromEntries(planted.map(([, file, code]) => [file, code])) })
  t.after(project.remove)

  const { list, output } = project.gates('G4', 'G6', 'G7', 'G8')

  assert.deepEqual(list, planted.map(([rule, file]) => `${rule} ${file}`).sort(), output)
})

test('não segue a constante que não é a do caminho', (t) => {
  const project = createProject({
    ...TARGETS,
    'api/src/domain/dados.ts': 'export {}\n',
    'api/src/http/sombra.ts': "const base = '../repositories'\nexport const a = () => {\n  const base = '../domain'\n  return import(`${base}/dados`)\n}\nexport const b = base\n",
    'api/src/http/parametro.ts': "const base = '../repositories'\nexport const a = (base: string) => import(`${base}/dados`)\nexport const b = base\n",
    'api/src/http/reatribuida.ts': "let base = '../repositories'\nbase = '../domain'\nexport const a = import(`${base}/dados`)\n",
    'api/src/http/so-texto.ts': "const base = '../repositories'\nexport const a = `${base}/dados`\nexport const b = import('../domain/dados')\n",
    'api/src/http/de-si.ts': "const base: string = base + '../repositories'\nexport const a = import(`${base}/dados`)\n",
    'web/src/rota.ts': "const base = '/api'\nexport const a = fetch(`${base}/src/domain/papel`)\n",
  })
  t.after(project.remove)

  const { list, output } = project.gates('G4', 'G6', 'G7', 'G8')

  assert.deepEqual(list, [], output)
})

test('acusa o vínculo com express e multer que não passa por um import', (t) => {
  assertForbidden(t, 'G6', {
    'api/src/services/amplia.ts': "declare module 'express' { interface Request { a: number } }\nexport {}\n",
    'api/src/services/global.ts': 'export const f = (file: Express.Multer.File) => file\n',
    'api/src/services/pedido.ts': 'export type A = Express.Request\n',
    'api/src/services/referencia.ts': '/// <reference types="multer" />\nexport {}\n',
  })
})

test('acusa o que o front carrega da API por caminho: G8', (t) => {
  assertForbidden(t, 'G8', {
    'web/src/glob.ts': "export const a = import.meta.glob('../../api/src/domain/*.ts', { eager: true })\n",
    'web/src/glob-lista.ts': "export const a = import.meta.glob(['./x/*.ts', '../../api/src/**/*.ts'])\n",
    'web/src/glob-base.ts': "export const a = import.meta.glob('./*.ts', { base: '../../api/src/domain' })\n",
    'web/src/glob-curinga.ts': "export const a = import.meta.glob('../../*/src/domain/*.ts')\n",
    'web/src/glob-raiz.ts': "export const a = import.meta.glob('/../api/src/domain/*.ts')\n",
    'web/src/url.ts': "export const a = new URL('../../api/src/domain/papel.ts', import.meta.url)\n",
    'web/src/url-modelo.ts': 'export const f = (n: string) => new URL(`../../api/src/domain/${n}.ts`, import.meta.url)\n',
    'web/src/url-soma.ts': "export const f = (n: string) => new URL('../../api/src/domain/' + n, import.meta.url)\n",
    'web/src/estilo.css': "@import '../../api/src/estilo-api.css';\n",
    'web/src/fundo.css': '.a { background: url(../../api/src/estilo-api.css); }\n',
    'web/src/estilo.scss': "@use '../../api/src/estilo-api';\n",
    'web/index.html': '<script type="module" src="../api/src/domain/papel.ts"></script>\n',
    'web/vite.config.ts': "export default { resolve: { alias: { '@api': '../api/src' } } }\n",
    'web/tsconfig.json': '{ "compilerOptions": { "paths": { "@api/*": ["../api/src/*"] } } }\n',
  })
})

test('desconta do import.meta.glob o que ele mesmo exclui: G8', (t) => {
  const domain = '../../api/src/domain'
  const planted = {
    'exclui-outro': `import.meta.glob(['../../*/src/domain/*.ts', '!${domain}/outro.ts'])`,
    'exclui-em-outra-chamada': `[import.meta.glob('../../*/src/domain/*.ts'), import.meta.glob(['./*.ts', '!${domain}/*.ts'])]`,
    'exclui-e-importa': `[import.meta.glob(['../../*/src/domain/*.ts', '!${domain}/*.ts']), new URL('${domain}/papel.ts', import.meta.url)]`,
    'com-crase': `import.meta.glob(\`${domain}/*.ts\`)`,
    'curinga-por-apelido': "import.meta.glob('@api/src/domain/pape?.ts')",
    'com-base': "import.meta.glob('./api/src/domain/*.ts', { base: '../..' })",
    // No build, o `**` só alcança a pasta do front, e a API entra no pacote mesmo assim.
    'exclui-em-qualquer-pasta': "import.meta.glob(['../../*/src/domain/*.ts', '!**/api/**'])",
  }
  const accepted = {
    'exclui-a-pasta': `import.meta.glob(['../../*/src/domain/*.ts', '!${domain}/*.ts'])`,
    'exclui-o-arquivo': `import.meta.glob([\`../../*/src/domain/*.ts\`, \`!${domain}/papel.ts\`])`,
    'exclui-por-apelido': "import.meta.glob(['../../*/src/domain/*.ts', '!@api/src/domain/*.ts'])",
    'exclui-com-base': "import.meta.glob(['./*/src/domain/*.ts', '!./api/**'], { base: '../..' })",
    'exclui-antes': `import.meta.glob(['!${domain}/**', '../../*/src/domain/*.ts'])`,
  }
  const files = Object.entries({ ...planted, ...accepted }).map(([name, code]) => [`web/src/${name}.ts`, `export const a = ${code}\n`])
  const project = createProject({
    ...TARGETS,
    ...Object.fromEntries(files),
    'web/tsconfig.json': JSON.stringify({ compilerOptions: { paths: { '@api/*': ['../api/*'] } } }),
  })
  t.after(project.remove)

  const { list, output } = project.gates('G8')

  assert.deepEqual(list.filter((line) => !line.endsWith('.json')), Object.keys(planted).map((name) => `G8 web/src/${name}.ts`).sort(), output)
})

test('lê o padrão do import.meta.glob com a gramática do build do Vite: G8', (t) => {
  const glob = (...patterns) => `import.meta.glob(${JSON.stringify(patterns)})`
  const domain = '../../api/src/domain'
  const planted = {
    'classe': glob(`${domain}/[a-z]apel.ts`),
    'classe-negada': glob(`${domain}/[!x]apel.ts`),
    'chaves-aninhadas': glob('../../{web,{api,outra}}/src/domain/pa{pel,}.ts'),
    'chaves-com-curinga': glob(`${domain}/{nada,p*}.ts`),
    'escape': glob(`${domain}/\\papel.ts`),
    'exclui-outra-classe': glob(`${domain}/*.ts`, `!${domain}/[a-o]*.ts`),
    // O Vite não lê extglob, e a exclusão não exclui nada.
    'exclui-com-extglob': glob(`${domain}/*.ts`, `!${domain}/@(papel|outro).ts`),
    'sem-caixa': "import.meta.glob('../../api/src/domain/PAPEL.ts', { caseSensitive: false })",
  }
  const accepted = {
    'classe-de-outros': glob(`${domain}/[a-o]apel.ts`),
    'exclui-a-classe': glob(`${domain}/*.ts`, `!${domain}/[a-z]*.ts`),
    'exclui-por-chaves': glob(`${domain}/*.ts`, `!${domain}/{papel,o*}.ts`),
    'com-extglob': glob(`${domain}/+(papel).ts`),
    'com-caixa': glob(`${domain}/PAPEL.ts`),
    '[id]/relativo': glob('./*.ts'),
  }
  const files = Object.entries({ ...planted, ...accepted }).map(([name, code]) => [`web/src/${name}.ts`, `export const a = ${code}\n`])
  const project = createProject({ ...TARGETS, 'api/src/domain/papel.ts': 'export {}\n', ...Object.fromEntries(files) })
  t.after(project.remove)

  const { list, output } = project.gates('G8')

  assert.deepEqual(list, Object.keys(planted).map((name) => `G8 web/src/${name}.ts`).sort(), output)
})

test('aceita no front o caminho que não alcança a API', (t) => {
  const project = createProject({
    ...TARGETS,
    'web/src/api/cliente.ts': 'export const a = 1\n',
    'web/src/pages/usa.ts': [
      "import { a } from '../api/cliente'",
      "export const rotas = ['/api/tickets', 'api/src', '../../api/tickets']",
      'export const f = (base: string) => `${base}/api/tickets`',
      "export const g = [import.meta.glob('../**/*.ts'), new URL('../api/', import.meta.url), a]",
      '',
    ].join('\n'),
    'api/src/http/rota.ts': "export const arquivo = '../repositories/dados'\n",
    'api/src/services/entrega.ts': "export const modalidade = 'express'\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G4', 'G6', 'G7', 'G8')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

test('lê a folha de estilo sem os comentários e com os textos inteiros: G8', (t) => {
  const target = '../../api/src/estilo-api.css'
  const project = createProject({
    ...TARGETS,
    'web/src/comentada.css': `/* url(${target}) */\n`,
    'web/src/comentada.scss': `// @use '${target}';\n`,
    'web/src/parcial.scss': "@use '../../api/src/tema';\n",
    'web/src/pasta.scss': "@forward '../../api/src/temas';\n",
    'api/src/_tema.scss': '\n',
    'api/src/temas/_index.scss': '\n',
    'web/src/usada.scss': `.a { content: "/*"; background: url(${target}); }\n/* fim */\n`,
  })
  t.after(project.remove)

  const { list, output } = project.gates('G8')

  assert.deepEqual(list, ['G8 web/src/parcial.scss', 'G8 web/src/pasta.scss', 'G8 web/src/usada.scss'], output)
})

test('segue o apelido de caminho do tsconfig da API', (t) => {
  const project = createProject({ ...TARGETS, 'api/src/http/apelido.ts': "import '@repos/dados'\n" })
  t.after(project.remove)
  const paths = { '@repos/*': ['src/repositories/*'] }
  project.write('api/tsconfig.json', JSON.stringify({ compilerOptions: { baseUrl: '.', paths }, include: ['src'] }))

  const { list } = project.gates('G4')

  assert.deepEqual(list, ['G4 api/src/http/apelido.ts'])
})

const json = (value) => `${JSON.stringify(value)}\n`
const sorted = (lines) => [...lines].sort()

test('segue o apelido do Vite em cada forma: G8 e G9', (t) => {
  const inApi = "fileURLToPath(new URL('../api/src/domain', import.meta.url))"
  const project = createProject({
    ...TARGETS,
    'web/vite.config.ts': [
      "import { fileURLToPath, URL } from 'node:url'",
      'export default ({ command }: { command: string }) => ({',
      '  resolve: { alias: [',
      `    { find: /^#dom\\/(.*)$/, replacement: ${inApi} + '/$1' },`,
      `    { find: 'dominio', replacement: ${inApi} },`,
      `    ...(command === 'build' ? [{ find: 'so-no-build', replacement: ${inApi} }] : []),`,
      "    { find: '@', replacement: '/src' },",
      '  ] },',
      '})',
      '',
    ].join('\n'),
    'web/src/regex.ts': "import { X } from '#dom/papel'\nexport const a = X\n",
    'web/src/prefixo.ts': "import type { X } from 'dominio/papel'\nexport type A = X\n",
    'web/src/no-build.ts': "export * from 'so-no-build/papel'\n",
    'web/src/utils/ca.ts': "import { b } from '@/utils/cb'\nexport const a = (): number => b()\n",
    'web/src/utils/cb.ts': "import { a } from '@/utils/ca'\nexport const b = (): number => a()\n",
  })
  t.after(project.remove)

  const { list, output } = project.gates('G8', 'G9')

  const reaching = ['web/src/no-build.ts', 'web/src/prefixo.ts', 'web/src/regex.ts', 'web/vite.config.ts']
  const expected = [...reaching.map((file) => `G8 ${file}`), 'G9 web/src/utils/ca.ts', 'G9 web/src/utils/cb.ts']
  assert.deepEqual(list, expected, output)
})

test('segue o apelido do tsconfig do front, com extends e references: G8 e G9', (t) => {
  const importers = {
    'web/src/valor.ts': "import { X } from '~/api/src/domain/papel'\nexport const a = X\n",
    'web/src/tipo.ts': "import type { X } from '~/api/src/domain/papel'\nexport type A = X\n",
    'web/src/curto.ts': "export type { X } from '@dom/papel'\n",
    'web/src/dinamico.ts': "export const a = import('@dom/papel')\n",
    'web/src/jsdoc.js': "/** @type {import('@dom/papel').X} */\nexport let a\n",
    'web/src/sem-paths.ts': "export * from 'api/src/domain/papel'\n",
  }
  const project = createProject({
    ...TARGETS,
    'web/tsconfig.json': json({ extends: './base.json', files: [], references: [{ path: './tsconfig.app.json' }] }),
    'web/base.json': json({ compilerOptions: { paths: { '~/*': ['../*'] } } }),
    'web/tsconfig.app.json': json({ compilerOptions: { baseUrl: '..', paths: { '@dom/*': ['api/src/domain/*'] } } }),
    ...importers,
    'web/src/volta-1.ts': "import 'web/src/volta-2'\n",
    'web/src/volta-2.ts': "import '~/web/src/volta-1'\n",
  })
  t.after(project.remove)

  const { list, output } = project.gates('G8', 'G9')

  const expected = [...Object.keys(importers).map((file) => `G8 ${file}`), 'G9 web/src/volta-1.ts', 'G9 web/src/volta-2.ts']
  assert.deepEqual(list.filter((line) => !line.endsWith('.json')), sorted(expected), output)
})

test('segue o apelido do Vite da API: G4, G6, G7 e G9', (t) => {
  const project = createProject({
    ...TARGETS,
    'api/vitest.config.mts': [
      "import { fileURLToPath } from 'node:url'",
      "const src = fileURLToPath(new URL('./src', import.meta.url))",
      "export default { resolve: { alias: { '@': src } }, test: { alias: [{ find: 'ia', replacement: 'openai' }] } }",
      '',
    ].join('\n'),
    'api/src/http/usa.ts': "import '@/repositories/dados'\n",
    'api/src/services/usa.ts': "import '@/http/erro'\n",
    'api/src/jobs/usa.ts': "import 'ia'\n",
    'api/src/domain/um.ts': "import '@/domain/dois'\n",
    'api/src/domain/dois.ts': "export * from '@/domain/um'\n",
    'api/src/http/indireto.js': "export const a = module.require('@/repositories/dados')\n",
  })
  t.after(project.remove)

  const { list, output } = project.gates('G4', 'G6', 'G7', 'G9')

  const expected = [
    'G4 api/src/http/indireto.js',
    'G4 api/src/http/usa.ts',
    'G6 api/src/services/usa.ts',
    'G7 api/src/jobs/usa.ts',
    'G9 api/src/domain/dois.ts',
    'G9 api/src/domain/um.ts',
  ]
  assert.deepEqual(list, expected, output)
})

/** Um apelido que leva a um arquivo no servidor e a outro no build. */
const perCommand = (served, built) =>
  `export default ({ command }: { command: string }) => ({ resolve: { alias: { '@b': new URL(command === 'serve' ? '${served}' : '${built}', import.meta.url).pathname } } })\n`

for (const [when, served, built] of [['no build', 'neutro', 'proibido'], ['no servidor', 'proibido', 'neutro']]) {
  test(`segue o destino que o apelido só tem ${when}: G4, G6, G7 e G9`, (t) => {
    const project = createProject({
      'web/vite.config.ts': perCommand(`./src/${served}.ts`, `./src/${built}.ts`),
      'web/src/neutro.ts': 'export const b = () => 1\n',
      'web/src/proibido.ts': "import 'openai'\nimport { a } from './volta'\nexport const b = () => a()\n",
      'web/src/volta.ts': "import { b } from '@b'\nexport const a = (): number => b()\n",
      'api/src/neutro.ts': 'export class X {}\n',
      'api/src/http/proibido.ts': 'export class X {}\n',
      'api/src/repositories/dados.ts': 'export class X {}\n',
      'api/src/services/usa.ts': "import type { X } from '@b'\nexport type A = X\n",
    })
    t.after(project.remove)
    project.write('api/vitest.config.mts', perCommand(`./src/${served === 'neutro' ? 'neutro' : 'http/proibido'}.ts`, `./src/${built === 'neutro' ? 'neutro' : 'http/proibido'}.ts`))
    project.write('api/vitest.integration.config.mts', perCommand('./src/neutro.ts', './src/repositories/dados.ts'))
    project.write('api/src/http/usa.ts', "export { X } from '@b'\n")

    const { list, output } = project.gates('G4', 'G6', 'G7', 'G9')

    const expected = ['G4 api/src/http/usa.ts', 'G6 api/src/services/usa.ts', 'G7 web/src/proibido.ts', 'G9 web/src/proibido.ts', 'G9 web/src/volta.ts']
    assert.deepEqual(list, expected, output)
  })
}

test('não junta num ciclo o destino do servidor com o do build', (t) => {
  // A ida só existe no servidor, e a volta só existe no build.
  const project = createProject({
    'web/vite.config.ts': [
      "const at = (file: string) => new URL(`./src/${file}.ts`, import.meta.url).pathname",
      "const alias = (ida: string, volta: string) => ({ resolve: { alias: { '@ida': at(ida), '@volta': at(volta) } } })",
      "export default ({ command }: { command: string }) => (command === 'serve' ? alias('dois', 'neutro') : alias('neutro', 'um'))",
      '',
    ].join('\n'),
    'web/src/neutro.ts': 'export {}\n',
    'web/src/um.ts': "import '@ida'\nexport {}\n",
    'web/src/dois.ts': "import '@volta'\nexport {}\n",
  })
  t.after(project.remove)

  const { list, output } = project.gates('G9')

  assert.deepEqual(list, [], output)
})

/** Dois arquivos que se importam por apelido, com uma configuração que diz para onde cada um leva. */
const mutual = (part, aliases, files = {}) => ({
  [`${part}/src/a.ts`]: "import 'para-b'\nexport {}\n",
  [`${part}/src/b.ts`]: "import 'para-a'\nexport {}\n",
  ...Object.fromEntries(
    Object.entries(aliases).map(([config, code]) => [
      config,
      `const at = (file: string) => new URL(\`./src/\${file}.ts\`, import.meta.url).pathname\nconst IDA = { 'para-b': at('b') }\nconst VOLTA = { 'para-a': at('a') }\n${code}\nexport const usados = [IDA, VOLTA]\n`,
    ]),
  ),
  ...files,
})
const tsconfig = (...names) =>
  json({ compilerOptions: { module: 'esnext', moduleResolution: 'bundler', paths: Object.fromEntries(names.map((name) => [`para-${name}`, [`./src/${name}.ts`]])) } })

const PARTIAL = {
  'um apelido por comando': mutual('web', {
    'web/vite.config.ts': "export default ({ command }: { command: string }) => ({ resolve: { alias: command === 'serve' ? IDA : VOLTA } })",
  }),
  'um apelido do Vite e outro do Vitest': mutual('web', {
    'web/vite.config.ts': 'export default { resolve: { alias: IDA } }',
    'web/vitest.config.ts': 'export default { resolve: { alias: VOLTA } }',
  }),
  'um apelido por configuração do Vitest': mutual('api', {
    'api/vitest.config.mts': 'export default { test: { alias: IDA } }',
    'api/vitest.integration.config.mts': 'export default { test: { alias: VOLTA } }',
  }),
}
for (const [name, files] of Object.entries(PARTIAL)) {
  test(`não fecha ciclo com apelidos que não valem juntos: ${name}`, (t) => {
    const project = createProject(files)
    t.after(project.remove)

    const { list, output } = project.gates('G9')

    assert.deepEqual(list, [], output)
  })
}

const COMPLETE = {
  'os dois no mesmo comando': mutual('web', {
    'web/vite.config.ts': "export default ({ command }: { command: string }) => ({ resolve: { alias: command === 'serve' ? IDA : { ...IDA, ...VOLTA } } })",
  }),
  'só no modo de teste': mutual('web', {
    'web/vite.config.ts': "export default ({ mode }: { mode: string }) => ({ resolve: { alias: mode === 'test' ? { ...IDA, ...VOLTA } : IDA } })",
  }),
  'o do teste com o geral': mutual('web', { 'web/vite.config.ts': 'export default { resolve: { alias: IDA }, test: { alias: VOLTA } }' }),
  'um do Vite e outro do tsconfig': mutual('web', { 'web/vite.config.ts': 'export default { resolve: { alias: IDA } }' }, { 'web/tsconfig.json': tsconfig('a') }),
  'o do Vite que passa pelo do tsconfig': mutual('web', { 'web/vite.config.ts': "export default { resolve: { alias: { 'para-b': 'elo', 'para-a': at('a') } } }" }, { 'web/tsconfig.json': json({ compilerOptions: { module: 'esnext', moduleResolution: 'bundler', paths: { elo: ['./src/b.ts'] } } }) }),
  'só no tsconfig': mutual('web', { 'web/vite.config.ts': "export default { resolve: { alias: { 'para-a': at('c') } } }" }, { 'web/tsconfig.json': tsconfig('a', 'b'), 'web/src/c.ts': 'export {}\n' }),
}
for (const [name, files] of Object.entries(COMPLETE)) {
  test(`fecha o ciclo com os apelidos que valem juntos: ${name}`, (t) => {
    const project = createProject(files)
    t.after(project.remove)

    const { list, output } = project.gates('G9')

    assert.deepEqual(list, ['G9 web/src/a.ts', 'G9 web/src/b.ts'], output)
  })
}

const paths = (map) => json({ compilerOptions: { module: 'esnext', moduleResolution: 'bundler', jsx: 'react-jsx', paths: map } })
/** Uma configuração do Vite ou do Vitest. No texto dos apelidos, `at` dá o caminho de um arquivo de `src/`. */
const viteWith = (alias) =>
  `const at = (file: string) => new URL(\`./src/\${file}\`, import.meta.url).pathname\nexport default ({ command, mode }: { command: string; mode: string }) => ({ resolve: { alias: ${alias} }, define: { usados: [at, command, mode].length } })\n`

test('acusa o pacote a que o Vite ou o Vitest leva, mesmo com o tsconfig levando a um arquivo: G4, G6 e G7', (t) => {
  const neutral = ['./src/neutro.ts']
  const project = createProject({
    'web/vite.config.ts': viteWith("{ '#ia': command === 'build' ? 'openai' : at('neutro.ts') }"),
    'web/tsconfig.json': paths({ '#ia': neutral }),
    'web/src/neutro.ts': 'export default class {}\n',
    'web/src/usa.ts': "import Cliente from '#ia'\nexport const a = new Cliente()\n",
    'web/src/livre.ts': "import Cliente from './neutro'\nexport const a = new Cliente()\n",
  })
  t.after(project.remove)
  project.write(
    'api/vitest.config.mts',
    viteWith("[{ find: /^re:(.*)$/, replacement: '$1' }, { find: '#ia', replacement: 'openai' }, { find: '#dados', replacement: '@prisma/client' }, { find: '#http', replacement: 'express' }, { find: '#envio', replacement: 'multer' }, { find: '#livre', replacement: 'zod' }]"),
  )
  project.write('api/tsconfig.json', paths(Object.fromEntries(['#ia', '#ia/*', '#dados', '#http', '#envio', '#livre', 're:*'].map((name) => [name, neutral]))))
  project.write('api/src/neutro.ts', 'export default class {}\n')
  const planted = {
    G4: { 'http/dados': '#dados', 'http/regex': 're:@prisma/client' },
    G6: { 'services/http': '#http', 'services/envio': '#envio' },
    G7: { 'domain/ia': '#ia', 'domain/sub': '#ia/error', 'domain/regex': 're:openai/error' },
  }
  const forms = { import: (name) => `import x from '${name}'\nexport const a = x\n`, tipo: (name) => `import type x from '${name}'\nexport type A = x\n`, repassa: (name) => `export { default } from '${name}'\n` }
  const expected = ['G7 web/src/usa.ts']
  for (const [rule, files] of Object.entries(planted)) {
    for (const [file, name] of Object.entries(files)) {
      for (const [form, code] of Object.entries(forms)) {
        project.write(`api/src/${file}-${form}.ts`, code(name))
        expected.push(`${rule} api/src/${file}-${form}.ts`)
      }
    }
  }
  for (const folder of ['http', 'services', 'domain']) project.write(`api/src/${folder}/livre.ts`, forms.import('#livre'))

  const { list, output } = project.gates('G4', 'G6', 'G7')

  assert.deepEqual(sorted(list), sorted(expected), output)
})

// O texto do import, os apelidos do Vitest e os do tsconfig, e se alguma das ferramentas chega ao pacote.
const PACKAGE_ALIASES = {
  'só o Vite troca o pacote': ['openai', "{ openai: at('falsa.ts') }", {}, true],
  'só o tsconfig troca o pacote': ['openai', '{}', { openai: ['./src/falsa.ts'] }, true],
  'um apelido não passa por outro': ['#ia', "{ '#ia': 'openai', openai: at('falsa.ts') }", {}, true],
  'só o Vitest leva ao pacote': ['#ia', "{ '#ia': mode === 'test' ? 'openai' : at('falsa.ts') }", { '#ia': ['./src/falsa.ts'] }, true],
  'só o tsconfig leva ao pacote': ['#ia', "{ '#ia': at('falsa.ts') }", { '#ia': ['./node_modules/openai'] }, true],
  'vale o primeiro destino que existe': ['#ia', '{}', { '#ia': ['./src/nada.ts', './src/falsa.ts', './node_modules/openai'] }, false],
  'os destinos anteriores não existem': ['#ia', '{}', { '#ia': ['./src/nada.ts', './node_modules/openai'] }, true],
}
for (const [name, [written, alias, map, reaches]] of Object.entries(PACKAGE_ALIASES)) {
  test(`${reaches ? 'acusa' : 'não acusa'} o apelido do pacote proibido: ${name}`, (t) => {
    const project = createProject({ 'api/src/falsa.ts': 'export {}\n', 'api/src/domain/fixo.ts': `import '${written}'\n`, 'api/src/domain/tardio.ts': `export const a = () => import('${written}')\n` })
    t.after(project.remove)
    project.write('api/vitest.config.mts', viteWith(alias))
    project.write('api/tsconfig.json', paths(map))
    // A outra configuração do Vitest não conhece o apelido.
    if (written === 'openai') project.write('api/vitest.integration.config.mts', viteWith(alias))

    const { list, output } = project.gates('G7')

    assert.deepEqual(list, reaches ? ['G7 api/src/domain/fixo.ts', 'G7 api/src/domain/tardio.ts'] : [], output)
  })
}

test('escolhe o apelido do tsconfig como o compilador: o exato e, depois, o de prefixo mais longo', (t) => {
  const uses = (name) => `import '${name}'\nexport const a = () => import('${name}')\n`
  const project = createProject({ 'api/src/neutro.ts': 'export {}\n', 'api/src/repositories/dados.ts': 'export {}\n' })
  t.after(project.remove)
  const [neutral, forbidden] = [['./src/neutro.ts'], ['./src/repositories/dados.ts']]
  const map = { '@repo*': neutral, '@repo': forbidden, '@livre*': forbidden, '@livre': neutral, '@a/*': neutral, '@a/b*': forbidden }
  project.write('api/tsconfig.json', json({ compilerOptions: { module: 'esnext', moduleResolution: 'bundler', paths: map } }))
  const planted = { exato: '@repo', prefixo: '@a/bc' }
  const accepted = { 'exato-livre': '@livre', curinga: '@repositorio', curto: '@a/c' }
  for (const [file, name] of Object.entries({ ...planted, ...accepted })) project.write(`api/src/http/${file}.ts`, uses(name))

  const { list, output } = project.gates('G4')

  assert.deepEqual(list, Object.keys(planted).map((file) => `G4 api/src/http/${file}.ts`).sort(), output)
})

test('não toma por apelido o texto montado em execução nem o caminho que não é arquivo', (t) => {
  const project = createProject({
    ...TARGETS,
    'web/tsconfig.json': json({ compilerOptions: { baseUrl: '..' } }),
    'web/src/rotas.ts': "export const f = (a: string, b: string) => [`${a}/${b}`, 'api/src', 'api/tickets']\n",
  })
  t.after(project.remove)

  const { list, output } = project.gates('G8')

  assert.deepEqual(list, [], output)
})

test('acusa o módulo da camada proibida que o Vitest carrega de verdade', (t) => {
  const load = (call, path) => `import { vi } from 'vitest'\nexport const a = vi.${call}('${path}')\n`
  const project = createProject({
    ...TARGETS,
    'api/src/http/real.test.ts': load('importActual', '../repositories/dados'),
    'api/src/http/automatico.test.ts': load('importMock', '@prisma/client'),
    'api/src/services/real.test.ts': load('importActual', '../http/erro'),
    'api/src/services/ia.test.ts': load('importActual', 'openai'),
    'api/src/http/trocado.test.ts': "import { vi } from 'vitest'\nvi.mock('../repositories/dados', () => ({}))\n",
  })
  t.after(project.remove)

  const { list, output } = project.gates('G4', 'G6', 'G7')

  const expected = [
    'G4 api/src/http/automatico.test.ts',
    'G4 api/src/http/real.test.ts',
    'G6 api/src/services/real.test.ts',
    'G7 api/src/services/ia.test.ts',
  ]
  assert.deepEqual(list, expected, output)
})

// Cada forma de chegar às funções do Vitest que carregam o módulo de verdade.
const VITEST_FORMS = {
  'outro-nome': "import { vitest } from 'vitest'\nawait vitest.importActual('ALVO')",
  'com-apelido': "import { vi as v } from 'vitest'\nawait v.importActual('ALVO')",
  'vitest-com-apelido': "import { vitest as v } from 'vitest'\nawait v.importMock('ALVO')",
  'por-namespace': "import * as tudo from 'vitest'\nawait tudo.vi.importActual('ALVO')",
  'namespace-vitest': "import * as tudo from 'vitest'\nawait tudo.vitest.importActual('ALVO')",
  'sem-import': "export {}\nawait vi.importActual('ALVO')",
  'por-colchete': "import { vi } from 'vitest'\nawait vi['importActual']('ALVO')",
  'com-conversao': "import { vi } from 'vitest'\nawait (vi as any).importActual('ALVO')",
  'em-constante': "import { vi } from 'vitest'\nconst v = vi\nawait v.importActual('ALVO')",
  desestruturado: "import { vi } from 'vitest'\nconst { importActual: real } = vi\nawait real('ALVO')",
  'import-dinamico': "const { vi: v } = await import('vitest')\nawait v.importActual('ALVO')\nexport {}",
  'por-original': "import { vi } from 'vitest'\nvi.mock('ALVO', async (importOriginal) => ({ ...(await importOriginal()) }))",
  'por-original-com-apelido': "import { vi as v } from 'vitest'\nv.doMock('ALVO', async (original) => await original())",
  'por-funcao': "import { vi } from 'vitest'\nvi.mock('ALVO', fabrica)\nasync function fabrica(original) { return { ...(await original()) } }",
  'por-constante': "import { vi } from 'vitest'\nconst fabrica = async (original) => ({ ...(await original()) })\nvi.doMock('ALVO', fabrica)",
  'por-constante-com-conversao': "import { vi } from 'vitest'\nconst fabrica = (async function (original) { return await original() }) as any\nvi.doMock('ALVO', fabrica!)",
  'por-outra-constante': "import { vi } from 'vitest'\nconst outra = fabrica\nvi.doMock('ALVO', outra)\nasync function fabrica(original) { return await original() }",
}

test('acusa o módulo real que o Vitest carrega, em cada forma de chegar a ele', (t) => {
  const targets = [
    ['G4', 'api/src/http', '../repositories/dados'],
    ['G6', 'api/src/services', '../http/erro'],
    ['G7', 'api/src/utils', 'openai'],
  ]
  const planted = targets.flatMap(([rule, folder, target]) =>
    Object.entries(VITEST_FORMS).map(([name, code]) => [rule, `${folder}/${name}.test.ts`, code.replace('ALVO', target)]),
  )
  const project = createProject({
    ...TARGETS,
    ...Object.fromEntries(planted.map(([, file, code]) => [file, `${code}\n`])),
    'api/src/utils/so-troca.test.ts': "import { vi } from 'vitest'\nvi.mock('openai', () => ({ a: 1 }))\n",
    'api/src/utils/so-troca-por-nome.test.ts':
      "import { vi } from 'vitest'\nconst ida = volta\nconst volta = ida\nvi.mock('openai', fabrica)\nvi.doMock('openai', ida)\nfunction fabrica() { return { a: 1 } }\n",
    'api/src/utils/de-outro.test.ts': "const loja = { importActual: (a: string) => a }\nloja.importActual('openai')\nexport {}\n",
  })
  t.after(project.remove)

  const { list, output } = project.gates('G4', 'G6', 'G7')

  assert.deepEqual(list, planted.map(([rule, file]) => `${rule} ${file}`).sort(), output)
})

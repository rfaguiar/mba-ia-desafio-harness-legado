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
}

const TARGETS = {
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

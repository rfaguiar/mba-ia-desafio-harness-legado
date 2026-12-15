import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { RULES } from '../../gates/lib/rules.mjs'
import {
  citedCommands,
  citedPaths,
  countLines,
  missingPaths,
  missingScripts,
  rulesMissingFrom,
  unexplainedPlaceholders,
} from './agent-docs.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

test('conta as linhas como o wc -l', () => {
  assert.equal(countLines('um\ndois\n'), 2)
  assert.equal(countLines('um\ndois'), 1)
  assert.equal(countLines(''), 0)
})

test('extrai caminhos entre crases e de links', () => {
  const text = 'Leia `docs/PRD.md:12` e [as regras](gates/README.md). O pacote `@prisma/client` e `npm test` não são caminhos.\n'
  assert.deepEqual(citedPaths(text, ROOT), ['docs/PRD.md', 'gates/README.md'])
})

test('acusa o caminho citado que não existe', () => {
  const text = 'Veja `docs/agent-guides/inexistente.md` e `docs/PRD.md`.\n'
  assert.deepEqual(missingPaths(text, ROOT), ['docs/agent-guides/inexistente.md'])
})

test('aceita caminho com placeholder que casa com uma pasta', () => {
  const text = 'Cada feature em `docs/F<ID>-<nome>/`, os testes em `api/src/**/*.test.ts`, e nada em `docs/X<ID>-<nome>/`.\n'
  assert.deepEqual(missingPaths(text, ROOT), ['docs/X<ID>-<nome>/'])
})

test('extrai comandos npm com prefixo e variáveis', () => {
  const text = 'Rode `npm run gates -- G1 G2`, `API_URL=<API> npm test --prefix blackbox` e `npm test`; `node x.mjs` não conta.\n'
  assert.deepEqual(citedCommands(text), [
    { command: 'npm run gates -- G1 G2', folder: '.', script: 'gates' },
    { command: 'API_URL=<API> npm test --prefix blackbox', folder: 'blackbox', script: 'test' },
    { command: 'npm test', folder: '.', script: 'test' },
  ])
})

test('acusa o comando cujo script não existe', () => {
  const text = 'Suba com `npm run up` ou `npm run subir`, e teste com `npm test --prefix gates` ou `npm test --prefix docs`.\n'
  assert.deepEqual(missingScripts(text, ROOT), ['npm run subir', 'npm test --prefix docs'])
})

test('acusa placeholder sem explicação', () => {
  const text = 'Rode `API_URL=<API> npm test --prefix blackbox` e `npm run gates -- <REGRA>`.\n<API> é o endereço da linha `API` da subida.\n'
  assert.deepEqual(unexplainedPlaceholders(text), ['<REGRA>'])
})

test('acusa a regra cujo texto falta no documento de regras', () => {
  const rules = [
    { id: 'G1', text: 'Zero erro de tipo.' },
    { id: 'G2', text: 'Lint limpo.' },
    { id: 'G12', text: 'Prisma só nos repositórios.' },
  ]
  const readme = '| G1 | Zero erro de tipo. | tsc |\n| G2 | Lint com aviso. | ESLint |\n| G11 | Prisma só nos repositórios. | x |\n'
  assert.deepEqual(rulesMissingFrom(readme, rules), ['G2', 'G12'])
})

test('gates/README.md traz cada regra de rules.mjs', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'gates/README.md'), 'utf8')
  const missing = rulesMissingFrom(readme, RULES)
  assert.deepEqual(missing, [], `gates/README.md não traz o texto de gates/lib/rules.mjs para: ${missing.join(', ')}`)
})

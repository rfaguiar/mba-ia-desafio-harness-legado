import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { RULES } from '../../gates/lib/rules.mjs'
import {
  citedCommands,
  citedPaths,
  countLines,
  entryProblems,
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

test('acusa o caminho que existe no disco mas não é versionado', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-docs-'))
  try {
    fs.mkdirSync(path.join(root, 'docs'))
    fs.writeFileSync(path.join(root, 'docs/PRD.md'), '# PRD\n')
    fs.writeFileSync(path.join(root, 'docs/local.md'), 'local\n')
    fs.writeFileSync(path.join(root, '.env'), 'SEGREDO=1\n')
    fs.writeFileSync(path.join(root, '.gitignore'), '.env\ndocs/local.md\n')
    execFileSync('git', ['init', '-q'], { cwd: root })
    execFileSync('git', ['add', 'docs/PRD.md', '.gitignore'], { cwd: root })
    const text = 'Leia `docs/PRD.md`, `docs/local.md` e `.env`.\n'
    assert.deepEqual(citedPaths(text, root), ['docs/PRD.md', 'docs/local.md'])
    assert.deepEqual(missingPaths(text, root), ['docs/local.md'])
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('acusa o caminho versionado que saiu do disco sem ir para o índice', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-docs-'))
  try {
    fs.mkdirSync(path.join(root, 'docs/sumida'), { recursive: true })
    for (const file of ['docs/PRD.md', 'docs/apagado.md', 'docs/antigo.md', 'docs/sumida/guia.md']) {
      fs.writeFileSync(path.join(root, file), `${file}\n`)
    }
    execFileSync('git', ['init', '-q'], { cwd: root })
    execFileSync('git', ['add', 'docs'], { cwd: root })
    fs.rmSync(path.join(root, 'docs/apagado.md'))
    fs.renameSync(path.join(root, 'docs/antigo.md'), path.join(root, 'docs/novo.md'))
    fs.rmSync(path.join(root, 'docs/sumida'), { recursive: true })
    const text = 'Leia `docs/PRD.md`, `docs/apagado.md`, `docs/antigo.md`, `docs/sumida/` e `docs/*.md`.\n'
    assert.deepEqual(missingPaths(text, root), ['docs/apagado.md', 'docs/antigo.md', 'docs/sumida/'])
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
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

test('acusa o comando npm de forma não reconhecida', () => {
  const text = 'Rode `npm --prefix api test`, `npm t`, `CI=1 npm run-script gates` e `npm test`.\n'
  assert.deepEqual(missingScripts(text, ROOT), ['npm --prefix api test', 'npm t', 'CI=1 npm run-script gates'])
})

test('confere o prefixo escrito com igual como o separado por espaço', () => {
  const text = 'Rode `npm run gates --prefix=api`, `npm test --prefix=api` e `npm run gates --prefix api`.\n'
  assert.deepEqual(missingScripts(text, ROOT), ['npm run gates --prefix=api', 'npm run gates --prefix api'])
})

test('acusa a opção que não reconhece antes do -- e não confere os argumentos depois dele', () => {
  const text = 'Rode `npm run gates --silent`, `npm test -s` e `npm run gates -- --qualquer`.\n'
  assert.deepEqual(missingScripts(text, ROOT), ['npm run gates --silent', 'npm test -s'])
})

test('confere cada comando encadeado por operador de shell', () => {
  const text =
    'Rode `npm run up && npm run gates`, `npm run gates -- G1 G2`, `npm run up && npm run subir`, `npm test; npm run subir`, `npm run gates | npm run subir`, `npm test || npm run subir` e `npm run up & npm run subir`.\n'
  assert.deepEqual(missingScripts(text, ROOT), [
    'npm run up && npm run subir',
    'npm test; npm run subir',
    'npm run gates | npm run subir',
    'npm test || npm run subir',
    'npm run up & npm run subir',
  ])
})

test('acusa como não reconhecido o encadeamento com comando que não é npm ou com substituição e redirecionamento', () => {
  const text =
    'Rode `npm run up && echo ok`, `npm run gates -- $(cat ids)`, `npm test > saida.txt`, `npm run gates -- \'G1 && G2\'` e `API_URL=<API> npm test --prefix blackbox`.\n'
  assert.deepEqual(missingScripts(text, ROOT), ['npm run up && echo ok', 'npm run gates -- $(cat ids)', 'npm test > saida.txt'])
})

test('aceita a explicação do placeholder escrita escapada', () => {
  const text = 'Rode `API_URL=<API> npm test --prefix blackbox` e `npm run gates -- <REGRA>`.\n\\<API\\> é o endereço da linha `API`.\n'
  assert.deepEqual(unexplainedPlaceholders(text), ['<REGRA>'])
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

const agents = () => fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8')

test('AGENTS.md tem no máximo 60 linhas', () => {
  const lines = countLines(agents())
  assert.ok(lines <= 60, `AGENTS.md tem ${lines} linhas, e o limite é 60`)
})

test('todo caminho do AGENTS.md existe', () => {
  const missing = missingPaths(agents(), ROOT)
  assert.deepEqual(missing, [], `AGENTS.md cita caminhos que não existem: ${missing.join(', ')}`)
})

test('todo comando do AGENTS.md é um script que existe', () => {
  const missing = missingScripts(agents(), ROOT)
  assert.deepEqual(missing, [], `AGENTS.md cita comandos sem script no package.json ou de forma não reconhecida: ${missing.join(', ')}`)
})

test('todo placeholder do AGENTS.md é explicado', () => {
  const unexplained = unexplainedPlaceholders(agents())
  assert.deepEqual(unexplained, [], `AGENTS.md cita placeholders sem explicação: ${unexplained.join(', ')}`)
})

test('acusa a entrada do Claude Code sem a importação ou com instrução do legado', () => {
  assert.deepEqual(entryProblems('# CLAUDE.md\n\nVeja o índice.\n\n@AGENTS.md\n'), [])
  assert.deepEqual(entryProblems('# CLAUDE.md\n\nSempre rode npm run migrate antes de subir a API.\n'), [
    'falta a linha @AGENTS.md',
    'traz npm run migrate',
  ])
})

test('CLAUDE.md aponta para o AGENTS.md e não traz o legado', () => {
  const problems = entryProblems(fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8'))
  assert.deepEqual(problems, [], `CLAUDE.md: ${problems.join('; ')}`)
})

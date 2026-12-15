import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, test } from 'node:test'
import { formatProblems, historyProblems, parseEntries } from './incidents.mjs'
import { createTempDir, git, initRepository, mustGit, removeTempDirs } from './test-git.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const REAL_DIARY = 'docs/F06-hook-de-commit/implementation-progress.md'
const realRegister = () => fs.readFileSync(path.join(ROOT, 'docs/incidentes.md'), 'utf8')

afterEach(removeTempDirs)

/** Uma entrada do registro; `fields` troca ou tira (com `null`) campos do padrão. */
function entry(id, fields = {}) {
  const defaults = {
    'Agente e etapa': 'Claude Code, implementador, ciclo 0',
    'Anotado em': `\`${REAL_DIARY}\`, erro 1`,
    'O que aconteceu': 'o agente errou',
    'Mudança no harness': 'o harness mudou',
    'Parte do harness': 'hook',
    Commit: '`abcdef1`',
  }
  const lines = Object.entries({ ...defaults, ...fields })
    .filter(([, value]) => value !== null)
    .map(([label, value]) => `- **${label}:** ${value}`.trimEnd())
  return `## ${id} resumo\n\n${lines.join('\n')}\n`
}

const register = (...entries) => `# Registro de incidentes\n\nTexto do formato.\n\n${entries.join('\n')}`

/** Repositório temporário com um commit inicial; devolve a raiz. */
function tempRepository() {
  const root = createTempDir('balcao-incidents-')
  initRepository(root)
  commitFile(root, 'README.md', 'inicial')
  return root
}

/** Grava o arquivo, faz o commit e devolve o hash abreviado. */
function commitFile(root, file, message) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  fs.writeFileSync(path.join(root, file), `${message}\n`)
  mustGit(['add', file], root)
  mustGit(['commit', '-q', '-m', message], root)
  return mustGit(['rev-parse', '--short=7', 'HEAD'], root)
}

/** Registro com três entradas de `hook` que citam o mesmo hash. */
function commitEntry(hash) {
  return register(...['INC-01', 'INC-02', 'INC-03'].map((id) => entry(id, { Commit: `\`${hash}\`` })))
}

test('separa as entradas pelo título INC', () => {
  const text = register(entry('INC-01'), '## Outra seção\n\n- **Commit:** `1234567`\n', entry('INC-02'), entry('INC-03'))

  const entries = parseEntries(text)

  assert.deepEqual(entries.map(({ id }) => id), ['INC-01', 'INC-02', 'INC-03'])
  for (const { fields } of entries) {
    assert.deepEqual(Object.keys(fields), ['Agente e etapa', 'Anotado em', 'O que aconteceu', 'Mudança no harness', 'Parte do harness', 'Commit'])
  }
  assert.equal(entries[0].fields.Commit, '`abcdef1`')
})

test('acusa campo ausente ou vazio', () => {
  const text = register(entry('INC-01', { Commit: null }), entry('INC-02', { 'O que aconteceu': '' }), entry('INC-03'))

  const problems = formatProblems(text, ROOT)

  assert.equal(problems.length, 2, problems.join('\n'))
  assert.match(problems[0], /^INC-01: .*Commit/)
  assert.match(problems[1], /^INC-02: .*O que aconteceu/)
})

test('acusa parte desconhecida', () => {
  const problems = formatProblems(register(entry('INC-01', { 'Parte do harness': 'banco' }), entry('INC-02'), entry('INC-03')), ROOT)

  assert.equal(problems.length, 1, problems.join('\n'))
  assert.match(problems[0], /^INC-01: .*banco/)
})

test('acusa parte com nome de propriedade herdada sem derrubar o histórico', () => {
  const root = tempRepository()
  const hash = commitFile(root, '.githooks/pre-commit', 'hook')
  const parts = ['constructor', 'toString', '__proto__']
  const text = register(...parts.map((part, index) => entry(`INC-0${index + 1}`, { 'Parte do harness': part, Commit: `\`${hash}\`` })))

  const problems = formatProblems(text, ROOT)

  assert.equal(problems.length, 3, problems.join('\n'))
  parts.forEach((part, index) => {
    assert.match(problems[index], new RegExp(`^INC-0${index + 1}: .*desconhecida`))
    assert.ok(problems[index].includes(`"${part}"`))
  })
  assert.deepEqual(historyProblems(text, root, git), [])
})

test('acusa hash fora do formato', () => {
  const commits = ['abcdef1', '`abcde1`', '`abcdef1` `1234567`', '`abcdefg`']
  const text = register(...commits.map((commit, index) => entry(`INC-0${index + 1}`, { Commit: commit })))

  const problems = formatProblems(text, ROOT)

  assert.deepEqual(problems.map((problem) => problem.split(':')[0]), ['INC-01', 'INC-02', 'INC-03', 'INC-04'])
  for (const problem of problems) assert.match(problem, /Commit/)
})

test('acusa rótulo repetido numa entrada e deixa a entrada fora do histórico', () => {
  const root = tempRepository()
  const hash = commitFile(root, '.githooks/pre-commit', 'hook')
  const twoCommits = entry('INC-01', { Commit: `\`0000000\`\n- **Commit:** \`${hash}\`` })
  const twoParts = entry('INC-02', { 'Parte do harness': 'gate\n- **Parte do harness:** hook', Commit: `\`${hash}\`` })
  const text = register(twoCommits, twoParts, entry('INC-03', { Commit: `\`${hash}\`` }))

  const problems = formatProblems(text, ROOT)

  assert.equal(problems.length, 2, problems.join('\n'))
  assert.match(problems[0], /^INC-01: .*"Commit" repetido/)
  assert.match(problems[1], /^INC-02: .*"Parte do harness" repetido/)
  assert.deepEqual(historyProblems(text, root, git), [])
})

test('acusa registro com menos de três entradas', () => {
  const problems = formatProblems(register(entry('INC-01'), entry('INC-02')), ROOT)

  assert.equal(problems.length, 1)
  assert.match(problems[0], /^registro: .*2 entradas.*menos de 3\b/)
})

test('acusa ID repetido', () => {
  const problems = formatProblems(register(entry('INC-01'), entry('INC-01'), entry('INC-02')), ROOT)

  assert.equal(problems.length, 1, problems.join('\n'))
  assert.match(problems[0], /^INC-01: .*repetido/)
})

test('acusa caminho de Anotado em que não existe', () => {
  const invented = 'docs/F99-inventada/implementation-progress.md'
  const text = register(entry('INC-01', { 'Anotado em': `\`${invented}\`, erro 1; \`${REAL_DIARY}\`, erro 2` }), entry('INC-02'), entry('INC-03'))

  const problems = formatProblems(text, ROOT)

  assert.equal(problems.length, 1, problems.join('\n'))
  assert.match(problems[0], /^INC-01: /)
  assert.ok(problems[0].includes(invented))
})

test('acusa título INC fora do formato sem derrubar a leitura', () => {
  assert.deepEqual(parseEntries('## INC- x\n').map(({ id }) => id), [undefined])

  const problems = formatProblems(register(entry('INC-01'), entry('INC-02'), entry('INC-03'), '## INC- x\n'), ROOT)

  assert.equal(problems.length, 1, problems.join('\n'))
  assert.match(problems[0], /^registro: .*## INC- x/)
})

test('acusa título INC sem ID numérico ou sem resumo, fora da contagem', () => {
  const titles = ['## INC-abc resumo', '## INC-04', '## INC-05   ', '## INC-06resumo']
  assert.deepEqual(parseEntries(titles.join('\n\n')).map(({ id }) => id), [undefined, undefined, undefined, undefined])

  const problems = formatProblems(register(entry('INC-01'), entry('INC-02'), ...titles.map((title) => `${title}\n`)), ROOT)

  assert.equal(problems.length, 5, problems.join('\n'))
  titles.forEach((title, index) => assert.ok(problems[index].startsWith(`registro: título "${title}"`), problems[index]))
  assert.match(problems[4], /^registro: .*2 entradas.*menos de 3\b/)
})

test('acusa Anotado em sem caminho entre crases', () => {
  const text = register(entry('INC-01', { 'Anotado em': 'diário da F06, erro 1' }), entry('INC-02'), entry('INC-03'))

  const problems = formatProblems(text, ROOT)

  assert.equal(problems.length, 1, problems.join('\n'))
  assert.match(problems[0], /^INC-01: .*Anotado em/)
})

test('acusa caminho de Anotado em fora do repositório', () => {
  const parent = `../${path.basename(ROOT)}/${REAL_DIARY}`
  const absolute = path.join(ROOT, REAL_DIARY)
  const text = register(entry('INC-01', { 'Anotado em': `\`${parent}\`` }), entry('INC-02', { 'Anotado em': `\`${absolute}\`` }), entry('INC-03'))

  const problems = formatProblems(text, ROOT)

  assert.equal(problems.length, 2, problems.join('\n'))
  assert.match(problems[0], /^INC-01: .*fora do repositório/)
  assert.ok(problems[0].includes(parent))
  assert.match(problems[1], /^INC-02: .*fora do repositório/)
})

test('acusa caminho de Anotado em sem versão no Git ou ausente do disco', () => {
  const root = tempRepository()
  commitFile(root, 'docs/versionado.md', 'versionado')
  commitFile(root, 'docs/apagado.md', 'apagado')
  fs.rmSync(path.join(root, 'docs/apagado.md'))
  fs.writeFileSync(path.join(root, 'docs/solto.md'), 'sem versão\n')
  const text = register(
    entry('INC-01', { 'Anotado em': '`docs/solto.md`, erro 1' }),
    entry('INC-02', { 'Anotado em': '`docs/versionado.md`, erro 1' }),
    entry('INC-03', { 'Anotado em': '`docs/apagado.md`, erro 1' }),
  )

  const problems = formatProblems(text, root, git)

  assert.equal(problems.length, 2, problems.join('\n'))
  assert.match(problems[0], /^INC-01: .*docs\/solto\.md/)
  assert.match(problems[1], /^INC-03: .*docs\/apagado\.md/)
})

test('aceita hash em maiúsculas', () => {
  const root = tempRepository()
  const hash = commitFile(root, '.githooks/pre-commit', 'hook').toUpperCase()

  assert.deepEqual(formatProblems(commitEntry(hash), ROOT), [])
  assert.deepEqual(historyProblems(commitEntry(hash), root, git), [])
})

test('o Git padrão ignora as variáveis GIT_* herdadas', () => {
  const previous = process.env.GIT_DIR
  process.env.GIT_DIR = path.join(createTempDir('balcao-incidents-gitdir-'), 'nada')
  try {
    assert.deepEqual(historyProblems(realRegister(), ROOT), [])
  } finally {
    if (previous === undefined) delete process.env.GIT_DIR
    else process.env.GIT_DIR = previous
  }
})

test('aceita o commit que mexe na parte declarada', () => {
  const root = tempRepository()
  const hash = commitFile(root, '.githooks/pre-commit', 'hook')

  assert.deepEqual(historyProblems(commitEntry(hash), root, git), [])
})

test('acusa o commit que não mexe na parte declarada', () => {
  const root = tempRepository()
  const hash = commitFile(root, 'gates/lib/lint.mjs', 'gate')

  const problems = historyProblems(commitEntry(hash), root, git)

  assert.equal(problems.length, 3)
  assert.match(problems[0], /^INC-01: .*não mexe na parte hook/)
  assert.ok(problems[0].includes('gates/lib/lint.mjs'))
})

test('lê o caminho real de arquivo com nome fora do ASCII', () => {
  const root = tempRepository()
  const hash = commitFile(root, 'scripts/correção.mjs', 'script')
  const text = register(...['INC-01', 'INC-02', 'INC-03'].map((id) => entry(id, { 'Parte do harness': 'script', Commit: `\`${hash}\`` })))

  assert.deepEqual(historyProblems(text, root, git), [])
  const problems = historyProblems(commitEntry(hash), root, git)
  assert.equal(problems.length, 3, problems.join('\n'))
  assert.ok(problems[0].endsWith('arquivos do commit: scripts/correção.mjs'), problems[0])
})

test('acusa hash que não existe e commit fora do histórico', () => {
  const root = tempRepository()
  mustGit(['switch', '-q', '-c', 'outra'], root)
  const outside = commitFile(root, '.githooks/pre-commit', 'fora')
  mustGit(['switch', '-q', 'main'], root)
  const text = register(
    entry('INC-01', { Commit: '`0000000`' }),
    entry('INC-02', { Commit: `\`${outside}\`` }),
    entry('INC-03', { Commit: `\`${commitFile(root, '.githooks/pre-commit', 'dentro')}\`` }),
  )

  const problems = historyProblems(text, root, git)

  assert.equal(problems.length, 2, problems.join('\n'))
  assert.match(problems[0], /^INC-01: .*0000000/)
  assert.match(problems[1], new RegExp(`^INC-02: .*${outside}.*ancestral`))
})

test('acusa commit de merge', () => {
  const root = tempRepository()
  mustGit(['switch', '-q', '-c', 'ramo'], root)
  commitFile(root, '.githooks/pre-commit', 'ramo')
  mustGit(['switch', '-q', 'main'], root)
  commitFile(root, 'scripts/up.mjs', 'principal')
  mustGit(['merge', '-q', '--no-ff', '-m', 'merge', 'ramo'], root)
  const merge = mustGit(['rev-parse', '--short=7', 'HEAD'], root)

  const problems = historyProblems(commitEntry(merge), root, git)

  assert.equal(problems.length, 3)
  assert.match(problems[0], new RegExp(`^INC-01: .*${merge}.*merge`))
})

test('acusa clone raso', () => {
  const source = tempRepository()
  const hash = commitFile(source, '.githooks/pre-commit', 'hook')
  const shallow = path.join(createTempDir('balcao-incidents-raso-'), 'copia')
  mustGit(['clone', '-q', '--depth', '1', `file://${source}`, shallow], source)

  const problems = historyProblems(commitEntry(hash), shallow, git)

  assert.equal(problems.length, 1)
  assert.match(problems[0], /^registro: .*histórico completo do Git/)
})

test('o registro real tem pelo menos três entradas válidas', () => {
  const problems = formatProblems(realRegister(), ROOT)

  assert.deepEqual(problems, [], problems.join('\n'))
  assert.ok(parseEntries(realRegister()).length >= 3)
})

test('cada hash do registro real mexe na parte declarada', () => {
  const problems = historyProblems(realRegister(), ROOT, git)

  assert.deepEqual(problems, [], problems.join('\n'))
})

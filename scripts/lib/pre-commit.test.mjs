import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createTempDir, git, initRepository, mustGit, removeTempDirs } from './test-git.mjs'

const HOOK = fileURLToPath(new URL('../../.githooks/pre-commit', import.meta.url))

// Os gates falsos anotam a pasta em que rodaram e falham quando `.falhar` existe.
const FAKE_GATES = `const fs = require('node:fs')
fs.writeFileSync('.gates-ran', process.cwd())
process.exit(fs.existsSync('.falhar') ? 1 : 0)
`

let root

function write(file, content) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  fs.writeFileSync(path.join(root, file), content)
}

/** O `git` do PATH de quem roda o teste. */
function findGit() {
  const dirs = process.env.PATH.split(path.delimiter)
  const found = dirs.map((dir) => path.join(dir, 'git')).find((file) => fs.existsSync(file))
  assert.ok(found, 'git não encontrado no PATH')
  return found
}

const head = () => mustGit(['rev-parse', 'HEAD'], root)

beforeEach(() => {
  root = createTempDir('balcao-hook-')
  initRepository(root)
  write('package.json', JSON.stringify({ private: true, scripts: { gates: 'node gates.cjs' } }))
  write('gates.cjs', FAKE_GATES)
  write('.gitignore', '.gates-ran\n.falhar\n')
  write('README.md', 'Balcão\n')
  fs.mkdirSync(path.join(root, '.githooks'))
  fs.copyFileSync(HOOK, path.join(root, '.githooks/pre-commit'))
  mustGit(['add', '.'], root)
  mustGit(['commit', '-q', '-m', 'inicial'], root)
  mustGit(['config', 'core.hooksPath', '.githooks'], root)
})

afterEach(removeTempDirs)

test('bloqueia o commit quando os gates falham', () => {
  const before = head()
  // Quem decide é o gate falso, que falha por causa de `.falhar`; o conteúdo da nota não importa.
  write('.falhar', '')
  write('nota-bloqueada.md', 'nota qualquer\n')
  mustGit(['add', 'nota-bloqueada.md'], root)

  const result = git(['commit', '-m', 'nota bloqueada'], root)

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Commit bloqueado: os gates falharam/)
  assert.equal(head(), before)
  assert.equal(mustGit(['diff', '--cached', '--name-only'], root), 'nota-bloqueada.md')
})

test('bloqueia o commit e diz o motivo quando o npm não está no PATH', () => {
  const before = head()
  // Um PATH só com o Git: o hook acha o `git`, mas não o `npm`.
  const bin = createTempDir('balcao-hook-bin-')
  fs.symlinkSync(findGit(), path.join(bin, 'git'))
  write('README.md', 'Balcão\nnota\n')
  mustGit(['add', 'README.md'], root)

  const result = git(['commit', '-m', 'nota sem npm'], root, { PATH: bin })

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Commit bloqueado: o npm não foi encontrado no PATH/)
  assert.doesNotMatch(result.stderr, /os gates falharam/)
  assert.equal(fs.existsSync(path.join(root, '.gates-ran')), false)
  assert.equal(head(), before)
})

test('deixa o commit seguir quando os gates passam', () => {
  const before = head()
  write('README.md', 'Balcão\nnota\n')
  mustGit(['add', 'README.md'], root)

  const result = git(['commit', '-m', 'nota no readme'], root)

  assert.equal(result.status, 0, result.stderr)
  assert.equal(fs.existsSync(path.join(root, '.gates-ran')), true)
  assert.doesNotMatch(result.stderr, /Aviso:/)
  assert.equal(mustGit(['rev-parse', 'HEAD~1'], root), before)
  assert.equal(mustGit(['log', '-1', '--format=%s'], root), 'nota no readme')
})

test('avisa sobre mudança fora do stage', () => {
  write('README.md', 'Balcão\nnota\n')
  mustGit(['add', 'README.md'], root)
  write('README.md', 'Balcão\nnota\npendência\n')

  const result = git(['commit', '-m', 'nota com pendencia'], root)

  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stderr, /Aviso: .*fora do stage.*worktree inteira/)
})

test('avisa sobre arquivo não versionado', () => {
  write('README.md', 'Balcão\nnota\n')
  mustGit(['add', 'README.md'], root)
  write('rascunho.txt', 'solto\n')

  const result = git(['commit', '-m', 'nota com arquivo solto'], root)

  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stderr, /Aviso: .*não versionado.*worktree inteira/)
})

test('roda a partir de uma subpasta', () => {
  write('docs/nota.md', 'nota\n')
  // Os gates da subpasta anotariam outra pasta, se o hook não fosse à raiz.
  write('docs/package.json', JSON.stringify({ private: true, scripts: { gates: 'node ../gates.cjs' } }))
  mustGit(['add', 'docs/nota.md', 'docs/package.json'], root)

  const result = git(['commit', '-m', 'nota em docs'], path.join(root, 'docs'))

  assert.equal(result.status, 0, result.stderr)
  assert.equal(fs.readFileSync(path.join(root, '.gates-ran'), 'utf8'), root)
})

test('diz que roda tipo e lint entre todos os gates', () => {
  const hook = fs.readFileSync(HOOK, 'utf8')
  assert.match(hook, /npm run gates/)
  assert.match(hook, /G1/)
  assert.match(hook, /G2/)
})

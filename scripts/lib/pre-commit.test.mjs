import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const HOOK = fileURLToPath(new URL('../../.githooks/pre-commit', import.meta.url))

// Os gates falsos anotam a pasta em que rodaram e falham quando `.falhar` existe.
const FAKE_GATES = `const fs = require('node:fs')
fs.writeFileSync('.gates-ran', process.cwd())
process.exit(fs.existsSync('.falhar') ? 1 : 0)
`

let root

/** Sem as variáveis do Git de quem roda o teste nem a configuração global ou de sistema dele. */
function git(args, options = {}) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  return spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
    ...options,
  })
}

function mustGit(args, options) {
  const result = git(args, options)
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

function write(file, content) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  fs.writeFileSync(path.join(root, file), content)
}

const head = () => mustGit(['rev-parse', 'HEAD'])

beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-hook-')))
  mustGit(['init', '-q', '-b', 'main'])
  mustGit(['config', 'user.name', 'Teste'])
  mustGit(['config', 'user.email', 'teste@example.com'])
  write('package.json', JSON.stringify({ private: true, scripts: { gates: 'node gates.cjs' } }))
  write('gates.cjs', FAKE_GATES)
  write('.gitignore', '.gates-ran\n.falhar\n')
  write('README.md', 'Balcão\n')
  fs.mkdirSync(path.join(root, '.githooks'))
  fs.copyFileSync(HOOK, path.join(root, '.githooks/pre-commit'))
  mustGit(['add', '.'])
  mustGit(['commit', '-q', '-m', 'inicial'])
  mustGit(['config', 'core.hooksPath', '.githooks'])
})

afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

test('bloqueia o commit quando os gates falham', () => {
  const before = head()
  write('.falhar', '')
  write('api/src/services/total-geral.ts', "export const total: number = 'muitos'\n")
  mustGit(['add', 'api/src/services/total-geral.ts'])

  const result = git(['commit', '-m', 'total geral'])

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Commit bloqueado: os gates falharam/)
  assert.equal(head(), before)
  assert.equal(mustGit(['diff', '--cached', '--name-only']), 'api/src/services/total-geral.ts')
})

test('deixa o commit seguir quando os gates passam', () => {
  const before = head()
  write('README.md', 'Balcão\nnota\n')
  mustGit(['add', 'README.md'])

  const result = git(['commit', '-m', 'nota no readme'])

  assert.equal(result.status, 0, result.stderr)
  assert.equal(fs.existsSync(path.join(root, '.gates-ran')), true)
  assert.doesNotMatch(result.stderr, /Aviso:/)
  assert.equal(mustGit(['rev-parse', 'HEAD~1']), before)
  assert.equal(mustGit(['log', '-1', '--format=%s']), 'nota no readme')
})

test('avisa sobre mudança fora do stage', () => {
  write('README.md', 'Balcão\nnota\n')
  mustGit(['add', 'README.md'])
  write('README.md', 'Balcão\nnota\npendência\n')

  const result = git(['commit', '-m', 'nota com pendencia'])

  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stderr, /Aviso: .*fora do stage.*worktree inteira/)
})

test('avisa sobre arquivo não versionado', () => {
  write('README.md', 'Balcão\nnota\n')
  mustGit(['add', 'README.md'])
  write('rascunho.txt', 'solto\n')

  const result = git(['commit', '-m', 'nota com arquivo solto'])

  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stderr, /Aviso: .*não versionado.*worktree inteira/)
})

test('roda a partir de uma subpasta', () => {
  write('docs/nota.md', 'nota\n')
  // Os gates da subpasta anotariam outra pasta, se o hook não fosse à raiz.
  write('docs/package.json', JSON.stringify({ private: true, scripts: { gates: 'node ../gates.cjs' } }))
  mustGit(['add', 'docs/nota.md', 'docs/package.json'])

  const result = git(['commit', '-m', 'nota em docs'], { cwd: path.join(root, 'docs') })

  assert.equal(result.status, 0, result.stderr)
  assert.equal(fs.readFileSync(path.join(root, '.gates-ran'), 'utf8'), root)
})

test('diz que roda tipo e lint entre todos os gates', () => {
  const hook = fs.readFileSync(HOOK, 'utf8')
  assert.match(hook, /npm run gates/)
  assert.match(hook, /G1/)
  assert.match(hook, /G2/)
})

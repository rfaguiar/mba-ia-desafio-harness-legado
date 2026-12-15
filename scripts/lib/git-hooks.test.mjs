import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { activateHook } from './git-hooks.mjs'

// O hook de teste anota a pasta em que o Git o rodou.
const RECORDING_HOOK = '#!/bin/sh\npwd > .hook-ran\n'

let base
let root

/** Sem as variáveis do Git de quem roda o teste nem a configuração global ou de sistema dele. */
function git(args, cwd = root) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  return spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
  })
}

function mustGit(args, cwd) {
  const result = git(args, cwd)
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

const localHooksPath = () => git(['config', '--local', '--get', 'core.hooksPath']).stdout.trim()

beforeEach(() => {
  base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-git-hooks-')))
  root = path.join(base, 'copia')
  fs.mkdirSync(root)
  mustGit(['init', '-q', '-b', 'main'])
  mustGit(['config', 'user.name', 'Teste'])
  mustGit(['config', 'user.email', 'teste@example.com'])
  fs.writeFileSync(path.join(root, '.gitignore'), '.hook-ran\n')
  fs.mkdirSync(path.join(root, '.githooks'))
  fs.writeFileSync(path.join(root, '.githooks/pre-commit'), RECORDING_HOOK, { mode: 0o755 })
  mustGit(['add', '.'])
  mustGit(['commit', '-q', '-m', 'inicial'])
})

afterEach(() => fs.rmSync(base, { recursive: true, force: true }))

test('ativa o hook num repositório sem configuração', () => {
  assert.equal(activateHook(root, git), undefined)
  assert.equal(localHooksPath(), '.githooks')
})

test('não grava nada quando o hook já está ativo', () => {
  mustGit(['config', 'core.hooksPath', '.githooks'])
  const configFile = path.join(root, '.git/config')
  const before = fs.statSync(configFile).mtimeMs

  assert.equal(activateHook(root, git), undefined)
  assert.equal(fs.statSync(configFile).mtimeMs, before)
})

test('substitui outro valor e avisa', () => {
  mustGit(['config', 'core.hooksPath', 'outra-pasta'])

  const warning = activateHook(root, git)

  assert.equal(localHooksPath(), '.githooks')
  assert.match(warning, /outra-pasta/)
  assert.match(warning, /substituí/)
})

test('vale para a worktree criada depois', () => {
  activateHook(root, git)
  const worktree = path.join(base, 'copia-b')
  mustGit(['worktree', 'add', '-q', worktree])
  fs.writeFileSync(path.join(worktree, 'nota.md'), 'nota\n')
  mustGit(['add', 'nota.md'], worktree)

  mustGit(['commit', '-q', '-m', 'nota na worktree'], worktree)

  assert.equal(fs.readFileSync(path.join(worktree, '.hook-ran'), 'utf8').trim(), worktree)
  assert.equal(fs.existsSync(path.join(root, '.hook-ran')), false)
})

test('segue sem Git e avisa', () => {
  const download = path.join(base, 'baixada')
  fs.mkdirSync(download)

  const warning = activateHook(download, git)

  assert.match(warning, /não é um repositório Git/)
  assert.match(warning, /hook de commit não foi ativado/)
})

test('não ativa o hook de um repositório que contém a cópia sem Git', () => {
  const download = path.join(root, 'baixada')
  fs.mkdirSync(download)

  const warning = activateHook(download, git)

  assert.match(warning, /hook de commit não foi ativado/)
  assert.equal(git(['config', '--local', '--get', 'core.hooksPath']).status, 1)
})

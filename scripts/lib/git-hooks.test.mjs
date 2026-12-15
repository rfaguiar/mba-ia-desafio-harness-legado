import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { activateHook } from './git-hooks.mjs'
import { createTempDir, git, initRepository, mustGit, removeTempDirs } from './test-git.mjs'

// O hook de teste anota a pasta em que o Git o rodou.
const RECORDING_HOOK = '#!/bin/sh\npwd > .hook-ran\n'

let base
let root

const localHooksPaths = () => git(['config', '--local', '--get-all', 'core.hooksPath'], root).stdout.trim()

beforeEach(() => {
  base = createTempDir('balcao-git-hooks-')
  root = path.join(base, 'copia')
  fs.mkdirSync(root)
  initRepository(root)
  fs.writeFileSync(path.join(root, '.gitignore'), '.hook-ran\n')
  fs.mkdirSync(path.join(root, '.githooks'))
  fs.writeFileSync(path.join(root, '.githooks/pre-commit'), RECORDING_HOOK, { mode: 0o755 })
  mustGit(['add', '.'], root)
  mustGit(['commit', '-q', '-m', 'inicial'], root)
})

afterEach(removeTempDirs)

test('ativa o hook num repositório sem configuração', () => {
  assert.equal(activateHook(root, git), undefined)
  assert.equal(localHooksPaths(), '.githooks')
})

test('não grava nada quando o hook já está ativo', () => {
  mustGit(['config', 'core.hooksPath', '.githooks'], root)
  const configFile = path.join(root, '.git/config')
  const before = fs.readFileSync(configFile, 'utf8')
  const calls = []
  const recordingGit = (args, cwd) => {
    calls.push(args)
    return git(args, cwd)
  }

  assert.equal(activateHook(root, recordingGit), undefined)
  // Só leituras: nenhum `git config` além da consulta.
  const configCalls = calls.filter(([command]) => command === 'config')
  assert.deepEqual(configCalls, [['config', '--local', '--get-all', 'core.hooksPath']])
  assert.equal(fs.readFileSync(configFile, 'utf8'), before)
})

test('substitui outro valor e avisa', () => {
  mustGit(['config', 'core.hooksPath', 'outra-pasta'], root)

  const warning = activateHook(root, git)

  assert.equal(localHooksPaths(), '.githooks')
  assert.match(warning, /outra-pasta/)
  assert.match(warning, /substituí/)
})

test('substitui vários valores e avisa todos', () => {
  mustGit(['config', '--add', 'core.hooksPath', 'pasta-a'], root)
  mustGit(['config', '--add', 'core.hooksPath', 'pasta-b'], root)

  const warning = activateHook(root, git)

  assert.equal(localHooksPaths(), '.githooks')
  assert.match(warning, /pasta-a/)
  assert.match(warning, /pasta-b/)
  assert.match(warning, /substituí/)
})

test('falha com erro claro quando não consegue ler a configuração', () => {
  const brokenRead = (args, cwd) =>
    args[0] === 'config' ? { status: 128, stdout: '', stderr: 'fatal: configuração ilegível' } : git(args, cwd)

  assert.throws(() => activateHook(root, brokenRead), /Não foi possível ler o core.hooksPath.*configuração ilegível/)
})

test('falha com erro claro quando o Git não roda na leitura', () => {
  const spawnError = (args, cwd) =>
    args[0] === 'config' ? { status: null, stdout: '', stderr: '', error: new Error('spawn git ENOENT') } : git(args, cwd)

  assert.throws(() => activateHook(root, spawnError), /Não foi possível ler o core.hooksPath.*ENOENT/)
})

test('vale para a worktree criada depois', () => {
  activateHook(root, git)
  const worktree = path.join(base, 'copia-b')
  mustGit(['worktree', 'add', '-q', worktree], root)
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

  assert.match(warning, /não é a raiz de um repositório Git/)
  assert.match(warning, /hook de commit não foi ativado/)
})

test('não ativa o hook de um repositório que contém a cópia sem Git', () => {
  const download = path.join(root, 'baixada')
  fs.mkdirSync(download)

  const warning = activateHook(download, git)

  assert.match(warning, /não é a raiz de um repositório Git/)
  assert.match(warning, /hook de commit não foi ativado/)
  assert.equal(git(['config', '--local', '--get', 'core.hooksPath'], root).status, 1)
})

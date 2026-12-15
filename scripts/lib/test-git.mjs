import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dirs = []

/**
 * Roda o Git sem as variáveis `GIT_*` de quem roda o teste nem a configuração global ou de sistema dele.
 * `env` acrescenta ou troca variáveis, como o `PATH`.
 */
export function git(args, cwd, env = {}) {
  const inherited = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  return spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...inherited, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', ...env },
  })
}

/** Como `git`, mas falha o teste quando o comando falha. Devolve a saída sem espaços nas pontas. */
export function mustGit(args, cwd) {
  const result = git(args, cwd)
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

/** Cria um repositório vazio em `root`, com autor para os commits. */
export function initRepository(root) {
  mustGit(['init', '-q', '-b', 'main'], root)
  mustGit(['config', 'user.name', 'Teste'], root)
  mustGit(['config', 'user.email', 'teste@example.com'], root)
}

/** Cria uma pasta temporária, já com o caminho real, que `removeTempDirs` remove. */
export function createTempDir(prefix) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)))
  dirs.push(dir)
  return dir
}

export function removeTempDirs() {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
}

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'

/** Relativo: cada worktree roda o hook da própria revisão. */
export const HOOKS_PATH = '.githooks'

function runGit(args, cwd) {
  return spawnSync('git', args, { cwd, encoding: 'utf8' })
}

/** A cópia é a raiz de um repositório Git, e não uma pasta sem Git dentro de outro repositório. */
function isRepositoryRoot(root, git) {
  const result = git(['rev-parse', '--show-toplevel'], root)
  if (result.error || result.status !== 0) return false
  return fs.realpathSync(result.stdout.trim()) === fs.realpathSync(root)
}

/**
 * Liga o hook de commit na configuração local, comum ao clone e às worktrees dele. Um valor global ou de sistema não
 * muda: o local tem precedência. Devolve o aviso que a subida imprime, ou `undefined`.
 */
export function activateHook(root, git = runGit) {
  if (!isRepositoryRoot(root, git)) {
    return 'Aviso: a cópia não é um repositório Git, então o hook de commit não foi ativado.'
  }
  const current = git(['config', '--local', '--get', 'core.hooksPath'], root)
  const previous = current.status === 0 ? current.stdout.trim() : undefined
  if (previous === HOOKS_PATH) return undefined

  const result = git(['config', '--local', 'core.hooksPath', HOOKS_PATH], root)
  if (result.status !== 0) throw new Error(`Não foi possível ativar o hook de commit: ${result.stderr.trim()}`)
  if (previous === undefined) return undefined
  return `Aviso: o core.hooksPath local era "${previous}" e foi substituído por ${HOOKS_PATH}, a pasta do hook de commit.`
}

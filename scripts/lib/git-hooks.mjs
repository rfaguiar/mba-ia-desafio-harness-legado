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

/** Os valores locais de `core.hooksPath`. Status 1 é chave ausente; qualquer outra falha é erro. */
function readLocalHooksPaths(root, git) {
  const result = git(['config', '--local', '--get-all', 'core.hooksPath'], root)
  if (result.status === 1) return []
  if (result.status !== 0) {
    const reason = result.error?.message ?? result.stderr.trim()
    throw new Error(`Não foi possível ler o core.hooksPath local: ${reason}`)
  }
  return result.stdout.split('\n').filter(Boolean)
}

/**
 * Liga o hook de commit na configuração local, comum ao clone e às worktrees dele. Um valor global ou de sistema não
 * muda: o local tem precedência. Devolve o aviso que a subida imprime, ou `undefined`.
 */
export function activateHook(root, git = runGit) {
  if (!isRepositoryRoot(root, git)) {
    return 'Aviso: a cópia não é a raiz de um repositório Git, então o hook de commit não foi ativado.'
  }
  const previous = readLocalHooksPaths(root, git)
  if (previous.length === 1 && previous[0] === HOOKS_PATH) return undefined

  // `--replace-all`: com mais de um valor local, o Git recusa a gravação simples.
  const result = git(['config', '--local', '--replace-all', 'core.hooksPath', HOOKS_PATH], root)
  if (result.status !== 0) throw new Error(`Não foi possível ativar o hook de commit: ${result.stderr.trim()}`)
  const replaced = previous.filter((value) => value !== HOOKS_PATH)
  if (replaced.length === 0) return undefined
  const values = replaced.map((value) => `"${value}"`).join(', ')
  return `Aviso: o core.hooksPath local era ${values} e foi substituído por ${HOOKS_PATH}, a pasta do hook de commit.`
}

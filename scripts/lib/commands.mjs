import { spawnSync } from 'node:child_process'

/** Executa um comando com a saída no terminal e falha quando ele falha. Devolve a saída só quando `stdio` a captura. */
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.error) throw new Error(`Não foi possível executar ${command}: ${result.error.message}`)
  if (result.status !== 0) {
    throw new Error(`Falhou: ${command} ${args.join(' ')} (${result.signal ?? `código ${result.status}`})`)
  }
  return result.stdout
}

/**
 * Roda o Git sem as variáveis `GIT_*` herdadas, como `GIT_DIR` ou `GIT_INDEX_FILE` de um hook, que fariam a consulta
 * ler outro repositório ou outro índice que não o de `cwd`.
 */
export function runGit(args, cwd) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  return spawnSync('git', args, { cwd, encoding: 'utf8', env })
}

export function succeeds(command, args) {
  return spawnSync(command, args, { stdio: 'ignore' }).status === 0
}

/** Docker Compose da cópia: o projeto e a porta dela prevalecem sobre os do terminal. */
export function compose({ root, composeProject, db }, args, options = {}) {
  const env = { ...process.env, BALCAO_DB_PORT: db.port }
  return run('docker', ['compose', '-p', composeProject, '-f', 'docker-compose.yml', ...args], {
    cwd: root,
    env,
    ...options,
  })
}

export function isContainerRunning(copy, service) {
  const output = compose(copy, ['ps', '--status', 'running', '-q', service], {
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
  })
  return output.trim() !== ''
}

/** Porta do host em que o container no ar publica `port`, ou `undefined` quando ele não está no ar. */
export function publishedPort(copy, service, port) {
  if (!isContainerRunning(copy, service)) return undefined
  const address = compose(copy, ['port', service, String(port)], {
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
  })
  return Number(address.trim().split(':').at(-1))
}

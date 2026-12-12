import { spawnSync } from 'node:child_process'

/** Executa um comando com a saída no terminal e falha quando ele falha. */
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.error) throw new Error(`Não foi possível executar ${command}: ${result.error.message}`)
  if (result.status !== 0) {
    throw new Error(`Falhou: ${command} ${args.join(' ')} (${result.signal ?? `código ${result.status}`})`)
  }
}

export function succeeds(command, args) {
  return spawnSync(command, args, { stdio: 'ignore' }).status === 0
}

/** Docker Compose da cópia, sem deixar o terminal trocar o projeto. */
export function compose(root, args) {
  const env = { ...process.env }
  delete env.COMPOSE_PROJECT_NAME
  run('docker', ['compose', '-f', 'docker-compose.yml', ...args], { cwd: root, env })
}

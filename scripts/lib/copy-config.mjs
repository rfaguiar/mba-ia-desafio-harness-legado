import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import util from 'node:util'
import { fileURLToPath } from 'node:url'

export const COPY_ROOT = fs.realpathSync(fileURLToPath(new URL('../..', import.meta.url)))

// Porta fixa em web/vite.config.ts.
const WEB_PORT = '5173'
// Porta publicada em docker-compose.yml.
const DB_PORT = '5432'

export function ensureEnvFile(root) {
  const envFile = path.join(root, 'api/.env')
  if (!fs.existsSync(envFile)) fs.copyFileSync(path.join(root, 'api/.env.example'), envFile)
}

/** Única origem de endereços, banco, pasta de anexos e ambiente dos processos da cópia. */
export function loadCopyConfig(root = COPY_ROOT) {
  const apiDir = path.join(root, 'api')
  const settings = readSettings(apiDir)
  settings.UPLOAD_DIR = path.resolve(apiDir, settings.UPLOAD_DIR)
  const apiUrl = `http://localhost:${settings.PORT}`

  return {
    root,
    composeProject: composeProjectOf(root),
    stateDir: path.join(root, '.balcao'),
    db: { port: DB_PORT },
    database: describeDatabase(settings.DATABASE_URL),
    uploadDir: settings.UPLOAD_DIR,
    api: { dir: apiDir, port: settings.PORT, url: apiUrl, settings },
    web: {
      dir: path.join(root, 'web'),
      port: WEB_PORT,
      url: `http://localhost:${WEB_PORT}`,
      settings: { VITE_API_URL: apiUrl },
    },
  }
}

/** Do caminho real, porque o Compose usaria o nome da pasta, e dois clones de mesmo nome dividiriam o banco. */
function composeProjectOf(root) {
  const hash = crypto.createHash('sha256').update(fs.realpathSync(root)).digest('hex')
  return `balcao-${hash.slice(0, 12)}`
}

/** A subida chama antes de qualquer mudança. A mensagem não traz o valor, que pode ter a senha do banco. */
export function assertDatabaseUrl({ database }) {
  if (database !== null) return
  throw new Error(
    'DATABASE_URL em api/.env não é uma URL válida do Postgres. Nada foi alterado. ' +
      'Corrija o valor, no formato de api/.env.example, e rode `npm run up` de novo.',
  )
}

/** Ambiente de um processo da cópia: os valores dela prevalecem sobre os do terminal. */
export function processEnv(settings, terminalEnv = process.env) {
  const env = { ...terminalEnv }
  delete env.NODE_ENV
  return { ...env, ...settings }
}

function readSettings(apiDir) {
  const settings = readEnvFile(path.join(apiDir, '.env.example'))
  const envFile = path.join(apiDir, '.env')
  if (!fs.existsSync(envFile)) return settings

  for (const [key, value] of Object.entries(readEnvFile(envFile))) {
    if (value !== '' || !(key in settings)) settings[key] = value
  }
  return settings
}

function readEnvFile(file) {
  return util.parseEnv(fs.readFileSync(file, 'utf8'))
}

/** Nulo quando a URL é inválida: a derrubada não usa o banco e precisa funcionar mesmo assim. */
function describeDatabase(databaseUrl) {
  if (!URL.canParse(databaseUrl)) return null
  const { protocol, hostname, port, pathname } = new URL(databaseUrl)
  if (!['postgresql:', 'postgres:'].includes(protocol) || hostname === '') return null
  return `${hostname}:${port || 5432}${pathname}`
}

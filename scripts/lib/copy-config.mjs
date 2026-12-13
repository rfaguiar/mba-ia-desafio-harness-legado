import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import util from 'node:util'
import { fileURLToPath } from 'node:url'

export const COPY_ROOT = fs.realpathSync(fileURLToPath(new URL('../..', import.meta.url)))

const API_PORT = '4000'
// Porta fixa em web/vite.config.ts.
const WEB_PORT = '5173'
// Porta padrão publicada em docker-compose.yml.
const DB_PORT = '5432'
// O que separa uma cópia da outra. Um valor em api/.env juntaria duas cópias, por exemplo num arquivo copiado.
const ISOLATION_KEYS = ['PORT', 'DATABASE_URL', 'UPLOAD_DIR', 'WEB_ORIGIN']

export function ensureEnvFile(root) {
  const envFile = path.join(root, 'api/.env')
  if (!fs.existsSync(envFile)) fs.copyFileSync(path.join(root, 'api/.env.example'), envFile)
}

/** Única origem de endereços, banco, pasta de anexos e ambiente dos processos da cópia. */
export function loadCopyConfig(root = COPY_ROOT) {
  const apiDir = path.join(root, 'api')
  const stateDir = path.join(root, '.balcao')
  const example = readEnvFile(path.join(apiDir, '.env.example'))
  const local = readLocalSettings(apiDir)

  const apiUrl = `http://localhost:${API_PORT}`
  const webUrl = `http://localhost:${WEB_PORT}`
  const databaseUrl = new URL(example.DATABASE_URL)
  databaseUrl.port = DB_PORT
  const isolation = {
    PORT: API_PORT,
    DATABASE_URL: databaseUrl.href,
    UPLOAD_DIR: path.join(stateDir, 'uploads'),
    WEB_ORIGIN: webUrl,
  }

  return {
    root,
    composeProject: composeProjectOf(root),
    stateDir,
    db: { port: DB_PORT },
    database: `${databaseUrl.host}${databaseUrl.pathname}`,
    uploadDir: isolation.UPLOAD_DIR,
    ignoredKeys: ignoredKeys({ local, example, isolation }),
    api: { dir: apiDir, port: API_PORT, url: apiUrl, settings: { ...example, ...local, ...isolation } },
    web: { dir: path.join(root, 'web'), port: WEB_PORT, url: webUrl, settings: { VITE_API_URL: apiUrl } },
  }
}

/** Do caminho real, porque o Compose usaria o nome da pasta, e dois clones de mesmo nome dividiriam o banco. */
function composeProjectOf(root) {
  const hash = crypto.createHash('sha256').update(fs.realpathSync(root)).digest('hex')
  return `balcao-${hash.slice(0, 12)}`
}

/** Chaves preenchidas em api/.env. A vazia vale como ausente, e fica o exemplo. */
function readLocalSettings(apiDir) {
  const envFile = path.join(apiDir, '.env')
  if (!fs.existsSync(envFile)) return {}
  return Object.fromEntries(Object.entries(readEnvFile(envFile)).filter(([, value]) => value !== ''))
}

/**
 * Chaves de api/.env que a cópia não usou. O arquivo igual ao exemplo não gera aviso. Num arquivo alterado, entra
 * também o valor igual ao exemplo, porque a cópia de onde ele veio pode estar nas portas iniciais.
 */
function ignoredKeys({ local, example, isolation }) {
  const present = ISOLATION_KEYS.filter((key) => key in local)
  if (present.every((key) => local[key] === example[key])) return []
  return present.filter((key) => local[key] !== isolation[key])
}

/** Ambiente de um processo da cópia: os valores dela prevalecem sobre os do terminal. */
export function processEnv(settings, terminalEnv = process.env) {
  const env = { ...terminalEnv }
  delete env.NODE_ENV
  return { ...env, ...settings }
}

function readEnvFile(file) {
  return util.parseEnv(fs.readFileSync(file, 'utf8'))
}

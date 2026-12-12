import { compose, run } from './commands.mjs'
import { processEnv } from './copy-config.mjs'

// O Postgres sorteia este número ao criar os dados, e ele vale para todas as bases do servidor.
const QUERY = 'SELECT system_identifier::text AS id FROM pg_control_system()'
// Roda em api/, que tem o cliente do Prisma. A raiz não tem dependências.
const QUERY_BY_URL = `
  const { PrismaClient } = require('@prisma/client')
  const prisma = new PrismaClient()
  prisma.$queryRawUnsafe('${QUERY}').then(([{ id }]) => {
    console.log(id)
    return prisma.$disconnect()
  })
`

/**
 * Precisa vir antes de qualquer escrita: DATABASE_URL pode apontar para outro servidor, e no Docker Desktop
 * outro programa pode atender na porta do container sem que o Docker acuse.
 */
export function assertContainerDatabase(config) {
  assertSameServer(config, { containerId: readFromContainer(config), urlId: readFromUrl(config) })
}

/** `urlId` é nulo quando o servidor de DATABASE_URL não pôde ser consultado. */
export function assertSameServer({ database, db }, { containerId, urlId }) {
  if (urlId === containerId) return
  const problem =
    urlId === null
      ? `não foi possível consultar o banco ${database}.`
      : `o banco ${database} não é o Postgres do container desta cópia.`
  throw new Error(
    `${problem} Nenhum banco foi alterado. Confira DATABASE_URL em api/.env: ela precisa apontar para o container, ` +
      `em localhost:${db.port}, com usuário e senha válidos. Se já aponta, outro programa ` +
      'pode estar atendendo nessa porta: libere a porta. Depois, rode `npm run up` de novo.',
  )
}

function readFromContainer({ root }) {
  const psql = `psql -U "$POSTGRES_USER" -d postgres -Atc "${QUERY}"`
  return compose(root, ['exec', '-T', 'db', 'sh', '-c', psql], {
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
  }).trim()
}

function readFromUrl({ api }) {
  // A base da cópia pode ainda não existir, porque quem a cria é a migração. Esta existe em todo servidor.
  const url = new URL(api.settings.DATABASE_URL)
  url.pathname = '/postgres'
  try {
    return run(process.execPath, ['-e', QUERY_BY_URL], {
      cwd: api.dir,
      env: processEnv({ ...api.settings, DATABASE_URL: url.href }),
      // O erro do Prisma fica de fora porque pode trazer o usuário do banco.
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
    }).trim()
  } catch {
    return null
  }
}

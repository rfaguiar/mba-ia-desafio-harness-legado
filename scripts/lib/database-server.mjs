import { compose, isContainerRunning, run } from './commands.mjs'
import { processEnv } from './copy-config.mjs'
import { PortTakenError } from './ports.mjs'
import { isPortFree } from './readiness.mjs'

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
 * Sobe o container do banco. A falha do Compose é porta tomada quando o container não ficou no ar e outro
 * ocupa a porta: assim a conferência não depende do texto de cada versão do Docker.
 */
export async function startDatabase(copy) {
  try {
    compose(copy, ['up', '-d', '--wait', 'db'])
  } catch (err) {
    if (isContainerRunning(copy, 'db') || (await isPortFree(copy.db.port))) throw err
    throw new PortTakenError('db', copy.db.port)
  }
}

/**
 * Precisa vir antes de qualquer escrita: no Docker Desktop, outro programa pode atender na porta do container
 * sem que o Docker acuse.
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
  throw new PortTakenError(
    'db',
    db.port,
    `${problem} Nenhum banco foi alterado. Outro programa pode estar atendendo na porta ${db.port}: ` +
      'libere a porta e rode `npm run up` de novo.',
  )
}

function readFromContainer(config) {
  const psql = `psql -U "$POSTGRES_USER" -d postgres -Atc "${QUERY}"`
  return compose(config, ['exec', '-T', 'db', 'sh', '-c', psql], {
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

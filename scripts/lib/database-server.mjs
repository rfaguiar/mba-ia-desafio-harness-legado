import { compose, isContainerRunning, run } from './commands.mjs'
import { processEnv } from './copy-config.mjs'
import { PortTakenError } from './ports.mjs'
import { isPortFree } from './readiness.mjs'

// O Postgres sorteia este número ao criar os dados, e ele vale para todas as bases do servidor.
const QUERY = 'SELECT system_identifier::text AS id FROM pg_control_system()'
// Roda em api/, que tem o cliente do Prisma. A raiz não tem dependências. Só o `$connect` informa o código do erro,
// e só o código sai, porque a mensagem pode trazer o usuário do banco.
const QUERY_BY_URL = `
  const { PrismaClient } = require('@prisma/client')
  const prisma = new PrismaClient()
  prisma.$connect()
    .then(() => prisma.$queryRawUnsafe('${QUERY}'))
    .then(([{ id }]) => ({ id }), (err) => ({ code: err.errorCode ?? err.code }))
    .then((answer) => {
      console.log(JSON.stringify(answer))
      return prisma.$disconnect()
    })
`
// O servidor respondeu e não aceitou a cópia: senha, base ou usuário. O Postgres do container aceita os três.
const REFUSED_BY_SERVER = ['P1000', 'P1003', 'P1010']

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

/** `urlId` é nulo quando o servidor recusou a consulta. */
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

/**
 * Id do servidor de DATABASE_URL, ou `null` quando ele recusa a cópia. Sem resposta, não dá para saber quem está na
 * porta, e a falha pode ser passageira: a subida para sem trocar de porta.
 */
function readFromUrl({ api, database, db }) {
  const { id, code } = queryByUrl(api)
  if (id) return id
  if (REFUSED_BY_SERVER.includes(code)) return null
  throw new Error(
    `não foi possível consultar o banco ${database} (${code ?? 'sem código'}). Nenhum banco foi alterado. ` +
      'Rode `npm run up` de novo. Se a falha continuar, outro programa pode estar atendendo na porta ' +
      `${db.port}: rode \`npm run down\` e depois \`npm run up\`.`,
  )
}

function queryByUrl(api) {
  // A base da cópia pode ainda não existir, porque quem a cria é a migração. Esta existe em todo servidor.
  const url = new URL(api.settings.DATABASE_URL)
  url.pathname = '/postgres'
  try {
    const output = run(process.execPath, ['-e', QUERY_BY_URL], {
      cwd: api.dir,
      env: processEnv({ ...api.settings, DATABASE_URL: url.href }),
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
    })
    return JSON.parse(output)
  } catch {
    return {}
  }
}

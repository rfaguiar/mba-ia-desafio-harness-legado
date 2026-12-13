import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { assertDatabaseUrl, ensureEnvFile, loadCopyConfig, processEnv } from './copy-config.mjs'

const EXAMPLE = `DATABASE_URL=postgresql://usuario:segredo@localhost:5432/balcao
AI_MODE=fake
OPENAI_API_KEY=
UPLOAD_DIR=/tmp/balcao/uploads
PORT=4000
`

let root
let envFile

beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-config-')))
  envFile = path.join(root, 'api/.env')
  fs.mkdirSync(path.join(root, 'api'))
  fs.writeFileSync(path.join(root, 'api/.env.example'), EXAMPLE)
})

afterEach(() => fs.rmSync(root, { recursive: true }))

test('cria o .env quando falta', () => {
  ensureEnvFile(root)
  assert.equal(fs.readFileSync(envFile, 'utf8'), EXAMPLE)
})

test('não altera um .env existente', () => {
  fs.writeFileSync(envFile, 'PORT=4500\n')
  ensureEnvFile(root)
  assert.equal(fs.readFileSync(envFile, 'utf8'), 'PORT=4500\n')
})

test('lê a configuração sem criar o .env', () => {
  assert.equal(loadCopyConfig(root).api.url, 'http://localhost:4000')
  assert.equal(fs.existsSync(envFile), false)
})

test('usa o exemplo para chave ausente', () => {
  fs.writeFileSync(envFile, 'PORT=4500\n')
  const config = loadCopyConfig(root)
  assert.equal(config.api.settings.PORT, '4500')
  assert.equal(config.api.settings.AI_MODE, 'fake')
})

test('usa o exemplo para chave vazia, para nunca apontar os anexos para a pasta da API', () => {
  fs.writeFileSync(envFile, 'UPLOAD_DIR=\n')
  assert.equal(loadCopyConfig(root).uploadDir, '/tmp/balcao/uploads')
})

test('resolve a pasta de anexos relativa a partir da API, como o processo faria', () => {
  fs.writeFileSync(envFile, 'UPLOAD_DIR=anexos\n')
  const config = loadCopyConfig(root)
  assert.equal(config.uploadDir, path.join(root, 'api/anexos'))
  assert.equal(config.api.settings.UPLOAD_DIR, path.join(root, 'api/anexos'))
})

test('ignora variável solta no terminal', () => {
  const terminal = { PATH: '/bin', PORT: '9999', AI_MODE: 'openai', OPENAI_API_KEY: 'x', NODE_ENV: 'production' }
  const env = processEnv(loadCopyConfig(root).api.settings, terminal)
  assert.equal(env.PORT, '4000')
  assert.equal(env.AI_MODE, 'fake')
  assert.equal(env.OPENAI_API_KEY, '')
  assert.equal(env.NODE_ENV, undefined)
  assert.equal(env.PATH, '/bin')
})

test('aponta o front para a API da cópia', () => {
  fs.writeFileSync(envFile, 'PORT=4500\n')
  assert.equal(loadCopyConfig(root).web.settings.VITE_API_URL, 'http://localhost:4500')
})

test('informa a porta da API mesmo quando ela é a padrão do HTTP', () => {
  fs.writeFileSync(envFile, 'PORT=80\n')
  assert.equal(loadCopyConfig(root).api.port, '80')
})

test('informa o banco sem credenciais', () => {
  assert.equal(loadCopyConfig(root).database, 'localhost:5432/balcao')
})

test('informa a porta que o container publica, e não a de DATABASE_URL', () => {
  fs.writeFileSync(envFile, 'DATABASE_URL=postgresql://usuario:segredo@localhost:6000/balcao\n')
  assert.equal(loadCopyConfig(root).db.port, '5432')
})

test('aceita as duas formas de URL do Postgres', () => {
  for (const scheme of ['postgresql', 'postgres']) {
    fs.writeFileSync(envFile, `DATABASE_URL=${scheme}://usuario:segredo@localhost:5432/balcao\n`)
    assertDatabaseUrl(loadCopyConfig(root))
  }
})

test('recusa DATABASE_URL inválida sem mostrar o valor', () => {
  // Ainda é uma URL para o Node, com a senha no lugar do caminho.
  const withoutScheme = 'usuario:segredo@localhost:5432/balcao'
  for (const value of ['segredo', withoutScheme, 'postgresql://usuario:segredo@localhost:porta/balcao']) {
    fs.writeFileSync(envFile, `DATABASE_URL=${value}\n`)
    assert.throws(
      () => assertDatabaseUrl(loadCopyConfig(root)),
      ({ message }) => /DATABASE_URL em api\/\.env/.test(message) && !/usuario|segredo/.test(message),
    )
  }
})

function createRoot(dir) {
  fs.mkdirSync(path.join(dir, 'api'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'api/.env.example'), EXAMPLE)
  return dir
}

test('deriva o mesmo projeto do Compose para o mesmo caminho, mesmo por um atalho', () => {
  const link = `${root}-atalho`
  fs.symlinkSync(root, link)
  try {
    const project = loadCopyConfig(root).composeProject
    assert.match(project, /^balcao-[0-9a-f]{12}$/)
    assert.equal(loadCopyConfig(root).composeProject, project)
    assert.equal(loadCopyConfig(link).composeProject, project)
  } finally {
    fs.rmSync(link)
  }
})

test('separa os projetos de pastas de mesmo nome', () => {
  const first = createRoot(path.join(root, 'um/balcao'))
  const second = createRoot(path.join(root, 'outro/balcao'))
  assert.notEqual(loadCopyConfig(first).composeProject, loadCopyConfig(second).composeProject)
})

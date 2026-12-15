import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { ensureEnvFile, ensureUploadDir, loadCopyConfig, processEnv } from './copy-config.mjs'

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

test('usa o exemplo para chave ausente ou vazia', () => {
  fs.writeFileSync(envFile, 'OPENAI_API_KEY=x\nAI_MODE=\n')
  const { settings } = loadCopyConfig(root).api
  assert.equal(settings.OPENAI_API_KEY, 'x')
  assert.equal(settings.AI_MODE, 'fake')
  assert.equal(settings.PORT, '4000')
})

test('guarda os anexos dentro da cópia', () => {
  const config = loadCopyConfig(root)
  assert.equal(config.uploadDir, path.join(root, '.balcao/uploads'))
  assert.equal(config.api.settings.UPLOAD_DIR, path.join(root, '.balcao/uploads'))
})

test('cria a pasta de anexos que a subida informa, e preserva o que já está nela', () => {
  const config = loadCopyConfig(root)
  ensureUploadDir(config)
  assert.ok(fs.statSync(config.uploadDir).isDirectory())
  fs.writeFileSync(path.join(config.uploadDir, 'anexo.txt'), 'anexo')
  ensureUploadDir(config)
  assert.equal(fs.readFileSync(path.join(config.uploadDir, 'anexo.txt'), 'utf8'), 'anexo')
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

test('informa o banco sem credenciais', () => {
  assert.equal(loadCopyConfig(root).database, 'localhost:5432/balcao')
})

const FROM_ANOTHER_COPY = `PORT=4500
DATABASE_URL=postgresql://outro:outrasenha@localhost:6000/outra
UPLOAD_DIR=/tmp/outra/uploads
WEB_ORIGIN=http://localhost:5999
`

test('ignora os valores de isolamento do .env', () => {
  fs.writeFileSync(envFile, FROM_ANOTHER_COPY)
  const config = loadCopyConfig(root)
  assert.equal(config.api.settings.PORT, '4000')
  assert.equal(config.api.settings.DATABASE_URL, 'postgresql://usuario:segredo@localhost:5432/balcao')
  assert.equal(config.api.settings.UPLOAD_DIR, path.join(root, '.balcao/uploads'))
  assert.equal(config.api.settings.WEB_ORIGIN, 'http://localhost:5173')
  assert.equal(config.api.url, 'http://localhost:4000')
  assert.equal(config.db.port, '5432')
})

test('lista as chaves ignoradas sem os valores', () => {
  fs.writeFileSync(envFile, FROM_ANOTHER_COPY)
  assert.deepEqual(loadCopyConfig(root).ignoredKeys, ['PORT', 'DATABASE_URL', 'UPLOAD_DIR', 'WEB_ORIGIN'])
})

test('não avisa sobre o .env igual ao exemplo, mesmo com chave vazia', () => {
  assert.deepEqual(loadCopyConfig(root).ignoredKeys, [])
  ensureEnvFile(root)
  assert.deepEqual(loadCopyConfig(root).ignoredKeys, [])
  fs.writeFileSync(envFile, 'PORT=\nDATABASE_URL=\nAI_MODE=openai\n')
  assert.deepEqual(loadCopyConfig(root).ignoredKeys, [])
})

test('lista só a chave cujo valor não é o da cópia', () => {
  fs.writeFileSync(envFile, EXAMPLE.replace('/tmp/balcao/uploads', '/outra/.balcao/uploads'))
  assert.deepEqual(loadCopyConfig(root).ignoredKeys, ['UPLOAD_DIR'])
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

function savePorts(ports) {
  fs.mkdirSync(path.join(root, '.balcao'), { recursive: true })
  fs.writeFileSync(path.join(root, '.balcao/ports.json'), JSON.stringify(ports))
}

test('monta os endereços com as portas da cópia', () => {
  savePorts({ api: 4001, web: 5174, db: 5433 })
  const config = loadCopyConfig(root)
  assert.equal(config.api.url, 'http://localhost:4001')
  assert.equal(config.web.url, 'http://localhost:5174')
  assert.equal(config.database, 'localhost:5433/balcao')
  assert.deepEqual([config.api.port, config.web.port, config.db.port], ['4001', '5174', '5433'])
  assert.equal(config.api.settings.PORT, '4001')
  assert.equal(config.api.settings.DATABASE_URL, 'postgresql://usuario:segredo@localhost:5433/balcao')
})

test('liga front e API da mesma cópia', () => {
  savePorts({ api: 4001, web: 5174, db: 5433 })
  const config = loadCopyConfig(root)
  assert.equal(config.web.settings.VITE_API_URL, 'http://localhost:4001')
  assert.equal(config.api.settings.WEB_ORIGIN, 'http://localhost:5174')
})

// A cópia de onde o arquivo veio está nas portas iniciais, que são também os valores do exemplo.
test('avisa sobre os três valores de um .env vindo da primeira cópia', () => {
  savePorts({ api: 4001, web: 5174, db: 5433 })
  fs.writeFileSync(envFile, EXAMPLE.replace('/tmp/balcao/uploads', '/copia-a/.balcao/uploads'))
  assert.deepEqual(loadCopyConfig(root).ignoredKeys, ['PORT', 'DATABASE_URL', 'UPLOAD_DIR'])
})

test('lista as ferramentas dos gates como parte com dependências', () => {
  assert.equal(loadCopyConfig(root).gates.dir, path.join(root, 'gates'))
})

test('lista a suíte caixa-preta como parte com dependências', () => {
  assert.equal(loadCopyConfig(root).blackbox.dir, path.join(root, 'blackbox'))
})

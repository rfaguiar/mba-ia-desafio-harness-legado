import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { pendingWork, prepareDependencies } from './dependencies.mjs'

let dir

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-deps-'))
  write('package-lock.json', '{"v":1}')
  write('prisma/schema.prisma', 'model A {}')
})

afterEach(() => fs.rmSync(dir, { recursive: true }))

function write(file, content) {
  const target = path.join(dir, file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, content)
}

// Faz o papel do npm: `npm ci` apaga e recria node_modules.
function fakeRun(command) {
  if (command !== 'npm') return
  fs.rmSync(path.join(dir, 'node_modules'), { recursive: true, force: true })
  fs.mkdirSync(path.join(dir, 'node_modules'))
}

function failOn(failing) {
  return (command) => {
    fakeRun(command)
    if (command.endsWith(failing)) throw new Error('falhou')
  }
}

test('instala quando node_modules falta', () => {
  assert.deepEqual(pendingWork(dir), { install: true, generate: true })
})

test('instala quando não há marca', () => {
  fs.mkdirSync(path.join(dir, 'node_modules'))
  assert.deepEqual(pendingWork(dir), { install: true, generate: true })
})

test('pula quando a marca confere', () => {
  prepareDependencies(dir, { run: fakeRun })
  assert.deepEqual(pendingWork(dir), { install: false, generate: false })
})

test('instala quando o lockfile muda', () => {
  prepareDependencies(dir, { run: fakeRun })
  write('package-lock.json', '{"v":2}')
  assert.deepEqual(pendingWork(dir), { install: true, generate: true })
})

test('gera o cliente quando o schema muda', () => {
  prepareDependencies(dir, { run: fakeRun })
  write('prisma/schema.prisma', 'model B {}')
  assert.deepEqual(pendingWork(dir), { install: false, generate: true })
})

test('não gera cliente onde não há schema', () => {
  fs.rmSync(path.join(dir, 'prisma'), { recursive: true })
  assert.deepEqual(pendingWork(dir), { install: true, generate: false })
  prepareDependencies(dir, { run: fakeRun })
  assert.deepEqual(pendingWork(dir), { install: false, generate: false })
})

test('não grava marca quando a instalação falha', () => {
  assert.throws(() => prepareDependencies(dir, { run: failOn('npm') }), /falhou/)
  assert.equal(fs.existsSync(path.join(dir, 'node_modules/.balcao-install.json')), false)
  assert.deepEqual(pendingWork(dir), { install: true, generate: true })
})

test('repete só a geração quando ela falha', () => {
  assert.throws(() => prepareDependencies(dir, { run: failOn('prisma') }), /falhou/)
  assert.deepEqual(pendingWork(dir), { install: false, generate: true })
})

test('instala as dependências de desenvolvimento mesmo em produção', () => {
  const calls = []
  prepareDependencies(dir, {
    run(command, args) {
      calls.push([command, ...args])
      fakeRun(command)
    },
  })
  assert.deepEqual(calls[0].slice(0, 2), ['npm', 'ci'])
  assert.ok(calls[0].includes('--include=dev'))
})

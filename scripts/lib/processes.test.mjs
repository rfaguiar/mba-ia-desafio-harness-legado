import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { findProcesses, startProcess, stopProcess } from './processes.mjs'
import { waitFor } from './readiness.mjs'
import { cleanUp, createTestCopy } from './test-processes.mjs'

const IDLE = 'setInterval(() => {}, 1000)'
const PARENT = `
  const { spawn } = require('node:child_process')
  spawn(process.execPath, [__dirname + '/idle.cjs'], { stdio: 'inherit' })
  ${IDLE}
`
const STUBBORN = `process.on('SIGTERM', () => {}); console.log('surdo'); ${IDLE}`
// O filho roda sem arquivo: o comando dele não traz a pasta da cópia, e só o do pai identifica o grupo.
const DEAF_CHILD = `
  const { spawn } = require('node:child_process')
  spawn(process.execPath, ['-e', ${JSON.stringify(STUBBORN)}], { stdio: 'inherit' })
  ${IDLE}
`

let copy

beforeEach(() => {
  copy = createTestCopy('balcao cópia-')
  const bin = path.join(copy.root, 'api/node_modules')
  fs.mkdirSync(bin, { recursive: true })
  fs.writeFileSync(path.join(bin, 'idle.cjs'), IDLE)
  fs.writeFileSync(path.join(bin, 'parent.cjs'), PARENT)
  fs.writeFileSync(path.join(bin, 'stubborn.cjs'), STUBBORN)
  fs.writeFileSync(path.join(bin, 'deaf-child.cjs'), DEAF_CHILD)
})

afterEach(cleanUp)

function start(script) {
  return startProcess(copy, {
    name: 'alvo',
    command: process.execPath,
    args: [path.join(copy.root, 'api/node_modules', script)],
    cwd: copy.root,
    env: process.env,
    fingerprint: 'x',
  })
}

function startOutsider() {
  return spawn(process.execPath, ['-e', IDLE], { detached: true, stdio: 'ignore' })
}

function register(pgid) {
  fs.mkdirSync(copy.stateDir, { recursive: true })
  fs.writeFileSync(path.join(copy.stateDir, 'processes.json'), JSON.stringify({ alvo: { pgid, fingerprint: 'x' } }))
}

// Um processo encerrado pode seguir como zumbi (`Z`) até o pai recolher o resultado.
function isAlive(pid) {
  const state = spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim()
  return state !== '' && !state.startsWith('Z')
}

async function waitForProcesses(count) {
  assert.ok(await waitFor(() => findProcesses(copy, 'alvo').length === count, { timeoutMs: 5000 }))
  return findProcesses(copy, 'alvo').map(({ pid }) => pid)
}

test('reconhece o processo que iniciou', async () => {
  const { pgid } = start('idle.cjs')
  assert.deepEqual(await waitForProcesses(1), [pgid])
})

test('encerra o grupo inteiro', async () => {
  start('parent.cjs')
  const pids = await waitForProcesses(2)
  await stopProcess(copy, 'alvo')
  assert.deepEqual(pids.map(isAlive), [false, false])
  assert.deepEqual(findProcesses(copy, 'alvo'), [])
})

test('encerra filho cujo pai já morreu', async () => {
  const { pgid } = start('parent.cjs')
  const child = (await waitForProcesses(2)).find((pid) => pid !== pgid)
  process.kill(pgid, 'SIGKILL')
  assert.deepEqual(await waitForProcesses(1), [child])
  await stopProcess(copy, 'alvo')
  assert.equal(isAlive(child), false)
})

test('força o término de quem ignora o pedido', async () => {
  const { pgid, logFile } = start('stubborn.cjs')
  assert.ok(await waitFor(() => fs.readFileSync(logFile, 'utf8').includes('surdo'), { timeoutMs: 5000 }))
  await stopProcess(copy, 'alvo', { graceMs: 200 })
  assert.equal(isAlive(pgid), false)
})

test('força o término do filho que ignora o pedido depois que o pai identificável sai', async () => {
  const { pgid, logFile } = start('deaf-child.cjs')
  assert.ok(await waitFor(() => fs.readFileSync(logFile, 'utf8').includes('surdo'), { timeoutMs: 5000 }))
  const child = (await waitForProcesses(2)).find((pid) => pid !== pgid)
  await stopProcess(copy, 'alvo', { graceMs: 200 })
  assert.deepEqual([pgid, child].map(isAlive), [false, false])
})

test('não encerra processo de fora da cópia', async () => {
  const outsider = startOutsider()
  register(outsider.pid)
  assert.deepEqual(findProcesses(copy, 'alvo'), [])
  await stopProcess(copy, 'alvo')
  assert.equal(isAlive(outsider.pid), true)
})

test('não encerra processo de uma cópia guardada dentro desta', async () => {
  const nested = path.join(copy.root, '.claude/worktrees/outra/api/node_modules')
  fs.mkdirSync(nested, { recursive: true })
  fs.writeFileSync(path.join(nested, 'idle.cjs'), IDLE)
  const outsider = spawn(process.execPath, [path.join(nested, 'idle.cjs')], { detached: true, stdio: 'ignore' })
  register(outsider.pid)
  await stopProcess(copy, 'alvo')
  assert.equal(isAlive(outsider.pid), true)
})

test('ignora registro de processo morto', async () => {
  const { pgid } = start('idle.cjs')
  await waitForProcesses(1)
  process.kill(pgid, 'SIGKILL')
  await waitForProcesses(0)
  await stopProcess(copy, 'alvo')
  assert.equal(fs.readFileSync(path.join(copy.stateDir, 'processes.json'), 'utf8').includes('alvo'), false)
})

test('ignora identificador inválido no registro', async () => {
  for (const pgid of [0, 1, -1, null, 'x']) {
    register(pgid)
    assert.deepEqual(findProcesses(copy, 'alvo'), [])
    await stopProcess(copy, 'alvo')
  }
})

test('mantém o registro quando a listagem de processos falha', async () => {
  start('idle.cjs')
  const bin = path.join(copy.root, 'bin')
  fs.mkdirSync(bin)
  fs.writeFileSync(path.join(bin, 'ps'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  const originalPath = process.env.PATH
  process.env.PATH = bin
  try {
    await assert.rejects(stopProcess(copy, 'alvo'), /listar os processos/)
  } finally {
    process.env.PATH = originalPath
  }
  assert.equal(findProcesses(copy, 'alvo').length, 1)
})

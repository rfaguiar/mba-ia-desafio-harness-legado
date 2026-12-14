import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { runTool } from '../lib/tool.mjs'
import { createProject } from './project.mjs'

/** Está rodando. Um processo já encerrado e ainda não recolhido não conta. */
function isAlive(pid) {
  try {
    process.kill(pid, 0)
  } catch {
    return false
  }
  return !fs.existsSync(`/proc/${pid}/stat`) || !/\) [ZX] /.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8'))
}

async function until(condition, limit = 20000) {
  for (const start = Date.now(); Date.now() - start < limit; await wait(50)) if (condition()) return true
  return false
}

const written = (file) => fs.existsSync(file) && fs.readFileSync(file, 'utf8') !== ''

test('encerra também os processos que a ferramenta abriu quando ela passa do tempo', async (t) => {
  const project = createProject()
  t.after(project.remove)
  const pidFile = path.join(project.root, 'pid')
  const worker = `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); setInterval(() => {}, 1000)`
  const script = `require('child_process').spawn(process.execPath, ['-e', ${JSON.stringify(worker)}], { stdio: 'ignore' }); setInterval(() => {}, 1000)`

  await assert.rejects(runTool(process.execPath, ['-e', script], { cwd: project.root, timeout: 1500 }), /não terminou/)

  assert.ok(written(pidFile))
  const pid = Number(fs.readFileSync(pidFile, 'utf8'))
  t.after(() => isAlive(pid) && process.kill(pid, 'SIGKILL'))
  assert.ok(await until(() => !isAlive(pid), 3000), 'o processo aberto pela ferramenta continua vivo')
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  test(`encerra as ferramentas quando o comando é interrompido: ${signal}`, async (t) => {
    const project = createProject({ 'temporaria/.manter': '' })
    t.after(project.remove)
    const pidFile = path.join(project.root, 'pid')
    project.write(
      'api/src/preso.test.ts',
      `import fs from 'node:fs'\nimport { it } from 'vitest'\nit('prende', async () => {\n  fs.writeFileSync(${JSON.stringify(pidFile)}, String(process.pid))\n  await new Promise(() => setInterval(() => {}, 1000))\n}, 600000)\n`,
    )
    const env = { ...process.env, TMPDIR: path.join(project.root, 'temporaria') }
    const command = spawn(process.execPath, ['gates/run.mjs', 'G3'], { cwd: project.root, env, stdio: 'ignore' })
    const ended = new Promise((resolve) => command.on('exit', (code, by) => resolve({ code, by })))
    t.after(() => command.kill('SIGKILL'))
    assert.ok(await until(() => written(pidFile)), 'o teste não chegou a rodar')
    const pid = Number(fs.readFileSync(pidFile, 'utf8'))
    t.after(() => isAlive(pid) && process.kill(pid, 'SIGKILL'))

    command.kill(signal)

    assert.deepEqual(await ended, { code: null, by: signal })
    assert.ok(await until(() => !isAlive(pid), 3000), 'o processo do Vitest continua vivo')
    const left = fs.readdirSync(env.TMPDIR).filter((name) => name.startsWith('balcao-'))
    assert.deepEqual(left, [], 'ficou pasta temporária')
  })
}

import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const EXAMPLES = fileURLToPath(new URL('../examples.mjs', import.meta.url))
const TOOL = fileURLToPath(new URL('../lib/tool.mjs', import.meta.url))
const INTERRUPT = fileURLToPath(new URL('../lib/interrupt.mjs', import.meta.url))
const ORPHAN_AFTER = 1500

// Gates falsos: cada arquivo de api/src e web/src que começa com `// regra=<ID>` vira a linha `<ID> <arquivo>`. Com o
// arquivo `espera` na raiz, eles ficam presos depois de avisar que começaram e, se ninguém os encerrar, gravam `orfao`.
const FAKE_GATES = `import fs from 'node:fs'
const ORPHAN_AFTER = ${ORPHAN_AFTER}
const list = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map((f) => dir + '/' + f).filter((f) => fs.statSync(f).isFile()) : []
const lines = [...list('api/src'), ...list('web/src')].flatMap((file) => {
  const [, rule] = fs.readFileSync(file, 'utf8').match(/^\\/\\/ regra=(G\\d+)/) ?? []
  return rule ? [rule + ' ' + file] : []
})
if (fs.existsSync('espera') && lines.length > 0) {
  fs.writeFileSync('comecou', '')
  setTimeout(() => fs.writeFileSync('orfao', ''), ORPHAN_AFTER)
  setInterval(() => {}, 1000)
} else if (lines.length > 0) {
  console.log('Violações:\\n' + lines.sort().join('\\n'))
  process.exitCode = 1
} else console.log('Nenhuma violação.')
`

// Gates falsos que, como o run.mjs, rodam a verificação numa ferramenta aberta por `runTool`, em grupo próprio. A
// ferramenta avisa que começou e, se sobreviver à interrupção, grava `orfao`. Na interrupção, os gates demoram a
// terminar e gravam em `gates-saiu` se o exemplo ainda estava aplicado nesse momento.
const TOOL_GATES = `import fs from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { onInterrupt } from ${JSON.stringify(INTERRUPT)}
import { runTool } from ${JSON.stringify(TOOL)}
const tool = "const fs = require('fs'); fs.writeFileSync('comecou', String(process.pid)); setTimeout(() => fs.writeFileSync('orfao', ''), ${ORPHAN_AFTER}); setInterval(() => {}, 1000)"
if (fs.existsSync('espera') && fs.existsSync('web/src')) {
  onInterrupt(() => wait(300).then(() => fs.writeFileSync('gates-saiu', String(fs.existsSync('web/src')))))
  await runTool(process.execPath, ['-e', tool]).catch(() => {})
}
else if (fs.existsSync('web/src')) {
  console.log('Violações:\\nG11 web/src/novo/fundo/a.ts')
  process.exitCode = 1
} else console.log('Nenhuma violação.')
`

/** Um exemplo no formato do kit: manifesto e modelos em `arquivos/`, com o caminho de destino espelhado. */
function example(name, rule, cites, files) {
  return {
    [`gates/exemplos/${name}/manifesto`]: `regra=${rule}\ncita=${cites}\n`,
    ...Object.fromEntries(Object.entries(files).map(([file, code]) => [`gates/exemplos/${name}/arquivos/${file}.modelo`, code])),
  }
}

const GOOD = {
  ...example('G11-bom', 'G11', 'web/src/novo/fundo/a.ts', { 'web/src/novo/fundo/a.ts': '// regra=G11\n' }),
  ...example('G14-bom', 'G14', 'api/src/domain/b.ts', { 'api/src/domain/b.ts': '// regra=G14\n' }),
}

function git(root, ...args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

/** Repositório Git limpo, com os gates falsos e os arquivos dados versionados. */
function createRepo(t, files) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-exemplos-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  for (const [file, content] of Object.entries({ 'gates-falsos.mjs': FAKE_GATES, 'api/src/domain/c.ts': '\n', ...files })) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    fs.writeFileSync(path.join(root, file), content)
  }
  git(root, 'init', '-q')
  git(root, 'add', '.')
  git(root, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'base')
  return root
}

const args = (root, ids) => [EXAMPLES, '--raiz', root, '--gates', `${process.execPath} gates-falsos.mjs`, ...ids]

function runExamples(root, ...ids) {
  const result = spawnSync(process.execPath, args(root, ids), { cwd: root, encoding: 'utf8' })
  return { code: result.status, output: result.stdout + result.stderr }
}

test('classifica como barrada só com a linha exata e código de erro', (t) => {
  const root = createRepo(t, {
    ...GOOD,
    ...example('G12-outra-regra', 'G12', 'api/src/services/d.ts', { 'api/src/services/d.ts': '// regra=G4\n' }),
    ...example('G13-nao-falha', 'G13', 'web/src/e.ts', { 'web/src/e.ts': 'export {}\n' }),
  })

  const all = runExamples(root)
  assert.equal(all.code, 1, all.output)
  assert.match(all.output, /Linha de base: gates passaram\./)
  assert.match(all.output, /^G11 G11-bom: barrada$/m)
  assert.match(all.output, /^G14 G14-bom: barrada$/m)
  assert.match(all.output, /^G12 G12-outra-regra: sem a linha "G12 api\/src\/services\/d\.ts"$/m)
  assert.match(all.output, /^G13 G13-nao-falha: NÃO BARRADA$/m)
  assert.match(all.output, /^Logs: /m)

  const good = runExamples(root, 'G11', 'G14')
  assert.equal(good.code, 0, good.output)
  assert.doesNotMatch(good.output, /G12|G13/)
  assert.match(good.output, /Resultado: todos os exemplos foram barrados\./)
})

test('falha quando a linha de base falha, e roda os exemplos mesmo assim', (t) => {
  const root = createRepo(t, { ...GOOD, 'web/src/quebrado.ts': '// regra=G2\n' })

  const { code, output } = runExamples(root)

  assert.equal(code, 1, output)
  assert.match(output, /Linha de base: gates falharam/)
  assert.match(output, /^G11 G11-bom: barrada$/m)
  assert.match(output, /linha de base falhou, então o resultado não vale/)
})

test('desfaz o exemplo e as pastas que criou', (t) => {
  const root = createRepo(t, GOOD)

  const { code, output } = runExamples(root)

  assert.equal(code, 0, output)
  assert.equal(git(root, 'status', '--porcelain', '--ignored'), '')
  assert.ok(!fs.existsSync(path.join(root, 'web/src')))
  assert.ok(fs.existsSync(path.join(root, 'api/src/domain/c.ts')))
})

test('recusa rodar com o repositório sujo', (t) => {
  const root = createRepo(t, GOOD)
  fs.writeFileSync(path.join(root, 'pendente.txt'), 'x')

  const { code, output } = runExamples(root)

  assert.equal(code, 1, output)
  assert.match(output, /pendente\.txt/)
  assert.doesNotMatch(output, /barrada/)
  assert.equal(git(root, 'status', '--porcelain'), '?? pendente.txt\n')
})

test('não sobrescreve arquivo que já existe', (t) => {
  const root = createRepo(t, { ...GOOD, 'api/src/domain/b.ts': 'original\n' })

  const { code, output } = runExamples(root)

  assert.equal(code, 1, output)
  assert.match(output, /^G14 G14-bom: pulado/m)
  assert.match(output, /^G11 G11-bom: barrada$/m)
  assert.equal(fs.readFileSync(path.join(root, 'api/src/domain/b.ts'), 'utf8'), 'original\n')
  assert.equal(git(root, 'status', '--porcelain'), '')
})

test('recusa regra fora de G11 a G14, com a lista válida', (t) => {
  const root = createRepo(t, GOOD)

  const { code, output } = runExamples(root, 'G11', 'G4')

  assert.equal(code, 1, output)
  assert.match(output, /Regra desconhecida: G4\. Regras válidas: G11, G12, G13, G14\./)
})

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  test(`encerra os gates e desfaz o exemplo em andamento na interrupção: ${signal}`, async (t) => {
    const root = createRepo(t, { ...GOOD, espera: '' })
    const command = spawn(process.execPath, args(root, []), { cwd: root, stdio: 'ignore' })
    const ended = new Promise((resolve) => command.on('exit', (code, by) => resolve({ code, by })))
    t.after(() => command.kill('SIGKILL'))
    const started = path.join(root, 'comecou')
    for (const start = Date.now(); !fs.existsSync(started) && Date.now() - start < 20000; ) await wait(50)
    assert.ok(fs.existsSync(started), 'o exemplo não chegou a ser aplicado')
    fs.rmSync(started)

    command.kill(signal)

    assert.deepEqual(await ended, { code: null, by: signal })
    assert.equal(git(root, 'status', '--porcelain'), '')
    await wait(ORPHAN_AFTER + 500)
    assert.ok(!fs.existsSync(path.join(root, 'orfao')), 'os gates continuaram rodando depois da interrupção')
  })
}

test('encerra as ferramentas abertas pelos gates antes de desfazer o exemplo na interrupção', async (t) => {
  const root = createRepo(t, { ...GOOD, 'gates-ferramenta.mjs': TOOL_GATES, espera: '', '.gitignore': 'gates-saiu\n' })
  const gates = `${process.execPath} gates-ferramenta.mjs`
  const command = spawn(process.execPath, [EXAMPLES, '--raiz', root, '--gates', gates, 'G11'], { cwd: root, stdio: 'ignore' })
  const ended = new Promise((resolve) => command.on('exit', (code, by) => resolve({ code, by })))
  t.after(() => command.kill('SIGKILL'))
  const started = path.join(root, 'comecou')
  const pid = () => (fs.existsSync(started) ? Number(fs.readFileSync(started, 'utf8')) : 0)
  for (const start = Date.now(); !pid() && Date.now() - start < 20000; ) await wait(50)
  const tool = pid()
  assert.ok(tool > 0, 'a ferramenta não chegou a rodar')
  t.after(() => {
    try {
      process.kill(tool, 'SIGKILL')
    } catch {
      // Já terminou.
    }
  })
  fs.rmSync(started)

  command.kill('SIGINT')

  assert.deepEqual(await ended, { code: null, by: 'SIGINT' })
  assert.equal(git(root, 'status', '--porcelain'), '')
  await wait(ORPHAN_AFTER + 500)
  assert.ok(!fs.existsSync(path.join(root, 'orfao')), 'a ferramenta aberta pelos gates continuou rodando')
  const exited = path.join(root, 'gates-saiu')
  assert.equal(fs.existsSync(exited) && fs.readFileSync(exited, 'utf8'), 'true', 'o exemplo foi desfeito antes de os gates terminarem')
})

// Aplica cada exemplo de violação das regras próprias, roda os gates, confere a linha da regra e desfaz.
// Uso: node gates/examples.mjs [--raiz <pasta>] [--gates "<comando>"] [G11 G12 G13 G14]
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { onInterrupt } from './lib/interrupt.mjs'
import { runTool } from './lib/tool.mjs'

const RULES = ['G11', 'G12', 'G13', 'G14']
const GATES_TIMEOUT = 20 * 60 * 1000
// Tempo para os gates encerrarem as próprias ferramentas antes do SIGKILL, já que elas rodam em grupos separados.
const GATES_GRACE = 10 * 1000

function parseArgs(args) {
  const options = { root: fileURLToPath(new URL('..', import.meta.url)), gates: 'npm run gates', ids: [] }
  for (let index = 0; index < args.length; index++) {
    if (args[index] === '--raiz') options.root = args[++index]
    else if (args[index] === '--gates') options.gates = args[++index]
    else options.ids.push(args[index])
  }
  const unknown = options.ids.filter((id) => !RULES.includes(id))
  if (unknown.length > 0) throw new Error(`Regra desconhecida: ${unknown.join(', ')}. Regras válidas: ${RULES.join(', ')}.`)
  return { ...options, root: fs.realpathSync(options.root) }
}

function gitStatus(root) {
  const result = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`Não foi possível ler o git status em ${root}.\n${result.stderr}`)
  return result.stdout.trimEnd()
}

/** Um campo `chave=valor` do manifesto. */
function field(manifest, key) {
  return manifest.match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1].trim()
}

/** Os exemplos pedidos, cada um com a regra, o arquivo citado e os modelos a copiar. */
function loadExamples(root, ids) {
  const folder = path.join(root, 'gates/exemplos')
  return fs
    .readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(folder, entry.name, 'manifesto')))
    .map(({ name }) => {
      const manifest = fs.readFileSync(path.join(folder, name, 'manifesto'), 'utf8')
      const files = path.join(folder, name, 'arquivos')
      const models = fs.existsSync(files)
        ? fs.readdirSync(files, { recursive: true }).filter((file) => file.endsWith('.modelo'))
        : []
      return {
        name,
        rule: field(manifest, 'regra'),
        cites: field(manifest, 'cita'),
        copies: models.sort().map((model) => ({ from: path.join(files, model), to: model.slice(0, -'.modelo'.length) })),
      }
    })
    .filter(({ rule }) => ids.length === 0 || ids.includes(rule))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Copia os modelos e devolve como desfazer: apagar as cópias e as pastas que a cópia criou. */
function apply(root, copies) {
  const files = []
  const folders = []
  const undo = () => {
    for (const file of files.splice(0)) fs.rmSync(file, { force: true })
    for (const folder of folders.splice(0).reverse()) fs.rmSync(folder, { recursive: true, force: true })
  }
  try {
    for (const { from, to } of copies) {
      const target = path.join(root, to)
      let missing = path.dirname(target)
      while (!fs.existsSync(path.dirname(missing))) missing = path.dirname(missing)
      if (!fs.existsSync(missing)) folders.push(missing)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(from, target, fs.constants.COPYFILE_EXCL)
      files.push(target)
    }
  } catch (err) {
    undo()
    throw err
  }
  return undo
}

/** A lista final de violações: o bloco de linhas `ID arquivo` no fim da saída. */
function finalList(output) {
  const lines = output.trimEnd().split('\n')
  let start = lines.length
  while (start > 0 && /^G\d+ \S/.test(lines[start - 1])) start--
  return lines.slice(start)
}

async function runGates(root, gates, log) {
  const options = { cwd: root, timeout: GATES_TIMEOUT, grace: GATES_GRACE }
  const { code, stdout, stderr } = await runTool('sh', ['-c', gates], options)
  const output = stdout + stderr
  fs.writeFileSync(log, output)
  return { code, output }
}

async function runExample(root, gates, logs, example) {
  const taken = example.copies.filter(({ to }) => fs.existsSync(path.join(root, to)))
  if (taken.length > 0) return `pulado (já existe ${taken.map(({ to }) => to).join(', ')})`
  const undo = apply(root, example.copies)
  const forget = onInterrupt(undo)
  try {
    const { code, output } = await runGates(root, gates, path.join(logs, `${example.name}.log`))
    const expected = `${example.rule} ${example.cites}`
    if (code !== 0 && finalList(output).includes(expected)) return 'barrada'
    return code === 0 ? 'NÃO BARRADA' : `sem a linha "${expected}"`
  } finally {
    forget()
    undo()
  }
}

async function main(args) {
  const { root, gates, ids } = parseArgs(args)
  const pending = gitStatus(root)
  if (pending) {
    console.error(`O repositório precisa estar com o git status limpo. Nada foi aplicado. Pendências:\n${pending}`)
    return 1
  }
  const examples = loadExamples(root, ids)
  if (examples.length === 0) throw new Error(`Nenhum exemplo em gates/exemplos para ${ids.join(', ') || 'as regras próprias'}.`)
  const logs = fs.mkdtempSync(path.join(os.tmpdir(), 'gates-exemplos-'))

  console.log('Linha de base: rodando os gates sem exemplo aplicado...')
  const base = await runGates(root, gates, path.join(logs, 'linha-de-base.log'))
  console.log(base.code === 0 ? 'Linha de base: gates passaram.' : `Linha de base: gates falharam (código ${base.code}).`)

  const results = []
  for (const example of examples) {
    const result = await runExample(root, gates, logs, example)
    results.push(result)
    console.log(`${example.rule} ${example.name}: ${result}`)
  }

  const clean = gitStatus(root) === ''
  console.log(`Logs: ${logs}`)
  if (!clean) console.log('O repositório não voltou limpo.')
  if (base.code !== 0) console.log('A linha de base falhou, então o resultado não vale.')
  const passed = base.code === 0 && clean && results.every((result) => result === 'barrada')
  console.log(passed ? 'Resultado: todos os exemplos foram barrados.' : 'Resultado: falhou.')
  return passed ? 0 : 1
}

try {
  process.exitCode = await main(process.argv.slice(2))
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
}

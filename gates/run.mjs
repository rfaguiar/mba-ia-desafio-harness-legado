import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { formatList } from './lib/report.mjs'
import { RULES, toolsOf } from './lib/rules.mjs'
import { PARTS } from './lib/sources.mjs'
import { guard, runTool } from './lib/tool.mjs'

const ROOT = fs.realpathSync(fileURLToPath(new URL('..', import.meta.url)))
const INSTALLED = ['gates', ...PARTS]

function requestedRules(args) {
  const valid = RULES.map((rule) => rule.id)
  const unknown = args.filter((id) => !valid.includes(id))
  if (unknown.length > 0) {
    throw new Error(`Regra desconhecida: ${unknown.join(', ')}. Regras válidas: ${valid.join(', ')}.`)
  }
  return args.length > 0 ? RULES.filter((rule) => args.includes(rule.id)) : RULES
}

const INSTALL = 'Rode `npm run up` e tente de novo.'

function assertInstalled() {
  const { devDependencies } = JSON.parse(fs.readFileSync(path.join(ROOT, 'gates/package.json'), 'utf8'))
  const isMissing = (folder) => !fs.existsSync(path.join(ROOT, folder))
  const folders = INSTALLED.map((part) => `${part}/node_modules`).filter(isMissing)
  const packages = Object.keys(devDependencies).map((name) => `gates/node_modules/${name}`).filter(isMissing)
  // Sem a pasta inteira, citar cada pacote dela não ajuda.
  const missing = folders.includes('gates/node_modules') ? folders : [...folders, ...packages]
  if (missing.length > 0) throw new Error(`Faltam dependências instaladas: ${missing.join(', ')}. ${INSTALL}`)
}

/** Falta um pacote, e não um arquivo dos próprios gates. */
function isMissingPackage(err) {
  if (!['ERR_MODULE_NOT_FOUND', 'MODULE_NOT_FOUND'].includes(err?.code)) return false
  const [, missing] = err.message.match(/'([^']+)'/) ?? []
  return !/^[./]/.test(missing) || missing.includes('/node_modules/')
}

/**
 * O arquivo dos gates que não carrega, e por quê. O erro de sintaxe não diz o arquivo a quem faz o `import()`: só o Node
 * escreve o lugar dele, quando o módulo é o programa.
 */
async function loadFailure(module) {
  const { stderr } = await runTool(process.execPath, [path.join(ROOT, module)], { cwd: ROOT })
  const [reason] = stderr.split('\n    at ')
  const [file = module] = reason.match(/\bgates\/(lib|config)\/[\w./-]+\.[cm]?js\b/) ?? []
  return { file, reason: reason.trim() }
}

/** Carregado só depois de conferir a instalação, porque cada módulo importa pacotes dela. */
async function loadTool(name) {
  const module = `gates/lib/${name}.mjs`
  try {
    const { check } = await import(`./lib/${name}.mjs`)
    return { name, config: module, check: () => check({ root: ROOT }) }
  } catch (err) {
    if (isMissingPackage(err)) throw new Error(`A instalação de gates/ está incompleta: ${err.message}. ${INSTALL}`)
    const { file, reason } = await loadFailure(module)
    return { name, config: file, check: () => Promise.reject(new Error(reason)) }
  }
}

/**
 * Roda ao mesmo tempo as ferramentas das regras pedidas, e nenhuma falha interrompe as outras. A regra verificada por
 * mais de uma ferramenta recebe as linhas de todas, e a lista final tira as repetidas.
 */
async function runTools(rules) {
  const names = [...new Set(rules.flatMap(toolsOf))]
  const tools = await Promise.all(names.map(loadTool))
  return Promise.all(
    tools.map(({ name, config, check }) => {
      const ids = rules.filter((rule) => toolsOf(rule).includes(name)).map((rule) => rule.id)
      return guard(ids, config, check)
    }),
  )
}

async function main(args) {
  const rules = requestedRules(args)
  assertInstalled()

  const results = await runTools(rules)
  for (const { details } of results) {
    if (details) console.log(details)
  }

  const ids = new Set(rules.map((rule) => rule.id))
  const violations = results.flatMap((result) => result.violations).filter(({ rule }) => ids.has(rule))
  if (violations.length === 0) {
    console.log(`\nNenhuma violação nas regras verificadas: ${[...ids].join(', ')}.`)
    return
  }
  console.log(`\nViolações:\n${formatList(violations).join('\n')}`)
  process.exitCode = 1
}

try {
  await main(process.argv.slice(2))
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
}

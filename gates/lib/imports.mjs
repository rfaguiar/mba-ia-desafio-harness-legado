import { aliasContexts, loadAliases } from './aliases.mjs'
import { checkReferences, ruleOf } from './references.mjs'
import { PARTS } from './sources.mjs'
import { guard, mergeResults, requireExplained, runGateTool } from './tool.mjs'
import { checkUnparsed } from './unparsed.mjs'

const CONFIG = 'gates/config/dependency-cruiser.cjs'
const ALIASES = 'gates/config/alias-resolve.mjs'
const RULES = ['G4', 'G6', 'G7', 'G8', 'G9', 'G12', 'G13', 'G14']

export async function check({ root }) {
  const references = guard(['G4', 'G6', 'G7', 'G8', 'G12', 'G13', 'G14'], 'gates/lib/references.mjs', async () =>
    checkReferences(root, await loadAliases(root)),
  )
  const rules = RULES.map(ruleOf)
  const rulesOf = (file) => rules.filter((rule) => rule.applies(file)).map(({ name }) => name)
  const unparsed = PARTS.map((part) => guard(RULES, CONFIG, async () => checkUnparsed(root, part, rulesOf)))
  return mergeResults(await Promise.all([cruise(root), references, ...unparsed]))
}

/**
 * Uma rodada para cada contexto de apelido, porque a ferramenta segue um destino só de cada import. Juntar os destinos
 * num grafo só formaria ciclos que não existem em nenhum deles.
 */
function cruise(root) {
  return guard(RULES, CONFIG, async () => {
    const found = []
    for (const aliases of await aliasContexts(root)) found.push(...(await cruiseWith(root, aliases)))
    return { violations: found.flatMap(toViolations), details: [...new Set(found.map(formatDetail))].join('\n') }
  })
}

async function cruiseWith(root, aliases) {
  const args = ['--config', CONFIG, '--webpack-config', ALIASES, '--output-type', 'json', 'api', 'web']
  const env = { ...process.env, BALCAO_ALIASES: JSON.stringify(aliases) }
  const result = await runGateTool('dependency-cruiser/bin/dependency-cruiser.mjs', args, { cwd: root, env })
  // No modo JSON o código é 0 mesmo com violação, então qualquer outro é quebra.
  requireExplained(result, [])
  return JSON.parse(result.stdout).summary.violations
}

/** Cada ciclo é citado num arquivo só, e vira uma linha por arquivo dele. */
function toViolations({ rule, from, cycle }) {
  const files = rule.name === 'G9' ? cycle.map((step) => step.name) : [from]
  return files.map((file) => ({ rule: rule.name, file }))
}

function formatDetail({ rule, from, to, cycle }) {
  const path = rule.name === 'G9' ? [from, ...cycle.map((step) => step.name)] : [from, to]
  return `${rule.name} ${path.join(' -> ')}`
}

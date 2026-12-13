import { loadAliases } from './aliases.mjs'
import { checkReferences } from './references.mjs'
import { guard, mergeResults, requireExplained, runGateTool } from './tool.mjs'

const CONFIG = 'gates/config/dependency-cruiser.cjs'
const ALIASES = 'gates/config/alias-resolve.mjs'
const RULES = ['G4', 'G6', 'G7', 'G8', 'G9']

export async function check({ root }) {
  const references = guard(['G4', 'G6', 'G7', 'G8'], 'gates/lib/references.mjs', async () =>
    checkReferences(root, await loadAliases(root)),
  )
  return mergeResults(await Promise.all([cruise(root), references]))
}

function cruise(root) {
  return guard(RULES, CONFIG, async () => {
    const args = ['--config', CONFIG, '--webpack-config', ALIASES, '--output-type', 'json', 'api', 'web']
    const env = { ...process.env, BALCAO_ALIASES: JSON.stringify(await loadAliases(root)) }
    const result = await runGateTool('dependency-cruiser/bin/dependency-cruiser.mjs', args, { cwd: root, env })
    // No modo JSON o código é 0 mesmo com violação, então qualquer outro é quebra.
    requireExplained(result, [])
    const found = JSON.parse(result.stdout).summary.violations
    return { violations: found.flatMap(toViolations), details: found.map(formatDetail).join('\n') }
  })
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

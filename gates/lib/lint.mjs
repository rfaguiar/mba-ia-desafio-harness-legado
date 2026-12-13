import path from 'node:path'
import { guard, requireExplained, runGateTool } from './tool.mjs'

const CONFIG = 'gates/config/eslint.config.mjs'
const ENV_RULE = 'gates/no-env-outside-config'
// Vazio de propósito: sem ele, o ESLint aplica um `eslint-suppressions.json` da raiz e esconde violações.
const SUPPRESSIONS = 'gates/config/eslint-suppressions.json'

/** Uma rodada do ESLint atende as duas regras: a da leitura de ambiente é G5, e o resto é G2. */
export function check({ root }) {
  return guard(['G2', 'G5'], CONFIG, async () => {
    const args = ['--config', CONFIG, '--suppressions-location', SUPPRESSIONS, '--format', 'json', 'api', 'web']
    const result = await runGateTool('eslint/bin/eslint.js', args, { cwd: root })
    // Aviso conta como violação, então toda mensagem entra.
    const messages = JSON.parse(result.stdout || '[]').flatMap(({ filePath, messages }) =>
      messages.map((message) => ({ ...message, file: path.relative(root, filePath) })),
    )
    const violations = messages.map(({ ruleId, file }) => ({ rule: ruleId === ENV_RULE ? 'G5' : 'G2', file }))
    requireExplained(result, violations)
    return { violations, details: messages.map(formatDetail).join('\n') }
  })
}

function formatDetail({ file, line = 0, column = 0, message, ruleId }) {
  return `${file}:${line}:${column} ${message}${ruleId ? ` (${ruleId})` : ''}`
}

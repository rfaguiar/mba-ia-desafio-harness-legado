import path from 'node:path'
import { guard, requireExplained, runGateTool } from './tool.mjs'

const CONFIG = 'gates/config/eslint.config.mjs'
// As regras próprias do lint e os arquivos em que a configuração liga cada uma.
const OWN_RULES = [
  { rule: 'G5', ruleId: 'gates/no-env-outside-config', files: /^(api|web)\/src\/(?!config\/)/ },
  { rule: 'G13', ruleId: 'gates/no-network-outside-api', files: /^web\/src\/(?!api\/)/ },
]
// Vazio de propósito: sem ele, o ESLint aplica um `eslint-suppressions.json` da raiz e esconde violações.
const SUPPRESSIONS = 'gates/config/eslint-suppressions.json'

/** Uma rodada do ESLint atende três regras: a da leitura de ambiente é G5, a da rede no front é G13, e o resto é G2. */
export function check({ root }) {
  return guard(['G2', 'G5', 'G13'], CONFIG, async () => {
    const args = ['--config', CONFIG, '--suppressions-location', SUPPRESSIONS, '--format', 'json', 'api', 'web']
    const result = await runGateTool('eslint/bin/eslint.js', args, { cwd: root })
    // Aviso conta como violação, então toda mensagem entra.
    const messages = JSON.parse(result.stdout || '[]').flatMap(({ filePath, messages }) =>
      messages.map((message) => ({ ...message, file: path.relative(root, filePath) })),
    )
    const violations = messages.flatMap(toViolations)
    requireExplained(result, violations)
    return { violations, details: messages.map(formatDetail).join('\n') }
  })
}

function toViolations({ ruleId, fatal, file }) {
  const own = OWN_RULES.find((rule) => rule.ruleId === ruleId)
  if (own) return [{ rule: own.rule, file }]
  // Com erro de sintaxe, nenhuma regra leu o arquivo, e as próprias dele também ficam sem resposta.
  const unread = fatal ? OWN_RULES.filter(({ files }) => files.test(file)).map(({ rule }) => ({ rule, file })) : []
  return [{ rule: 'G2', file }, ...unread]
}

function formatDetail({ file, line = 0, column = 0, message, ruleId }) {
  return `${file}:${line}:${column} ${message}${ruleId ? ` (${ruleId})` : ''}`
}

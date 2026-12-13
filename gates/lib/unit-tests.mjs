import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { guard, requireExplained, runTool } from './tool.mjs'

const CONFIG = 'api/vitest.config.mts'
const TEST_FILE = /\.test\.ts$/

/** A G3 pede que os testes rodem e passem, então cada arquivo do padrão precisa aparecer e passar no relatório. */
export function check({ root }) {
  return guard(['G3'], CONFIG, async () => {
    const api = path.join(root, 'api')
    // Sem `--outputFile` fora do repositório, o relatório cria api/.vitest/.
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-g3-'))
    try {
      const reportFile = path.join(temporary, 'report.json')
      const vitest = path.join(api, 'node_modules/vitest/vitest.mjs')
      // O reporter padrão é o que mostra os erros de fora dos testes.
      const args = [vitest, 'run', '--reporter=default', '--reporter=json', `--outputFile.json=${reportFile}`]
      const result = await runTool(process.execPath, args, { cwd: api })

      const ran = readReport(root, reportFile)
      const failed = findTestFiles(root).flatMap((file) => {
        const problem = problemOf(ran.get(file))
        return problem ? [{ file, problem }] : []
      })
      const violations = failed.map(({ file }) => ({ rule: 'G3', file }))
      requireExplained(result, violations)
      return { violations, details: failed.map(({ file, problem }) => `${file}: ${problem}`).join('\n') }
    } finally {
      fs.rmSync(temporary, { recursive: true, force: true })
    }
  })
}

/** Os arquivos do padrão fixo `api/src/**\/*.test.ts`, sem depender da configuração do Vitest. */
function findTestFiles(root) {
  return fs
    .readdirSync(path.join(root, 'api/src'), { recursive: true })
    .filter((file) => TEST_FILE.test(file) && !file.split(path.sep).includes('node_modules'))
    .map((file) => path.posix.join('api/src', file))
}

/** Sem relatório, o Vitest quebrou antes de rodar: nenhum arquivo consta. */
function readReport(root, reportFile) {
  if (!fs.existsSync(reportFile)) return new Map()
  const { testResults } = JSON.parse(fs.readFileSync(reportFile, 'utf8'))
  return new Map(testResults.map((result) => [path.relative(root, result.name), result]))
}

function problemOf(result) {
  if (!result) return 'não rodou'
  const tests = result.assertionResults
  const failure = tests.find((test) => test.status === 'failed')
  if (failure) return `falhou: ${failure.fullName}\n${failure.failureMessages.join('\n')}`
  if (result.status !== 'passed') return `falhou: ${result.message}`
  if (tests.length === 0) return 'não tem teste'
  const skipped = tests.find((test) => test.status !== 'passed')
  return skipped ? `teste não executado: ${skipped.fullName}` : null
}

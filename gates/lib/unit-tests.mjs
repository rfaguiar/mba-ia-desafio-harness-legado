import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { listSources } from './sources.mjs'
import { withTemporary } from './temporary.mjs'
import { guard, requireExplained, runTool } from './tool.mjs'

const CONFIG = 'api/vitest.config.mts'
const ERRORS_REPORTER = fileURLToPath(new URL('unhandled-errors.mjs', import.meta.url))

/** A G3 pede que os testes rodem e passem, então cada arquivo do padrão precisa aparecer e passar no relatório. */
export function check({ root }) {
  return guard(['G3'], CONFIG, async () => {
    const api = path.join(root, 'api')
    // Sem `--outputFile` fora do repositório, o relatório cria api/.vitest/.
    return withTemporary('g3', async (temporary) => {
      const reportFile = path.join(temporary, 'report.json')
      const vitest = path.join(api, 'node_modules/vitest/vitest.mjs')
      const errorsFile = path.join(temporary, 'errors.json')
      // O reporter padrão é o que mostra os erros de fora dos testes, e o dos gates diz de que arquivo eles vêm.
      const reporters = ['default', 'json', ERRORS_REPORTER].map((reporter) => `--reporter=${reporter}`)
      // O comando não altera o repositório: sem `--update=none`, o snapshot que falta é gravado, até dentro do teste,
      // e passa sem comparar nada.
      const readOnly = ['--update=none', '--coverage.enabled=false', `--attachmentsDir=${path.join(temporary, 'anexos')}`]
      const args = [vitest, 'run', ...readOnly, ...reporters, `--outputFile.json=${reportFile}`]
      const env = { ...process.env, BALCAO_G3_ERRORS: errorsFile }
      const result = await runTool(process.execPath, args, { cwd: api, env })

      const ran = readReport(root, reportFile)
      // Os arquivos do padrão fixo `api/src/**\/*.test.ts`, sem depender da configuração do Vitest.
      const expected = listSources(root, 'api/src').filter((file) => file.endsWith('.test.ts'))
      const failed = expected.flatMap((file) => {
        const problem = problemOf(ran.get(file))
        return problem ? [{ file, problem }] : []
      })
      const problems = [...failed, ...unhandled(root, errorsFile)]
      const violations = problems.map(({ file }) => ({ rule: 'G3', file }))
      requireExplained(result, violations)
      const listed = problems.map(({ file, problem }) => `${file}: ${problem}`)
      // Um arquivo que nem rodou não traz a causa: ela está no que o Vitest escreveu ao quebrar.
      const broke = result.code !== 0 && expected.some((file) => !ran.has(file))
      const cause = broke ? [`${CONFIG}: o Vitest saiu com código ${result.code}.\n${result.stderr || result.stdout}`] : []
      return { violations, details: [...cause, ...listed].join('\n') }
    })
  })
}

/** Sem relatório, o Vitest quebrou antes de rodar: nenhum arquivo consta. */
function readReport(root, reportFile) {
  if (!fs.existsSync(reportFile)) return new Map()
  const { testResults } = JSON.parse(fs.readFileSync(reportFile, 'utf8'))
  return new Map(testResults.map((result) => [path.relative(root, result.name), result]))
}

/** Cada erro de fora dos testes vale mesmo com outras falhas. Sem arquivo conhecido, aponta a configuração. */
function unhandled(root, errorsFile) {
  if (!fs.existsSync(errorsFile)) return []
  return JSON.parse(fs.readFileSync(errorsFile, 'utf8')).map(({ file, message }) => ({
    file: file ? path.relative(root, file) : CONFIG,
    problem: `erro fora dos testes: ${message}`,
  }))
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

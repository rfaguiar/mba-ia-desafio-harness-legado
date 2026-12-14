// Reporter do Vitest: grava o que acontece na hora em que acontece, para que a G3 saiba onde os testes pararam quando o
// Vitest não chega ao fim. Roda no processo principal, que continua livre quando um teste prende o processo dele.
import fs from 'node:fs'

const ERRORS_INTERVAL = 500

const messages = (errors) => errors.map((err) => err.stack || err.message).join('\n')

/** O que reprova o arquivo, ou `null`. A G3 pede que os testes rodem e passem: pulado e vazio também reprovam. */
function problemOf(module) {
  const tests = [...module.children.allTests()]
  const failure = tests.find((test) => test.result().state === 'failed')
  if (failure) return `falhou: ${failure.fullName}\n${messages(failure.result().errors)}`
  const errors = [module, ...module.children.allSuites()].flatMap((suite) => suite.errors())
  if (errors.length > 0 || module.state() === 'failed') return `falhou: ${messages(errors)}`
  if (tests.length === 0) return 'não tem teste'
  const skipped = tests.find((test) => test.result().state !== 'passed')
  return skipped ? `teste não executado: ${skipped.fullName}` : null
}

/** O maior tempo que o próprio Vitest dá a um teste ou preparo do arquivo. Infinito vira `null` no JSON. */
function longestWait(module) {
  const waits = [...module.children.allTests()].map(({ options }) => {
    const attempts = (1 + (options.retry?.count ?? options.retry ?? 0)) * (1 + (options.repeats ?? 0))
    return (options.timeout || Infinity) * attempts
  })
  return Math.max(module.project.config.hookTimeout || Infinity, ...waits)
}

export default class ProgressReporter {
  #unhandled = 0

  #write(event) {
    fs.appendFileSync(process.env.BALCAO_G3_PROGRESS, `${JSON.stringify(event)}\n`)
  }

  #writeErrors(errors) {
    this.#unhandled = errors.length
    this.#write({ errors: errors.map(({ VITEST_TEST_PATH: file, message }) => ({ file, message })) })
  }

  onInit(vitest) {
    // O Vitest só entrega os erros de fora dos testes no fim, que pode não chegar.
    const look = () => {
      const errors = vitest.state.getUnhandledErrors()
      if (errors.length !== this.#unhandled) this.#writeErrors(errors)
    }
    setInterval(look, ERRORS_INTERVAL).unref()
  }

  onTestRunStart(specifications) {
    this.#write({ planned: specifications.map(({ moduleId }) => moduleId) })
  }

  /** Um processo acabou de pegar o arquivo, e ainda não o carregou. */
  onTestModuleQueued(module) {
    this.#write({ started: module.id, file: module.moduleId })
  }

  onTestModuleCollected(module) {
    this.#write({ loaded: module.id, file: module.moduleId, wait: longestWait(module) })
  }

  // Os três eventos a seguir só mostram que a rodada avança.
  onHookStart() {
    this.#write({})
  }

  onTestCaseReady() {
    this.#write({})
  }

  onTestCaseResult() {
    this.#write({})
  }

  onTestModuleEnd(module) {
    this.#write({ ended: module.id, file: module.moduleId, problem: problemOf(module) })
  }

  /** Traz também o arquivo cujo processo caiu, que não teve fim anunciado. */
  onTestRunEnd(modules, errors) {
    for (const module of modules) this.onTestModuleEnd(module)
    this.#writeErrors(errors)
  }
}

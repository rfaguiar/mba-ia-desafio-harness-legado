import fs from 'node:fs'

/**
 * Reporter do Vitest: grava os erros de fora dos testes, que o relatório em JSON não traz, com o arquivo de teste
 * que estava rodando.
 */
export default class UnhandledErrorsReporter {
  onTestRunEnd(_modules, errors) {
    const found = errors.map(({ VITEST_TEST_PATH: file, message }) => ({ file, message }))
    fs.writeFileSync(process.env.BALCAO_G3_ERRORS, JSON.stringify(found))
  }
}

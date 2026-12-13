import { guard, mergeResults, requireExplained, runGateTool } from './tool.mjs'

const PROJECTS = ['tsconfig.api.json', 'tsconfig.api-tools.json', 'tsconfig.web.json', 'tsconfig.web-tools.json']
// O compilador não tem saída em JSON.
const ERROR = /^(.+?)\(\d+,\d+\): error TS\d+:/
// Os `.d.ts` são conferidos para não deixar passar os do projeto. Os das bibliotecas vêm junto e saem aqui.
const LIBRARY = /(^|\/)node_modules\//

export async function check({ root }) {
  return mergeResults(await Promise.all(PROJECTS.map((project) => checkProject(root, `gates/config/${project}`))))
}

function checkProject(root, config) {
  return guard(['G1'], config, async () => {
    const args = ['-p', config, '--noEmit', '--pretty', 'false']
    const result = await runGateTool('typescript/bin/tsc', args, { cwd: root })
    const errors = readErrors(result.stdout)
    requireExplained(result, errors)
    const own = errors.filter((error) => !LIBRARY.test(error.file))
    return { violations: own.map(({ file }) => ({ rule: 'G1', file })), details: own.map(({ text }) => text).join('\n') }
  })
}

/** Cada erro começa numa linha sem recuo, e as linhas recuadas completam a mensagem. */
function readErrors(stdout) {
  return stdout
    .trimEnd()
    .split(/\n(?!\s)/)
    .flatMap((text) => {
      const file = ERROR.exec(text)?.[1]
      return file ? [{ file, text }] : []
    })
}

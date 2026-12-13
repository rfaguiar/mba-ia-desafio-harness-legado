import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { listSources } from './sources.mjs'
import { guard, mergeResults, requireExplained, runGateTool } from './tool.mjs'

const TOOL_CONFIGS = ['api/vitest.config.mts', 'api/vitest.integration.config.mts']
// O compilador não tem saída em JSON.
const ERROR = /^(.+?)\(\d+,\d+\): error TS\d+:/
// Os `.d.ts` são conferidos para não deixar passar os do projeto. Os das bibliotecas vêm junto e saem aqui.
const LIBRARY = /(^|\/)node_modules\//

/** Os arquivos de cada projeto. As opções do compilador de cada um estão em gates/config/. */
function projects(root) {
  const api = listSources(root, 'api').filter((file) => !file.startsWith('api/dist/'))
  const web = listSources(root, 'web').filter((file) => !file.startsWith('web/dist/'))
  return {
    'tsconfig.api.json': api.filter((file) => !TOOL_CONFIGS.includes(file)),
    'tsconfig.api-tools.json': api.filter((file) => TOOL_CONFIGS.includes(file)),
    'tsconfig.web.json': web.filter((file) => file.startsWith('web/src/')),
    'tsconfig.web-tools.json': web.filter((file) => !file.startsWith('web/src/')),
  }
}

export async function check({ root }) {
  const checks = Object.entries(projects(root))
    .filter(([, files]) => files.length > 0)
    .map(([name, files]) => checkProject(root, `gates/config/${name}`, files))
  return mergeResults(await Promise.all(checks))
}

function checkProject(root, config, files) {
  return guard(['G1'], config, async () => {
    // O projeto com a lista de arquivos fica fora do repositório, que o comando não altera.
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-g1-'))
    try {
      const project = path.join(temporary, 'tsconfig.json')
      const listed = files.map((file) => path.join(root, file))
      fs.writeFileSync(project, JSON.stringify({ extends: path.join(root, config), include: [], files: listed }))

      const result = await runGateTool('typescript/bin/tsc', ['-p', project, '--noEmit', '--pretty', 'false'], {
        cwd: root,
      })
      const errors = readErrors(result.stdout)
      requireExplained(result, errors)
      const own = errors.filter((error) => !LIBRARY.test(error.file))
      return { violations: own.map(({ file }) => ({ rule: 'G1', file })), details: own.map(({ text }) => text).join('\n') }
    } finally {
      fs.rmSync(temporary, { recursive: true, force: true })
    }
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

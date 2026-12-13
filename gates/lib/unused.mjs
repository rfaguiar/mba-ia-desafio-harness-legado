import fs from 'node:fs'
import path from 'node:path'
import { parseSource } from './parse.mjs'
import { listSources } from './sources.mjs'
import { guard, mergeResults, requireExplained, runGateTool } from './tool.mjs'

const PARTS = ['api', 'web']
const ISSUES = 'files,dependencies,exports,types,nsExports,nsTypes'
const DEPENDENCIES = ['dependencies', 'devDependencies', 'optionalPeerDependencies']
const CODE = ['files', 'exports', 'types', 'nsExports', 'nsTypes']
// A ferramenta deixa de acusar o export com uma destas marcações, em qualquer comentário, e não há opção para
// desligar isso. O fim do nome é o mesmo que ela usa.
const EXEMPTING_TAG = /@(public|beta|alias)(?![A-Za-z0-9_])/

export async function check({ root }) {
  const checks = [checkPart, checkTags, checkOwnConfig]
  return mergeResults(await Promise.all(PARTS.flatMap((part) => checks.map((run) => run(root, part)))))
}

function checkPart(root, part) {
  const config = `gates/config/knip.${part}.mjs`
  return guard(['G10'], config, async () => {
    const args = [
      ...['--directory', part, '--config', path.join(root, config)],
      ...['--include', ISSUES, '--include-entry-exports', '--reporter', 'json'],
      // Sem as duas opções, o .gitignore e um arquivo de supressões escondem achados.
      ...['--no-gitignore', '--no-suppressions', '--no-progress'],
    ]
    const result = await runGateTool('knip/bin/knip.js', args, { cwd: root })
    const { issues } = JSON.parse(result.stdout || '{"issues":[]}')
    const violations = issues.flatMap((issue) => toViolations(part, issue))
    requireExplained(result, violations)
    return { violations, details: issues.flatMap((issue) => toDetails(part, issue)).join('\n') }
  })
}

function toViolations(part, issue) {
  const file = path.posix.join(part, issue.file)
  const dependencies = DEPENDENCIES.flatMap((type) => issue[type] ?? [])
  const unused = dependencies.map(({ name }) => ({ rule: 'G10', file, dependency: name }))
  const code = CODE.some((type) => issue[type]?.length > 0)
  return code ? [...unused, { rule: 'G10', file }] : unused
}

/** Diz o nome e a linha do que sobra. A lista final só tem o arquivo. */
function toDetails(part, issue) {
  const found = [...DEPENDENCIES, ...CODE].flatMap((type) => issue[type] ?? [])
  const file = path.posix.join(part, issue.file)
  return found.map(({ name, line }) => (name === issue.file ? `${file} sem uso` : `${file}:${line} sem uso: ${name}`))
}

function checkTags(root, part) {
  return guard(['G10'], `${part}/src`, async () => {
    const files = listSources(root, part).filter((file) => !file.startsWith(`${part}/dist/`))
    const marked = files.filter((file) => isMarked(fs.readFileSync(path.join(root, file), 'utf8'), file))
    return {
      violations: marked.map((file) => ({ rule: 'G10', file })),
      details: marked.map((file) => `${file}: marcação @public, @beta ou @alias, que esconde export sem uso`).join('\n'),
    }
  })
}

/** Só comentário conta. Num arquivo que não tem sintaxe válida, o texto todo conta. */
function isMarked(code, file) {
  if (!EXEMPTING_TAG.test(code)) return false
  const parsed = parseSource(code, file)
  return !parsed || parsed.ast.comments.some(({ value }) => EXEMPTING_TAG.test(value))
}

/** A ferramenta junta a chave `knip` do package.json à configuração dos gates, e ela pode ignorar achados. */
function checkOwnConfig(root, part) {
  const file = `${part}/package.json`
  return guard(['G10'], file, async () => {
    const { knip } = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))
    if (knip === undefined) return { violations: [], details: '' }
    return { violations: [{ rule: 'G10', file }], details: `${file}: a chave "knip" esconde arquivo, export ou dependência` }
  })
}

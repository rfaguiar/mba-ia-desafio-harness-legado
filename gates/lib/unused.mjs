import fs from 'node:fs'
import path from 'node:path'
import { guard, mergeResults, requireExplained, runGateTool } from './tool.mjs'

const PARTS = ['api', 'web']
const ISSUES = 'files,dependencies,exports,types,nsExports,nsTypes'
const DEPENDENCIES = ['dependencies', 'devDependencies', 'optionalPeerDependencies']
const CODE = ['files', 'exports', 'types', 'nsExports', 'nsTypes']
const SOURCE = /\.[cm]?[jt]sx?$/
// A ferramenta deixa de acusar o export com uma destas marcações, e não há opção para desligar isso.
const EXEMPTING_TAG = /\/\*\*(?:(?!\*\/)[\s\S])*?[\s*]@(public|beta|alias)\b/

export async function check({ root }) {
  return mergeResults(await Promise.all(PARTS.flatMap((part) => [checkPart(root, part), checkTags(root, part)])))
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
  return found.map(({ name, line }) => `${path.posix.join(part, issue.file)}${line ? `:${line}` : ''} sem uso: ${name}`)
}

function checkTags(root, part) {
  const source = `${part}/src`
  return guard(['G10'], source, async () => {
    const files = fs
      .readdirSync(path.join(root, source), { recursive: true })
      .filter((file) => SOURCE.test(file) && !file.split(path.sep).includes('node_modules'))
      .map((file) => path.posix.join(source, file))
    const marked = files.filter((file) => EXEMPTING_TAG.test(fs.readFileSync(path.join(root, file), 'utf8')))
    return {
      violations: marked.map((file) => ({ rule: 'G10', file })),
      details: marked.map((file) => `${file}: marcação @public, @beta ou @alias, que esconde export sem uso`).join('\n'),
    }
  })
}

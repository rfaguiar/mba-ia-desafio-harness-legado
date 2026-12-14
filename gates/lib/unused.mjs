import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { aliasContexts, loadAliases } from './aliases.mjs'
import { checkAssets } from './assets.mjs'
import { conventions } from './conventions.mjs'
import { dependencyUse } from './dependency-use.mjs'
import { checkManifest, checkOwnConfig, readManifest, SECTIONS } from './manifest.mjs'
import { checkNamedFiles } from './named-files.mjs'
import { listFiles, PARTS } from './sources.mjs'
import { guard, mergeResults, requireExplained, runTool, runToFile } from './tool.mjs'
import { checkUnparsed } from './unparsed.mjs'

const ISSUES = 'files,dependencies,exports,types,nsExports,nsTypes,namespaceMembers'
const DEPENDENCIES = ['dependencies', 'devDependencies', 'optionalPeerDependencies']
const EXPORTS = ['exports', 'types', 'nsExports', 'nsTypes', 'namespaceMembers']
const CODE = ['files', ...EXPORTS]
const KNIP = fileURLToPath(new URL('./knip.mjs', import.meta.url))

export async function check({ root }) {
  const manifest = (root, part) => checkManifest(root, part, (directory, include) => runKnip(root, part, directory, include))
  const unparsed = (root, part) => guard(['G10'], `${part}/src`, async () => checkUnparsed(root, part, () => ['G10']))
  const checks = [checkPart, checkOwnConfig, manifest, checkAssets, checkNamedFiles, checkHidden, unparsed]
  return mergeResults(await Promise.all(PARTS.flatMap((part) => checks.map((run) => run(root, part)))))
}

/**
 * Roda a ferramenta numa pasta, que é a parte ou uma cópia dela, com a configuração da parte. Ela segue um destino só de
 * cada apelido, e por isso há uma rodada para cada contexto: sem uso é o que nenhum deles usa.
 */
async function runKnip(root, part, directory, include) {
  let issues
  for (const aliases of await aliasContexts(root)) {
    const found = await runKnipWith(aliases, root, part, directory, include)
    issues = issues ? inBoth(issues, found) : found
  }
  return { issues }
}

// O texto de um `export *` traz o caminho já resolvido, que muda com o contexto. A linha dele não muda.
const sameFinding = (a, b) => (a.name.startsWith('* from ') ? a.line === b.line : a.name === b.name)

const isWholeFile = ({ files }) => files?.length > 0

/** Os achados que as duas rodadas têm. No arquivo sem uso para uma delas, sobra o que a outra não usa dele. */
function inBoth(issues, others) {
  return issues.flatMap((issue) => {
    const other = others.find(({ file }) => file === issue.file)
    if (!other || isWholeFile(issue)) return other ?? []
    if (isWholeFile(other)) return issue
    const common = (type) => issue[type]?.filter((item) => other[type]?.some((another) => sameFinding(item, another)))
    return { file: issue.file, ...Object.fromEntries([...DEPENDENCIES, ...EXPORTS].map((type) => [type, common(type)])) }
  })
}

async function runKnipWith(aliases, root, part, directory, include) {
  const args = [
    ...['--directory', directory, '--config', path.join(root, `gates/config/knip.${part}.mjs`)],
    ...['--include', include, '--include-entry-exports', '--reporter', 'json'],
    // Sem as duas opções, o .gitignore e um arquivo de supressões escondem achados.
    ...['--no-gitignore', '--no-suppressions', '--no-progress'],
  ]
  const env = { ...process.env, BALCAO_ALIASES: JSON.stringify(aliases), BALCAO_KNIP_DIR: path.resolve(root, directory) }
  const result = await runToFile((file) =>
    runTool(process.execPath, [KNIP, ...args, '--output-file', file], { cwd: root, env }),
  )
  const { issues } = result.report
  requireExplained(result, issues)
  return issues
}

function checkPart(root, part) {
  return guard(['G10'], `gates/config/knip.${part}.mjs`, async () => {
    const found = await runKnip(root, part, part, ISSUES)
    const usedByTool = conventions(root, await loadAliases(root), part)
    const { usedPeer } = dependencyUse(root, part, readManifest(root, part), SECTIONS)
    const used = found.issues.map((issue) => withoutUsedPeers(issue, usedPeer))
    const issues = used.map((issue) => withoutUsedByTool(part, issue, usedByTool))
    const violations = issues.flatMap((issue) => toViolations(part, issue))
    return { violations, details: issues.flatMap((issue) => toDetails(part, issue)).join('\n') }
  })
}

function withoutUsedPeers(issue, usedPeer) {
  const kept = DEPENDENCIES.map((type) => [type, issue[type]?.filter(({ name }) => !usedPeer(name))])
  return { ...issue, ...Object.fromEntries(kept) }
}

function withoutUsedByTool(part, issue, usedByTool) {
  const used = usedByTool(path.posix.join(part, issue.file))
  const kept = EXPORTS.map((type) => [type, issue[type]?.filter(({ name }) => !used(name))])
  return { ...issue, ...Object.fromEntries(kept) }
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

/** A ferramenta não entra em pasta `node_modules`, então o que há numa delas dentro de src/ não tem uso conferido. */
function checkHidden(root, part) {
  return guard(['G10'], `${part}/src`, async () => {
    const hidden = listFiles(root, `${part}/src`).filter((file) => file.includes('/node_modules/'))
    return {
      violations: hidden.map((file) => ({ rule: 'G10', file })),
      details: hidden.map((file) => `${file}: pasta node_modules dentro de src/ esconde o arquivo da verificação`).join('\n'),
    }
  })
}

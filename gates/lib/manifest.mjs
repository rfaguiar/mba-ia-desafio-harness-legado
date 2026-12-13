import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { dependencyUse } from './dependency-use.mjs'
import { guard } from './tool.mjs'

// Seções em que a ferramenta não acusa dependência sem uso.
const UNREPORTED = ['optionalDependencies', 'peerDependencies']
export const SECTIONS = ['dependencies', 'devDependencies', ...UNREPORTED]

export function readManifest(root, part) {
  return JSON.parse(fs.readFileSync(path.join(root, part, 'package.json'), 'utf8'))
}

/**
 * Roda a ferramenta numa cópia da parte em que as seções não conferidas passam para `dependencies`.
 * Devolve os nomes delas que não têm uso.
 */
async function unusedInSections(root, part, manifest, runKnip) {
  const moved = Object.assign({}, ...UNREPORTED.map((section) => manifest[section]))
  if (Object.keys(moved).length === 0) return []
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-g10-'))
  try {
    const copy = path.join(temporary, part)
    const source = path.join(root, part)
    const skipped = ['node_modules', 'dist'].map((name) => path.join(source, name))
    fs.cpSync(source, copy, { recursive: true, filter: (file) => !skipped.includes(file) })
    fs.symlinkSync(path.join(source, 'node_modules'), path.join(copy, 'node_modules'))
    const merged = { ...manifest, dependencies: { ...moved, ...manifest.dependencies } }
    for (const section of [...UNREPORTED, 'peerDependenciesMeta']) delete merged[section]
    fs.writeFileSync(path.join(copy, 'package.json'), JSON.stringify(merged))

    const { issues } = await runKnip(copy, 'dependencies')
    const unused = issues.flatMap((issue) => issue.dependencies ?? [])
    return unused.map(({ name }) => name).filter((name) => name in moved)
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true })
  }
}

/** Dependências sem uso que a ferramenta não acusa sozinha. */
export function checkManifest(root, part, runKnip) {
  const file = `${part}/package.json`
  return guard(['G10'], file, async () => {
    const manifest = readManifest(root, part)
    const use = dependencyUse(root, part, manifest, SECTIONS)
    const moved = (await unusedInSections(root, part, manifest, runKnip)).filter((name) => !use.usedPeer(name))
    const names = [...new Set([...moved, ...use.unused()])]
    return {
      violations: names.map((dependency) => ({ rule: 'G10', file, dependency })),
      details: names.map((name) => `${file} dependência sem uso: ${name}`).join('\n'),
    }
  })
}

/** A ferramenta junta a chave `knip` do package.json à configuração dos gates, e ela pode ignorar achados. */
export function checkOwnConfig(root, part) {
  const file = `${part}/package.json`
  return guard(['G10'], file, async () => {
    if (readManifest(root, part).knip === undefined) return { violations: [], details: '' }
    return { violations: [{ rule: 'G10', file }], details: `${file}: a chave "knip" esconde arquivo, export ou dependência` }
  })
}

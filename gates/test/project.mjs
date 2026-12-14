import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fileURLToPath(new URL('../..', import.meta.url))

// Configurações do repositório real, para o teste exercitar a herança usada de verdade.
const COPIED = [
  'gates/package.json',
  'gates/run.mjs',
  'gates/lib',
  'gates/config',
  'api/tsconfig.json',
  'api/vitest.config.mts',
  'api/vitest.integration.config.mts',
  'web/tsconfig.json',
  'web/vite.config.ts',
]
const LINKED = ['gates/node_modules', 'api/node_modules', 'web/node_modules']
const BASE = {
  'api/package.json': '{ "name": "api", "private": true }\n',
  'api/src/main.ts': 'export {}\n',
  'api/src/base.test.ts': "import { it } from 'vitest'\nit('roda', () => {})\n",
  'web/package.json': '{ "name": "web", "private": true, "type": "module" }\n',
  'web/src/main.tsx': 'export {}\n',
}

/** Repositório mínimo em pasta temporária, com os gates do repositório real. */
export function createProject(files = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-gates-')))

  function write(file, content) {
    const target = path.join(root, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content)
  }

  for (const item of COPIED) fs.cpSync(path.join(REPO, item), path.join(root, item), { recursive: true })
  for (const item of LINKED) fs.symlinkSync(path.join(REPO, item), path.join(root, item))
  for (const [file, content] of Object.entries({ ...BASE, ...files })) write(file, content)

  return {
    root,
    write,
    remove: () => fs.rmSync(root, { recursive: true, force: true }),
    gates: (...args) => runGates(root, args),
    gatesWith: (env, ...args) => runGates(root, args, env),
  }
}

function runGates(root, args, env = {}) {
  const options = { cwd: root, encoding: 'utf8', env: { ...process.env, ...env } }
  const result = spawnSync(process.execPath, [path.join(root, 'gates/run.mjs'), ...args], options)
  const output = result.stdout + result.stderr
  return { code: result.status, output, list: violationList(output) }
}

/** A lista é o bloco de linhas `ID arquivo` no fim da saída. */
function violationList(output) {
  const lines = output.trimEnd().split('\n')
  let start = lines.length
  while (start > 0 && /^G\d+ \S/.test(lines[start - 1])) start--
  return lines.slice(start)
}

export const SCRIPTS = { test: 'vitest run', 'test:integration': 'vitest run --config vitest.integration.config.mts' }
export const json = (value) => `${JSON.stringify(value)}\n`

/** Cada módulo com um arquivo que o usa, nas duas partes: na API por um teste, e no front a partir da entrada. */
export function listOf(t, modules, files = {}) {
  const names = Object.keys(modules)
  const planted = names.flatMap((name) => {
    const [source, use] = modules[name]
    const content = use.replaceAll('MODULO', `./${name}`)
    return [
      [`api/src/${name}.ts`, `${source}\n`],
      [`api/src/${name}.test.ts`, `${content}\n`],
      [`web/src/${name}.ts`, `${source}\n`],
      [`web/src/${name}.uso.ts`, `${content}\n`],
    ]
  })
  const project = createProject({
    'api/package.json': json({ name: 'api', private: true, scripts: SCRIPTS, devDependencies: { vitest: '*' } }),
    'web/package.json': json({ name: 'web', private: true, scripts: { dev: 'vite' }, devDependencies: { vite: '*' } }),
    'web/vite.config.ts': 'export default {}\n',
    'web/index.html': '<script type="module" src="/src/main.tsx"></script>\n',
    ...Object.fromEntries(planted),
    'web/src/main.tsx': `${names.map((name) => `import './${name}.uso'`).join('\n')}\nexport {}\n`,
    ...files,
  })
  t.after(project.remove)
  return project.gates('G10')
}

export const inBothParts = (names) => ['api', 'web'].flatMap((part) => names.map((name) => `G10 ${part}/src/${name}.ts`)).sort()

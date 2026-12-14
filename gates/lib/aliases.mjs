import fs from 'node:fs'
import { isBuiltin } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { escapeRegExp, readLiterals } from './literals.mjs'
import { isBuilt, listFiles, PARTS, SOURCE, STYLE, VITE_CONFIG } from './sources.mjs'
import { runTool, runToFile } from './tool.mjs'

const TSCONFIG = /^[tj]sconfig(\.[\w-]+)*\.json$/
export const EXTENSIONS = ['', '.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '.d.ts', '.json', '.css', '.scss', '.sass', '.less']
const VITE_LOADER = fileURLToPath(new URL('./vite-aliases.mjs', import.meta.url))
const loading = new Map()

const partOf = (file) => file.split('/')[0]
const isFile = (root, file) => fs.statSync(path.join(root, file), { throwIfNoEntry: false })?.isFile()

/** O arquivo que um caminho sem extensão, ou de pasta, carrega. */
export function findFile(root, stem) {
  const stems = [stem, `${stem}/index`, stem.replace(/\.[cm]?jsx?$/, '')]
  return stems.flatMap((base) => EXTENSIONS.map((extension) => base + extension)).find((file) => isFile(root, file))
}

/** `paths` e `baseUrl` de um tsconfig, já com o `extends`, no mesmo formato do apelido do Vite. */
function typescriptSet(file) {
  const host = { ...ts.sys, readDirectory: () => [] }
  const { config = {} } = ts.readConfigFile(file, ts.sys.readFile)
  const parsed = ts.parseJsonConfigFileContent(config, host, path.dirname(file), {}, file)
  const { paths = {}, baseUrl, pathsBasePath } = parsed.options
  // Vence o nome exato e, depois, o padrão de prefixo mais longo, como no compilador.
  const precedence = (pattern) => (pattern.includes('*') ? pattern.indexOf('*') : Infinity)
  const patterns = Object.keys(paths).sort((a, b) => (precedence(a) === precedence(b) ? 0 : precedence(b) - precedence(a)))
  const entries = patterns.map((pattern) => ({
    find: [`^${pattern.split('*').map(escapeRegExp).join('(.*)')}$`, ''],
    to: paths[pattern].map((target) => path.resolve(baseUrl ?? pathsBasePath, target).replace('*', '$1')),
  }))
  if (baseUrl) entries.push({ find: ['^(.*)$', ''], to: [`${baseUrl}/$1`] })
  const references = (parsed.projectReferences ?? []).map(({ path: target }) =>
    fs.statSync(target, { throwIfNoEntry: false })?.isDirectory() ? path.join(target, 'tsconfig.json') : target,
  )
  return { set: { typescript: true, entries }, references }
}

function typescriptSets(directory) {
  const pending = fs.readdirSync(directory).filter((name) => TSCONFIG.test(name)).map((name) => path.join(directory, name))
  const sets = new Map()
  while (pending.length > 0) {
    const file = pending.pop()
    if (sets.has(file) || !fs.existsSync(file)) continue
    const { set, references } = typescriptSet(file)
    sets.set(file, set)
    pending.push(...references)
  }
  return [...sets.values()].filter(({ entries }) => entries.length > 0)
}

async function viteSets(directory) {
  const configs = fs.readdirSync(directory).filter((name) => VITE_CONFIG.test(name))
  if (configs.length === 0) return []
  const { report } = await runToFile((file) => runTool(process.execPath, [VITE_LOADER, file, ...configs], { cwd: directory }))
  return report
}

async function load(root) {
  const sets = PARTS.map(async (part) => {
    const directory = path.join(root, part)
    // O Vite vem antes, porque é o apelido dele que vale em execução.
    return [part, [...(await viteSets(directory)), ...typescriptSets(directory)]]
  })
  return { root, ...Object.fromEntries(await Promise.all(sets)) }
}

/** Os apelidos de caminho de cada parte, lidos uma vez só. O resultado passa para outro processo como JSON. */
export function loadAliases(root) {
  if (!loading.has(root)) loading.set(root, load(root))
  return loading.get(root)
}

const IS_PATH = /^[./]/

/** O texto do import sem a consulta. O que começa por interpolação não diz para onde vai. */
const specifierOf = (written) => (written.startsWith('*') ? undefined : written.replace(/(?<=.)[?#].*$/, ''))

/** O que uma configuração responde: os destinos do primeiro apelido dela que reconhece o texto. */
function answersOf(aliases, set, from, specifier) {
  if (set.typescript && IS_PATH.test(specifier)) return []
  for (const { find, to } of set.entries) {
    const pattern = Array.isArray(find) ? new RegExp(...find) : null
    const prefixed = () => specifier === find || specifier.startsWith(`${find.replace(/\/$/, '')}/`)
    if (!(pattern ? pattern.test(specifier) : prefixed())) continue
    return to.map((value) => {
      const target = specifier.replace(pattern ?? find, value)
      return { isPath: IS_PATH.test(target), target: located(aliases.root, set.root, from, target) }
    })
  }
  return []
}

function located(root, viteRoot, from, value) {
  if (value.startsWith(`${root}/`)) return path.posix.normalize(value.slice(root.length + 1))
  // `/src` no Vite é a raiz do front, e não a do disco.
  if (value.startsWith('/')) return path.posix.join(path.posix.relative(root, viteRoot ?? root), value)
  if (value.startsWith('.')) return path.posix.join(path.posix.dirname(from), value)
  return value
}

/** As configurações da parte do arquivo, as do Vite separadas das do `tsconfig`. */
function setsOf(aliases, from) {
  const sets = aliases[partOf(from)] ?? []
  return { vite: sets.filter((set) => !set.typescript), compiled: sets.filter((set) => set.typescript) }
}

/**
 * Para onde o texto escrito no arquivo `from` leva por apelido: caminhos a partir da raiz, ainda sem
 * extensão, ou o nome de um pacote. Cada configuração responde por si, e valem as respostas de todas. No padrão de um
 * `import.meta.glob`, o `?` é um curinga, e não o começo de uma consulta.
 */
export function aliasTargets(aliases, from, written, { isGlob = false } = {}) {
  const specifier = isGlob ? written : specifierOf(written)
  if (!specifier) return []
  const { vite, compiled } = setsOf(aliases, from)
  const bundled = vite.flatMap((set) => answersOf(aliases, set, from, specifier))
  // O nome que o Vite devolve ainda pode ser um apelido do `tsconfig`.
  const names = [specifier, ...bundled.filter(({ isPath }) => !isPath).map(({ target }) => target)]
  const reserve = compiled.flatMap((set) => names.flatMap((name) => {
    const answers = answersOf(aliases, set, from, name)
    // O compilador para no primeiro destino que existe.
    return answers.find(({ target }) => findFile(aliases.root, target)) ?? answers
  }))
  return [...new Set([...bundled, ...reserve].map(({ target }) => target))]
}

/** O texto já é o de um pacote da parte ou o de um módulo do Node, e não só o de um apelido. */
function isPackage(root, part, specifier) {
  const name = specifier.match(/^(@[\w.-]+\/)?[\w-][\w.-]*/)?.[0]
  if (!name) return false
  const declared = () => {
    const manifest = path.join(root, part, 'package.json')
    const sections = fs.existsSync(manifest) ? Object.entries(JSON.parse(fs.readFileSync(manifest, 'utf8'))) : []
    return sections.some(([section, value]) => /dependencies$/i.test(section) && name in value)
  }
  return isBuiltin(specifier) || fs.existsSync(path.join(root, part, 'node_modules', name)) || declared()
}

/**
 * O destino de um texto num contexto: um caminho inteiro, o nome de um pacote ou nada, quando nenhum apelido vale. O
 * Vite responde primeiro, uma vez só e mesmo que o destino não exista. O `tsconfig` é a reserva do nome que sobra sem
 * ser de um pacote, e nele vale o primeiro destino que existe.
 */
export function aliasTarget(aliases, from, written, find = findFile) {
  const { root } = aliases
  const specifier = specifierOf(written)
  if (!specifier) return undefined
  const { vite, compiled } = setsOf(aliases, from)
  const [answer] = vite.flatMap((set) => answersOf(aliases, set, from, specifier))
  if (answer?.isPath) return path.join(root, find(root, answer.target) ?? answer.target)
  const name = answer?.target ?? specifier
  // O Vite só lê o `tsconfig` antes do pacote com a opção `resolve.tsconfigPaths`.
  const packageFirst = vite.length > 0 && !vite.some(({ readsTsconfig }) => readsTsconfig)
  if (packageFirst && isPackage(root, partOf(from), name)) return answer?.target
  const reserve = compiled.flatMap((set) => answersOf(aliases, set, from, name))
  for (const { target } of reserve) {
    const found = find(root, target)
    if (found) return path.join(root, found)
  }
  return answer?.target
}

/**
 * As configurações da parte que valem juntas: as do Vite num comando, com as do `tsconfig` de reserva, e as do `tsconfig`
 * sozinhas, ou nenhuma, como o compilador as vê. O que só outro comando define fica de fora, porque completaria um ciclo
 * que não existe.
 */
function contextsOf(sets) {
  const typescript = sets.filter((set) => set.typescript)
  // Cada `tsconfig` responde por arquivos diferentes, e por isso todos ficam, com um deles na frente.
  const compiled = typescript.map((first) => [first, ...typescript.filter((set) => set !== first)])
  const vite = Object.values(Object.groupBy(sets.filter((set) => !set.typescript), ({ context }) => context))
  const alone = compiled.length > 0 ? compiled : [[]]
  return [...vite.flatMap((own) => alone.map((reserve) => [...own, ...reserve])), ...alone]
}

/**
 * Os apelidos em cada contexto, para as ferramentas que seguem um destino só: o mesmo texto pode levar a um arquivo no
 * servidor e a outro no build. O contexto que não muda nenhum destino escrito no código fica de fora.
 */
export async function aliasContexts(root) {
  const aliases = await loadAliases(root)
  const files = PARTS.flatMap((part) => listFiles(root, part)).filter((file) => !isBuilt(file) && (SOURCE.test(file) || STYLE.test(file)))
  const written = files.flatMap((file) => [...new Set(readLiterals(root, file))].map((literal) => [file, literal]))
  const choices = PARTS.map((part) => [part, contextsOf(aliases[part])])
  const count = Math.max(...choices.map(([, ofPart]) => ofPart.length))
  const contexts = new Map()
  for (let index = 0; index < count; index++) {
    // Um apelido só vale na própria parte, então cada contexto de uma pode rodar junto de qualquer um da outra.
    const context = { root, ...Object.fromEntries(choices.map(([part, ofPart]) => [part, ofPart[index % ofPart.length]])) }
    const targets = JSON.stringify(written.map(([file, literal]) => aliasTarget(context, file, literal) ?? null))
    if (!contexts.has(targets)) contexts.set(targets, context)
  }
  return [...contexts.values()]
}

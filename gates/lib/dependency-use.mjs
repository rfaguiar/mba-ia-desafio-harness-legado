// A ferramenta dá alguns nomes como usados sem nenhum uso no projeto. Aqui cada um só vale com o sinal de uso dele.
import fs from 'node:fs'
import { isBuiltin } from 'node:module'
import path from 'node:path'
import ts from 'typescript'
import { readLiterals, walk } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { listFiles, SOURCE } from './sources.mjs'

// Nomes que ela credita pelo próprio nome, pela declaração ou por um plugin.
const CREDITED = [
  ...['knip', 'typescript', '@types/(jest|bun|node)'],
  // Compiladores que ela liga só porque o pacote está declarado.
  ...['sass', 'sass-embedded', 'node-sass', 'less', 'stylus', 'remark-mdx', '@mdx-js/.+', '@tsrx/.+'],
  // Plugins que creditam o pacote sem configuração nenhuma.
  ...['git-hooks', 'hardhat', '(@fastify/)?pre-commit', '@react-native-community/cli.*', '@iconify(/json|-json/.+)'],
].join('|')
const CREDITED_NAMES = new RegExp(`^(${CREDITED})$`)

const VITE_CONFIG = /(^|\/)vite(st)?(\.[\w-]+)*\.config\.[cm]?[jt]s$/

// Usos que não citam o nome do pacote: `files` pelo nome de um arquivo, `literal` por um texto do código, `code` por um
// trecho dele (só nos arquivos de `inside`), `script` por um comando e `key` por uma chave do package.json.
const SIGNS = [
  [/^typescript$/, { files: /\.[cm]?tsx?$|(^|\/)tsconfig[^/]*\.json$/ }],
  [/^(sass|sass-embedded|node-sass)$/, { files: /\.s[ac]ss$/ }],
  [/^less$/, { files: /\.less$/ }],
  [/^stylus$/, { files: /\.styl(us)?$/ }],
  [/^(@mdx-js\/.+|remark-mdx)$/, { files: /\.mdx$/ }],
  [/^@tsrx\//, { files: /\.tsrx$/ }],
  [/^git-hooks$/, { files: /(^|\/)\.githooks\// }],
  [/^hardhat$/, { files: /(^|\/)hardhat\.config\./ }],
  [/^(@fastify\/)?pre-commit$/, { key: /^pre-?commit$/ }],
  [/^@react-native-community\/cli/, { script: 'react-native' }],
  [/^@iconify(\/json$|-json\/)/, { literal: /^(~icons|virtual:icons)\// }],
  [/^prisma$/, { files: /\.prisma$|(^|\/)prisma\.config\./ }],
  [/^babel-plugin-react-compiler$/, { code: /\breactCompilerPreset\b/ }],
  [/^@vitest\/ui$/, { code: /\bui\s*:\s*true\b/, inside: VITE_CONFIG }],
  [/^@vitejs\/devtools$/, { code: /\bdevtools\s*:\s*(true|\{)/, inside: VITE_CONFIG }],
  [/^(pg|pg-hstore)$/, { literal: /^postgres(ql)?$/ }],
  [/^mysql2$/, { literal: /^(mysql|mariadb)$/ }],
  [/^tedious$/, { literal: /^mssql$/ }],
  [/^(sqlite3|better-sqlite3)$/, { literal: /^sqlite$/ }],
]

const NODE_GLOBALS = new Set(['process', 'Buffer', '__dirname', '__filename', 'global', 'setImmediate', 'NodeJS'])
const NODE_REFERENCE = /\/\/\/\s*<reference\s+types=["']node["']/

const words = (command) => command.split(/[^\w@/-]+/)

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

/** As opções do tsconfig da parte, já com o `extends`. */
function compilerOptions(directory) {
  const { config = {} } = ts.readConfigFile(path.join(directory, 'tsconfig.json'), ts.sys.readFile)
  return ts.parseJsonConfigFileContent(config, { ...ts.sys, readDirectory: () => [] }, directory).options
}

/** O pacote traz os próprios tipos, e o compilador nunca chega ao `@types` dele. */
function shipsTypes(directory, typed) {
  const name = typed.includes('__') ? `@${typed.replace('__', '/')}` : typed
  const from = path.join(directory, 'src/index.ts')
  const found = ts.resolveModuleName(name, from, compilerOptions(directory), ts.sys).resolvedModule
  return Boolean(found && /\.[cm]?tsx?$/.test(found.resolvedFileName) && !found.resolvedFileName.includes('/@types/'))
}

/** O módulo que um nó carrega: import, export de outro módulo, `require` ou `import()`. */
function loadedModule({ type, source, expression, callee, arguments: args }) {
  if (source) return source.value ?? source.literal?.value
  if (type === 'TSExternalModuleReference') return expression.value
  return callee?.name === 'require' ? args[0]?.value : undefined
}

/** O código usa algo que só os tipos do Node declaram. */
function usesNode(code, file) {
  if (NODE_REFERENCE.test(code)) return true
  const parsed = parseSource(code, file)
  if (!parsed) return false
  let found = parsed.scopeManager.globalScope.through.some(({ identifier }) => NODE_GLOBALS.has(identifier.name))
  walk(parsed, (node) => {
    const loaded = loadedModule(node)
    const meta = node.type === 'MemberExpression' && node.object.type === 'MetaProperty'
    found ||= (typeof loaded === 'string' && isBuiltin(loaded)) || (meta && /^(dirname|filename)$/.test(node.property.name))
  })
  return found
}

/** O que a parte mostra sobre o uso de cada dependência dela. */
function evidenceOf(root, part, manifest) {
  const directory = path.join(root, part)
  const files = listFiles(root, part).filter((file) => !file.startsWith(`${part}/dist/`))
  const sources = files.filter((file) => SOURCE.test(file))
  const scripts = Object.values(manifest.scripts ?? {}).flatMap(words)
  const literals = sources.flatMap((file) => readLiterals(root, file))
  const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

  const written = (name) => scripts.includes(name) || literals.some((text) => text === name || text.startsWith(`${name}/`))

  function signed(name) {
    const [, sign] = SIGNS.find(([names]) => names.test(name)) ?? []
    if (!sign) return false
    if (sign.script) return scripts.includes(sign.script)
    if (sign.literal) return literals.some((text) => sign.literal.test(text))
    if (sign.key) return Object.keys(manifest).some((key) => sign.key.test(key))
    if (sign.files) return files.some((file) => sign.files.test(file))
    return sources.some((file) => (!sign.inside || sign.inside.test(file)) && sign.code.test(read(file)))
  }

  const nodeTypes = () =>
    compilerOptions(directory).types?.includes('node') || sources.some((file) => usesNode(read(file), file))

  return {
    literals,
    shows: (name) =>
      name === '@types/node' ? written(name) || nodeTypes() : written(name.replace(/^@types\//, '')) || signed(name),
  }
}

/** Os pares opcionais dos pacotes instalados que a parte declara. */
function optionalPeers(root, part, names) {
  return new Set(
    names.flatMap((name) => {
      const file = path.join(root, part, 'node_modules', name, 'package.json')
      if (!fs.existsSync(file)) return []
      const { peerDependenciesMeta = {} } = readJson(file)
      return Object.keys(peerDependenciesMeta).filter((peer) => peerDependenciesMeta[peer].optional)
    }),
  )
}

/** Os pacotes que o campo `imports` apelida, com o padrão das chaves de cada um. */
function aliasedByImports({ imports = {} }) {
  return Object.entries(imports).flatMap(([key, target]) => {
    const pattern = new RegExp(`^${key.split('*').map((text) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`)
    const targets = JSON.stringify(target).match(/"[^".#!][^"]*"/g) ?? []
    return targets.map((text) => [text.slice(1, -1).match(/^(@[^/]+\/)?[^/]+/)[0], pattern])
  })
}

/** O uso das dependências de uma parte: o que a ferramenta deixa passar e o que ela acusa sem razão. */
export function dependencyUse(root, part, manifest, sections) {
  const directory = path.join(root, part)
  const declared = [...new Set(sections.flatMap((section) => Object.keys(manifest[section] ?? {})))]
  const { literals, shows } = evidenceOf(root, part, manifest)
  const peers = optionalPeers(root, part, declared)
  const aliased = aliasedByImports(manifest)

  function redundantTypes(name) {
    const typed = name.match(/^@types\/(.+)/)?.[1]
    return Boolean(typed) && !compilerOptions(directory).types?.includes(typed) && shipsTypes(directory, typed)
  }

  /** Só o apelido do `imports` cita o pacote, e nenhum código usa o apelido. */
  function onlyAliased(name) {
    const keys = aliased.filter(([target]) => target === name).map(([, key]) => key)
    const used = (text) => text === name || text.startsWith(`${name}/`) || keys.some((key) => key.test(text))
    return keys.length > 0 && !literals.some(used)
  }

  const unused = (name) => redundantTypes(name) || onlyAliased(name) || (CREDITED_NAMES.test(name) && !shows(name))

  return {
    /** Declarados que a ferramenta dá como usados e que nada no projeto usa. */
    unused: () => declared.filter(unused),
    /** Par opcional que a ferramenta acusa e que o projeto usa. */
    usedPeer: (name) => peers.has(name) && shows(name),
  }
}

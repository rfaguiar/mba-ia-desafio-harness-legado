// Exports que ninguém importa e que mesmo assim têm uso: uma ferramenta os lê pelo nome ou pelo lugar do arquivo.
import fs from 'node:fs'
import { isBuiltin } from 'node:module'
import path from 'node:path'
import { findFile } from './aliases.mjs'
import { globReads } from './glob-reads.mjs'
import { readLiterals } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { isBuilt, listSources } from './sources.mjs'

// Só na raiz da parte, onde a ferramenta procura a própria configuração.
const TOOL_CONFIG = /^([^/]+\.(config|workspace|projects)|\.[\w-]+rc)\.[cm]?[jt]s$/
// O que a ferramenta chama num arquivo que a configuração cita pelo caminho, como o `globalSetup`.
const CALLED_BY_PATH = ['default', 'setup', 'teardown']
const MOCKS = /(^|\/)__mocks__\//

const parse = (root, file) => parseSource(fs.readFileSync(path.join(root, file), 'utf8'), file)

// Com `export * from`, os nomes estão em outro módulo, e qualquer um vale.
const ANY_NAME = '*'

const isTypeOnly = ({ type, importKind }) => /^TS(Interface|TypeAlias)Declaration$/.test(type) || importKind === 'type'

/** Os nomes que só valem como tipo no arquivo, declarados ou importados. */
function typeNames(statements) {
  const declared = statements.map((node) => node.declaration ?? node).filter(isTypeOnly)
  const imported = statements
    .filter(({ type }) => type === 'ImportDeclaration')
    .flatMap((node) => node.specifiers.filter((specifier) => isTypeOnly(node) || isTypeOnly(specifier)))
  return new Set([...declared.map(({ id }) => id?.name), ...imported.map(({ local }) => local.name)])
}

/** O que o módulo exporta: cada nome, e se ele só existe como tipo. */
function exportsOf(root, file) {
  const statements = parse(root, file)?.ast.body ?? []
  const types = typeNames(statements)
  return statements.flatMap((node) => {
    const { declaration, specifiers } = node
    const type = node.exportKind === 'type'
    if (node.type === 'ExportAllDeclaration') return [{ name: node.exported?.name ?? ANY_NAME, type }]
    if (node.type === 'ExportDefaultDeclaration') {
      return [{ name: 'default', type: isTypeOnly(declaration) || types.has(declaration.name) }]
    }
    if (node.type !== 'ExportNamedDeclaration') return []
    if (declaration) return (declaration.declarations ?? [declaration]).map(({ id }) => ({ name: id?.name, type }))
    return specifiers.map(({ exportKind, local, exported }) => ({
      name: exported.name ?? exported.value,
      type: type || exportKind === 'type' || (!node.source && types.has(local.name)),
    }))
  })
}

/** Os arquivos que a configuração de uma ferramenta, na raiz da parte, cita pelo caminho. */
function citedByConfig(root, part) {
  const configs = listSources(root, part).filter((file) => TOOL_CONFIG.test(path.posix.relative(part, file)))
  return new Set(
    configs.flatMap((config) =>
      readLiterals(root, config)
        .filter((literal) => literal.startsWith('.') || literal.includes('/'))
        .map((literal) => findFile(root, path.posix.join(part, literal))),
    ),
  )
}

/** O módulo que o `__mocks__/x` troca: o arquivo `x` ao lado, o pacote `x` ou nada, quando não existe nenhum. */
export function mockedModule(root, part, file) {
  const [folder, rest] = file.split(/__mocks__\/(.*)/)
  const name = rest.replace(/\.[cm]?[jt]sx?$/, '')
  const installed = isBuiltin(name) || fs.existsSync(path.join(root, part, 'node_modules', name, 'package.json'))
  return findFile(root, `${folder}${name}`) ?? (installed ? name : undefined)
}

/** Vale num `__mocks__/x` o que o original exporta. De um pacote, vale qualquer nome. */
function mocked(root, part, file) {
  const original = mockedModule(root, part, file)
  if (!original?.startsWith(`${part}/`)) return () => Boolean(original)
  const names = exportsOf(root, original).map(({ name }) => name)
  return (exported) => names.includes(exported) || names.includes(ANY_NAME) || exported === ANY_NAME
}

/** O export acusado: ele mesmo ou, num `export * from`, os do módulo de onde ele vem. */
function accused(root, file, name) {
  const from = name.match(/^\* from '(.+)'$/)?.[1]
  if (!from) {
    const same = exportsOf(root, file).filter((exported) => exported.name === name)
    return [{ name, type: same.length > 0 && same.every(({ type }) => type) }]
  }
  const source = from.startsWith('.') && findFile(root, path.posix.join(path.posix.dirname(file), from))
  return source ? exportsOf(root, source).filter((exported) => exported.name !== 'default') : [{ name: ANY_NAME, type: false }]
}

/** Diz, para os exports sem import de uma parte, quais têm uso por convenção. */
export function conventions(root, aliases, part) {
  const globs = globReads(root, aliases, part)
  const cited = citedByConfig(root, part)
  return (file) => {
    const globbed = globs.filter(({ loads }) => loads(file))
    const replaced = MOCKS.test(file) ? mocked(root, part, file) : () => false
    const config = TOOL_CONFIG.test(path.posix.relative(part, file))
    const called = cited.has(file) ? [...CALLED_BY_PATH, ANY_NAME] : []
    const used = (found) => {
      const { name } = found
      return (config && name === 'default') || called.includes(name) || replaced(name) || globbed.some(({ reads }) => reads(found))
    }
    return (name) => accused(root, file, name).some(used)
  }
}

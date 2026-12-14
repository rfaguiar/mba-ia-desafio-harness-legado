// O que cada `import.meta.glob` carrega: os arquivos e, deles, o export que ele lê em execução.
import fs from 'node:fs'
import path from 'node:path'
import { aliasTargets } from './aliases.mjs'
import { bare, fixedText, isImportMeta, readLiterals, walk, writtenText } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { isBuilt, listSources } from './sources.mjs'
import { escapeGlob, globToRegExp } from './vite-glob.mjs'

const EVERY_NAME = '*'
// O arquivo chega como texto, endereço ou worker, e ninguém lê o que ele exporta.
const NOT_A_MODULE = /(^|[?&])(raw|url|worker|sharedworker)\b/

const keyOf = ({ key }) => key?.name ?? key?.value

/** O texto da consulta, que pode vir escrita ou como objeto. */
function queryText(query) {
  if (!query) return ''
  return query.type === 'ObjectExpression' ? query.properties.map(keyOf).join('&') : writtenText(query)
}

/** O valor de uma opção da chamada. O Vite só aceita um objeto escrito no lugar. */
function optionOf(call, name) {
  const options = bare(call.arguments[1])
  return options?.type === 'ObjectExpression' ? bare(options.properties.find((property) => keyOf(property) === name)?.value) : undefined
}

/** O export pedido nas opções: um nome, `*` para todos ou `undefined` para nenhum. Sem opções vale o módulo inteiro. */
function nameRead(call) {
  const option = (name) => optionOf(call, name)
  if (NOT_A_MODULE.test(queryText(option('query') ?? option('as')))) return undefined
  const asked = option('import')
  return asked ? writtenText(asked) : EVERY_NAME
}

/** O export de tipo não existe em execução, e um `export *` (nome `*`) não leva o `default`. */
function readerOf(asked) {
  if (asked === undefined) return () => false
  return ({ name, type }) => !type && (asked === EVERY_NAME || asked === name || (name === EVERY_NAME && asked !== 'default'))
}

/** Os nós dos padrões de um `import.meta.glob`, ou nenhum quando o nó não é a chamada dele. */
export function globPatterns({ type, callee, arguments: args }) {
  const isGlob = type === 'CallExpression' && isImportMeta(callee.object) && callee.property.name === 'glob'
  return isGlob ? [bare(args[0])?.elements ?? args[0]].flat().map(bare).filter((node) => fixedText(node) !== undefined) : []
}

/**
 * O caminho, a partir da raiz do repositório, de um padrão da chamada sem o `!`, ou undefined quando ele começa por
 * apelido. A opção `base` troca a pasta de onde parte o padrão relativo.
 */
function globPath(call, part, from, pattern) {
  // No build, o que começa por `**` só alcança a pasta da parte.
  if (/^(\/|\*\*)/.test(pattern)) return path.posix.join(part, pattern)
  if (!pattern.startsWith('.')) return undefined
  const base = fixedText(optionOf(call, 'base')) ?? '.'
  return path.posix.join(base.startsWith('/') ? part : escapeGlob(path.posix.dirname(from)), base, pattern)
}

/** Diz se a chamada, escrita no arquivo `from`, carrega um arquivo. */
export function globLoads(aliases, part, from, call) {
  const flags = { dot: optionOf(call, 'exhaustive')?.value === true, ignoreCase: optionOf(call, 'caseSensitive')?.value === false }
  const expressions = (pattern) => {
    const direct = globPath(call, part, from, pattern)
    const targets = [...(direct ? [direct] : []), ...aliasTargets(aliases, from, pattern, { isGlob: true })]
    return targets.map((target) => globToRegExp(target, flags))
  }
  const patterns = globPatterns(call).map(fixedText)
  const included = patterns.filter((pattern) => !pattern.startsWith('!')).flatMap(expressions)
  const excluded = patterns.filter((pattern) => pattern.startsWith('!')).flatMap((pattern) => expressions(pattern.slice(1)))
  const matches = (list, file) => list.some((expression) => expression.test(file))
  return (file) => file !== from && matches(included, file) && !matches(excluded, file)
}

/** Os textos do arquivo, sem os padrões de `import.meta.glob`: sozinho, um deles não diz o que a chamada exclui. */
export function literalsOutsideGlobs(root, file) {
  return readLiterals(root, file, (parsed) => {
    const patterns = new Set()
    walk(parsed, (node) => globPatterns(node).forEach((pattern) => patterns.add(pattern)))
    return patterns
  })
}

/**
 * Os `import.meta.glob` da parte: `from` é o arquivo da chamada, `loads` diz se ela carrega um arquivo, e `reads`, se lê
 * um export dele.
 */
export function globReads(root, aliases, part) {
  const found = []
  for (const from of listSources(root, part).filter((file) => !isBuilt(file))) {
    const parsed = parseSource(fs.readFileSync(path.join(root, from), 'utf8'), from)
    if (!parsed) continue
    walk(parsed, (node) => {
      if (globPatterns(node).length === 0) return
      found.push({ from, loads: globLoads(aliases, part, from, node), reads: readerOf(nameRead(node)) })
    })
  }
  return found
}

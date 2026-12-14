// O que cada `import.meta.glob` carrega: os arquivos e, deles, o export que ele lê em execução.
import fs from 'node:fs'
import path from 'node:path'
import { aliasTargets } from './aliases.mjs'
import { bare, fixedText, globToRegExp, isImportMeta, readLiterals, walk, writtenText } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { isBuilt, listSources } from './sources.mjs'

const EVERY_NAME = '*'
// O arquivo chega como texto, endereço ou worker, e ninguém lê o que ele exporta.
const NOT_A_MODULE = /(^|[?&])(raw|url|worker|sharedworker)\b/

const keyOf = ({ key }) => key?.name ?? key?.value

/** O texto da consulta, que pode vir escrita ou como objeto. */
function queryText(query) {
  if (!query) return ''
  return query.type === 'ObjectExpression' ? query.properties.map(keyOf).join('&') : writtenText(query)
}

/** O export pedido nas opções: um nome, `*` para todos ou `undefined` para nenhum. */
function nameRead(options) {
  const node = bare(options)
  // Sem opções vale o módulo inteiro. O Vite só aceita um objeto escrito no lugar.
  if (node?.type !== 'ObjectExpression') return EVERY_NAME
  const option = (name) => bare(node.properties.find((property) => keyOf(property) === name)?.value)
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

  function matcher(from, pattern) {
    const base = pattern.startsWith('/') ? part : path.posix.dirname(from)
    const direct = /^[./]/.test(pattern) ? [path.posix.join(base, pattern)] : []
    const expressions = [...direct, ...aliasTargets(aliases, from, pattern)].map(globToRegExp)
    return (file) => expressions.some((expression) => expression.test(file))
  }

  for (const from of listSources(root, part).filter((file) => !isBuilt(file))) {
    const parsed = parseSource(fs.readFileSync(path.join(root, from), 'utf8'), from)
    if (!parsed) continue
    walk(parsed, (node) => {
      const patterns = globPatterns(node).map(fixedText)
      if (patterns.length === 0) return
      const included = patterns.filter((pattern) => !pattern.startsWith('!')).map((pattern) => matcher(from, pattern))
      const excluded = patterns.filter((pattern) => pattern.startsWith('!')).map((pattern) => matcher(from, pattern.slice(1)))
      const loads = (file) => included.some((matches) => matches(file)) && !excluded.some((matches) => matches(file))
      found.push({ from, loads, reads: readerOf(nameRead(node.arguments[1])) })
    })
  }
  return found
}

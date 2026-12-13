import fs from 'node:fs'
import path from 'node:path'
import { parseSource } from './parse.mjs'
import { SOURCE, STYLE } from './sources.mjs'

const QUOTED = /(['"])((?:(?!\1)[^\n])*)\1/g
const URL_WITHOUT_QUOTES = /url\(\s*([^'")\s]+)\s*\)/g
const COMMENTS = /\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g

/** Percorre a AST. `visit` recebe cada nó e o pai dele. */
export function walk({ ast, visitorKeys }, visit) {
  const stack = [[ast, null]]
  while (stack.length > 0) {
    const [node, parent] = stack.pop()
    visit(node, parent)
    for (const key of visitorKeys[node.type] ?? []) {
      for (const child of [node[key]].flat()) {
        if (child) stack.push([child, node])
      }
    }
  }
}

/** Os textos escritos num código. Num texto com interpolação, cada uma vira `*`. */
function codeLiterals(parsed) {
  const found = []
  walk(parsed, (node) => {
    if (node.type === 'Literal' && typeof node.value === 'string') found.push(node.value)
    if (node.type === 'TemplateLiteral') found.push(node.quasis.map(({ value }) => value.cooked ?? value.raw).join('*'))
  })
  return found
}

/** Os textos de um arquivo que podem ser um caminho: de código, folha de estilo, HTML ou JSON. */
export function readLiterals(root, file) {
  const read = () => fs.readFileSync(path.join(root, file), 'utf8')
  if (SOURCE.test(file)) {
    const parsed = parseSource(read(), file)
    return parsed ? codeLiterals(parsed) : []
  }
  if (!STYLE.test(file) && !/\.(html|json)$/.test(file)) return []
  const text = read().replace(COMMENTS, ' ')
  const quoted = [...text.matchAll(QUOTED)].map((match) => match[2])
  const urls = STYLE.test(file) ? [...text.matchAll(URL_WITHOUT_QUOTES)].map((match) => match[1]) : []
  return [...quoted, ...urls]
}

/** O padrão de `import.meta.glob`, ou o de um texto com interpolação, como expressão regular. */
export function globToRegExp(glob) {
  const parts = glob.split(/(\*\*\/|\*\*|\*|\?|\{[^{}]*\})/)
  const source = parts.map((part) => {
    if (part === '**/') return '(?:.*/)?'
    if (part === '**') return '.*'
    if (part === '*') return '[^/]*'
    if (part === '?') return '[^/]'
    if (part.startsWith('{')) return `(?:${part.slice(1, -1).split(',').map(escape).join('|')})`
    return escape(part)
  })
  return new RegExp(`^${source.join('')}$`)
}

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

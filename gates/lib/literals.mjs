import fs from 'node:fs'
import path from 'node:path'
import { parseSource } from './parse.mjs'
import { SOURCE, STYLE } from './sources.mjs'
import { withoutComments } from './styles.mjs'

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

/** A expressão sem conversão de tipo, `!` nem `?.` em volta. */
export function bare(node) {
  const wrapped = /^(TS(As|Satisfies|NonNull)Expression|TSTypeAssertion|ChainExpression)$/.test(node?.type)
  return wrapped ? bare(node.expression) : node
}

const isJoin = (node) => node?.type === 'BinaryExpression' && node.operator === '+'

/** O texto que uma expressão forma, emendado ou não. O que só se conhece em execução vira `*`. */
export function writtenText(node) {
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value
  if (isJoin(node)) return writtenText(node.left) + writtenText(node.right)
  if (node.type !== 'TemplateLiteral') return '*'
  const interpolated = node.expressions.map(writtenText)
  return node.quasis.map(({ value }, index) => (value.cooked ?? value.raw) + (interpolated[index] ?? '')).join('')
}

/** Os textos escritos num código. O texto emendado com `+` entra também inteiro. */
function codeLiterals(parsed) {
  const found = []
  walk(parsed, (node, parent) => {
    const single = (node.type === 'Literal' && typeof node.value === 'string') || node.type === 'TemplateLiteral'
    const whole = isJoin(node) && !isJoin(parent)
    if (!single && !whole) return
    const text = writtenText(node)
    // Uma soma de valores não tem texto nenhum.
    if (single || /[^*]/.test(text)) found.push(text)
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
  const text = STYLE.test(file) ? withoutComments(read(), file) : read().replace(COMMENTS, ' ')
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
    if (part.startsWith('{')) return `(?:${part.slice(1, -1).split(',').map(escapeRegExp).join('|')})`
    return escapeRegExp(part)
  })
  return new RegExp(`^${source.join('')}$`)
}

export function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// O que a ferramenta lê de cada arquivo: sem as marcações que escondem export e com os apelidos já resolvidos.
import fs from 'node:fs'
import path from 'node:path'
import { exportName } from '../lib/module-reads.mjs'
import { aliasTargets, findFile } from '../lib/aliases.mjs'
import { walk } from '../lib/literals.mjs'
import { parseSource } from '../lib/parse.mjs'
import { isBuilt, listSources } from '../lib/sources.mjs'
import { STRING, withoutComments } from '../lib/styles.mjs'
import { vitestLoads } from '../lib/vitest-loads.mjs'
import { reexportCompilers } from './namespace-reexports.mjs'

// A ferramenta deixa de acusar o export com uma destas marcações, em qualquer comentário, e não há opção para
// desligar isso. O fim do nome é o mesmo que ela usa.
const EXEMPTING_TAG = /@(?=(public|beta|alias)(?![A-Za-z0-9_]))/g
// Num arquivo TypeScript o compilador ignora o tipo citado em JSDoc, e a ferramenta o conta como uso.
const JSDOC_IMPORT = /\bimport(?=\(\s*['"])|@import(?=\s[^'"]*['"])/g
const TYPESCRIPT = /\.[cm]?tsx?$/
// O texto vem antes, para que um `@import` escrito dentro dele não conte.
const STYLE_IMPORT = new RegExp(
  `${STRING}|(?:@import\\s+(?:url\\(\\s*)?|(?:\\bcomposes|@value)\\b[^;{}]*?\\bfrom\\s+)['"]?([^'")\\s;]+)`,
  'g',
)

const aliases = JSON.parse(process.env.BALCAO_ALIASES ?? '{}')

/** O próprio padrão, quando ele casa com algum arquivo. */
const matching = (pattern) => (fs.globSync(pattern, { cwd: aliases.root }).length > 0 ? pattern : undefined)

/** O alvo é o nome de um pacote instalado na parte, e não um caminho que não existe. */
const installed = (part, target) => {
  const name = target.match(/^(@[\w.-]+\/)?[\w-][\w.-]*/)?.[0]
  return Boolean(name) && fs.existsSync(path.join(aliases.root, part, 'node_modules', name, 'package.json'))
}

/** O caminho relativo, ou o pacote, que um texto escrito no arquivo alcança por apelido. */
function unaliased(part, file, written) {
  const from = path.posix.join(part, path.relative(process.env.BALCAO_KNIP_DIR ?? '', file))
  for (const target of aliasTargets(aliases, from, written)) {
    const found = target.includes('*') ? matching(target) : findFile(aliases.root, target)
    if (found) {
      const relative = path.posix.relative(path.posix.dirname(from), found)
      return relative.startsWith('.') ? relative : `./${relative}`
    }
    if (target !== written && installed(part, target)) return target
  }
}

/** Troca trechos do código, do fim para o começo, para as posições continuarem valendo. */
const replace = (code, edits) =>
  edits.sort(([a], [b]) => b[0] - a[0]).reduce((out, [[start, end], text]) => out.slice(0, start) + text + out.slice(end), code)

// Pede ao módulo um nome que não existe: a ferramenta segue o arquivo sem dar como usado o que ele exporta.
const ONLY_EFFECT = '.then(({ __efeito }) => __efeito)'

/** O que uma instrução roda, sem contar `await`, `void`, `.catch()` e `.finally()`. */
function bareExpression(node) {
  if (node.type === 'AwaitExpression' || node.type === 'UnaryExpression') return bareExpression(node.argument)
  if (/^(catch|finally)$/.test(node.callee?.property?.name)) return bareExpression(node.callee.object)
  return node
}

/** O `import()` que roda sem ninguém usar o módulo: solto numa instrução ou com um `.then()` sem parâmetro. */
function effectOnlyImport(node) {
  let found
  if (node.type === 'ExpressionStatement') found = bareExpression(node.expression)
  if (node.callee?.property?.name === 'then' && node.arguments[0]?.params?.length === 0) found = node.callee.object
  return found?.type === 'ImportExpression' ? found : undefined
}

/** Os trechos, como `vi.importActual`, que trocados por `import` deixam o `import()` que são. A ferramenta não os conhece. */
function importHeads(parsed) {
  return vitestLoads(parsed)
    .filter(({ direct, path: loaded }) => direct && typeof loaded.value === 'string')
    .map(({ node: { callee, typeArguments } }) => [callee.range[0], (typeArguments ?? callee).range[1]])
}

function rewriteCode(part, code, file) {
  const parsed = parseSource(code, file)
  if (!parsed) return code.replace(EXEMPTING_TAG, '@_')
  const comment = (text) => {
    const kept = text.replace(EXEMPTING_TAG, '@_')
    return TYPESCRIPT.test(file) ? kept.replace(JSDOC_IMPORT, '$&_') : kept
  }
  const edits = parsed.ast.comments.map(({ range }) => [range, comment(code.slice(...range))])
  const heads = importHeads(parsed)
  walk(parsed, (node, parent) => {
    const effect = effectOnlyImport(node)
    if (effect) edits.push([[effect.range[1], effect.range[1]], ONLY_EFFECT])
    const template = node.type === 'TemplateLiteral' && node.expressions.length === 0
    const written = template ? node.quasis[0].value.cooked : node.value
    if ((node.type !== 'Literal' && !template) || typeof written !== 'string') return
    if (/^(Import|Export)(Specifier|AllDeclaration)$/.test(parent.type) && node !== parent.source) {
      edits.push([node.range, exportName(written)])
      return
    }
    const target = unaliased(part, file, written)
    if (target) edits.push([node.range, JSON.stringify(target)])
  })
  const kept = edits.filter(([[start, end]]) => !heads.some(([from, to]) => from <= start && end <= to))
  return replace(code, [...kept, ...heads.map((head) => [head, 'import'])])
}

/** Os `@import` e `composes ... from` de uma folha de estilo viram imports, que a ferramenta sabe seguir. */
function styleImports(part, source, file) {
  return [...withoutComments(source, file).matchAll(STYLE_IMPORT)]
    .filter(([, target]) => target)
    .map(([, target]) => {
      const sibling = fs.existsSync(path.resolve(path.dirname(file), target))
      const written = sibling && !target.startsWith('.') ? `./${target}` : target
      return `import '${(!sibling && unaliased(part, file, target)) || written}'`
    })
    .join('\n')
}

/** O texto que a ferramenta lê de cada arquivo de código da pasta conferida. */
export function readSources() {
  const part = path.relative(aliases.root, process.env.BALCAO_KNIP_DIR)
  const files = listSources(aliases.root, part).filter((file) => !isBuilt(file))
  const read = compilers(part)
  return new Map(
    files.map((file) => {
      const full = path.join(aliases.root, file)
      return [full, read[path.extname(file).slice(1)](fs.readFileSync(full, 'utf8'), full)]
    }),
  )
}

export function compilers(part) {
  const code = Object.entries(reexportCompilers).map(([extension, reexport]) => [
    extension,
    (source, file) => reexport(rewriteCode(part, source, file), file),
  ])
  const styles = part === 'web' ? ['css', 'scss', 'sass', 'less'] : []
  const style = (source, file) => styleImports(part, source, file)
  return Object.fromEntries([...code, ...styles.map((extension) => [extension, style])])
}

import { parseSource } from '../lib/parse.mjs'

const EXTENSIONS = ['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs']

/** O nome que a instrução reexporta como um objeto, com o módulo, ou null. */
function namespaceExport(node) {
  if (node.type === 'ExportAllDeclaration' && node.exported) return { name: node.exported, from: node.source }
  if (node.type !== 'ExportNamedDeclaration' || node.declaration?.type !== 'TSImportEqualsDeclaration') return null
  const { id, moduleReference } = node.declaration
  const external = moduleReference.type === 'TSExternalModuleReference'
  return external ? { name: id, from: moduleReference.expression } : null
}

/**
 * A ferramenta não acusa `export * as nome from` nem `export import nome = require()` sem uso. Reescritos como
 * import seguido de export, na mesma quantidade de linhas, o nome passa a ser conferido como os outros.
 */
function rewrite(code, file) {
  if (!/\bexport\b[^;]*?(\*|\bimport\b)/.test(code)) return code
  const statements = parseSource(code, file)?.ast.body ?? []
  const text = ({ range }) => code.slice(...range)
  let result = code
  for (const [index, node] of [...statements.entries()].reverse()) {
    const found = namespaceExport(node)
    if (!found) continue
    const local = `__reexport${index}`
    const replacement = `import * as ${local} from ${text(found.from)}; export { ${local} as ${text(found.name)} };`
    const lines = '\n'.repeat(text(node).split('\n').length - 1)
    result = result.slice(0, node.range[0]) + replacement + lines + result.slice(node.range[1])
  }
  return result
}

export const reexportCompilers = Object.fromEntries(EXTENSIONS.map((extension) => [extension, rewrite]))

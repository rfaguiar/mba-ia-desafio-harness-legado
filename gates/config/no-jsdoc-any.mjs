import ts from 'typescript'

const ANY = new Set([ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.JSDocAllType, ts.SyntaxKind.JSDocUnknownType])

/** No JavaScript, o tipo vem do JSDoc, e a regra de `any` do lint não lê comentário. */
export default {
  meta: { type: 'problem', schema: [], messages: { any: 'Troque o any do JSDoc por um tipo.' } },
  create(context) {
    return {
      Program() {
        const { text } = context.sourceCode
        const source = ts.createSourceFile(context.filename, text, ts.ScriptTarget.Latest, true)
        const visit = (node) => {
          if (ANY.has(node.kind)) {
            context.report({ loc: context.sourceCode.getLocFromIndex(node.getStart(source)), messageId: 'any' })
          }
          node.getChildren(source).forEach(visit)
        }
        visit(source)
      },
    }
  },
}

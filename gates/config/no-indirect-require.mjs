import { isIndirectReference, isLoaderMember, requireReferences } from '../lib/indirect-require.mjs'

/** `require` guardado, repassado ou chamado por outra via esconde o módulo das regras de import. */
export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: { indirect: 'Carregue o módulo com import ou com require de caminho fixo, que os gates consigam ler.' },
  },
  create(context) {
    const report = (node) => context.report({ node, messageId: 'indirect' })
    return {
      MemberExpression(node) {
        if (isLoaderMember(node)) report(node)
      },
      'Program:exit'() {
        const references = requireReferences(context.sourceCode.scopeManager.globalScope)
        references.filter((identifier) => isIndirectReference(identifier, identifier.parent)).forEach(report)
      },
    }
  },
}

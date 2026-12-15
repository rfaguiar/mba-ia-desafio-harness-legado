const NAMES = new Set(['fetch', 'XMLHttpRequest'])

/** O nome fixo de uma chave: `fetch`, `'fetch'` ou ``[`fetch`]``; o modelo com interpolação não tem nome fixo. */
function staticName(key, computed) {
  if (key.type === 'Identifier') return computed ? undefined : key.name
  if (key.type === 'Literal') return key.value
  if (key.type === 'TemplateLiteral' && key.expressions.length === 0) return key.quasis[0].value.cooked
  return undefined
}

/**
 * Reconhece `fetch` e `XMLHttpRequest` pelo símbolo a que o código chega, e não pelo nome escrito: vale a declaração
 * global da biblioteca do DOM, pelo nome solto ou como propriedade de `window`, `globalThis` e `self`. Um nome declarado
 * no próprio arquivo, importado de outro módulo ou de um objeto tipado por um pacote instalado não é o global.
 */
export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: { network: 'Chame a rede só em web/src/api/.' },
  },
  create(context) {
    const services = context.sourceCode.parserServices
    const { program } = services
    const checker = program.getTypeChecker()

    /** O símbolo tem declaração numa biblioteca padrão do TypeScript, como a do DOM (`lib.dom.d.ts`). */
    const isGlobal = (symbol) =>
      NAMES.has(symbol?.name) &&
      symbol.declarations?.some((declaration) => program.isSourceFileDefaultLibrary(declaration.getSourceFile()))

    function check(node, symbol) {
      if (isGlobal(symbol)) context.report({ node, messageId: 'network' })
    }

    const symbolAt = (node) => checker.getSymbolAtLocation(services.esTreeNodeToTSNodeMap.get(node))

    return {
      Identifier(node) {
        if (NAMES.has(node.name)) check(node, symbolAt(node))
      },
      // O nome entre colchetes: `window['fetch']`, ``window[`fetch`]``.
      'MemberExpression[computed=true] > .property'(node) {
        if (NAMES.has(staticName(node, true))) check(node, symbolAt(node))
      },
      // A desestruturação, também a abreviada e a de chave fixa: `const { fetch } = window`, `{ 'fetch': f }`.
      'ObjectPattern > Property'(node) {
        const name = staticName(node.key, node.computed)
        if (!NAMES.has(name)) return
        check(node, services.getTypeAtLocation(node.parent).getProperty(name))
      },
    }
  },
}

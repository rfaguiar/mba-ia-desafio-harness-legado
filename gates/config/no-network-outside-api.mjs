const NAMES = new Set(['fetch', 'XMLHttpRequest'])

/**
 * Reconhece `fetch` e `XMLHttpRequest` pelo símbolo a que o código chega, e não pelo nome escrito: vale a declaração
 * global da biblioteca, pelo nome solto ou como propriedade de `window`, `globalThis` e `self`. Um nome declarado no
 * próprio arquivo ou importado de outro módulo não é o global.
 */
export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: { network: 'Chame a rede só em web/src/api/.' },
  },
  create(context) {
    const services = context.sourceCode.parserServices
    const checker = services.program.getTypeChecker()

    /** O símbolo vem de uma biblioteca instalada, como a do DOM. */
    const isGlobal = (symbol) =>
      NAMES.has(symbol?.name) &&
      symbol.declarations?.some((declaration) => declaration.getSourceFile().fileName.includes('/node_modules/'))

    function check(node, symbol) {
      if (isGlobal(symbol)) context.report({ node, messageId: 'network' })
    }

    const symbolAt = (node) => checker.getSymbolAtLocation(services.esTreeNodeToTSNodeMap.get(node))

    return {
      Identifier(node) {
        if (NAMES.has(node.name)) check(node, symbolAt(node))
      },
      // O nome entre colchetes: `window['fetch']`.
      'MemberExpression[computed=true] > .property'(node) {
        if (NAMES.has(node.value ?? node.quasis?.[0]?.value.cooked)) check(node, symbolAt(node))
      },
      // A desestruturação, também a abreviada: `const { fetch } = window`.
      'ObjectPattern > Property'(node) {
        const name = node.computed ? node.key.value : node.key.name
        if (!NAMES.has(name)) return
        check(node, services.getTypeAtLocation(node.parent).getProperty(name))
      },
    }
  },
}

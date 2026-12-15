const NAMES = new Set(['fetch', 'XMLHttpRequest'])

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
      // O nome entre colchetes: `window['fetch']`.
      'MemberExpression[computed=true] > .property'(node) {
        if (NAMES.has(node.value ?? node.quasis?.[0]?.value.cooked)) check(node, symbolAt(node))
      },
      // A desestruturação, também a abreviada e a de chave entre aspas: `const { fetch } = window`, `{ 'fetch': f }`.
      'ObjectPattern > Property'(node) {
        const name = node.key.type === 'Identifier' && !node.computed ? node.key.name : node.key.value
        if (!NAMES.has(name)) return
        check(node, services.getTypeAtLocation(node.parent).getProperty(name))
      },
    }
  },
}

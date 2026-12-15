const NAMES = new Set(['fetch', 'XMLHttpRequest'])

/** O nome fixo de uma chave: `fetch`, `'fetch'` ou ``[`fetch`]``; o modelo com interpolação não tem nome fixo. */
function staticName(key, computed) {
  if (key.type === 'Identifier') return computed ? undefined : key.name
  if (key.type === 'Literal') return key.value
  if (key.type === 'TemplateLiteral' && key.expressions.length === 0) return key.quasis[0].value.cooked
  return undefined
}

/** Os textos literais de um tipo: `'fetch'` dá `fetch`; a união `'fetch' | 'x'` dá os dois; `string` não dá nenhum. */
function literalNames(type) {
  if (type.isStringLiteral()) return [type.value]
  if (type.isUnion()) return type.types.flatMap(literalNames)
  return []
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

    /**
     * Os nomes a que a chave chega: o nome fixo ou, na chave calculada, os literais do seu tipo, como em
     * `const metodo = 'fetch'; window[metodo]`.
     */
    function keyNames(key, computed) {
      const name = staticName(key, computed)
      if (name !== undefined) return [name]
      return computed ? literalNames(services.getTypeAtLocation(key)) : []
    }

    /** Confere o símbolo de cada nome da chave como propriedade do tipo do objeto, para separar o global do objeto local. */
    function checkKey(node, key, computed, object) {
      const names = keyNames(key, computed).filter((name) => NAMES.has(name))
      if (names.length === 0) return
      const type = services.getTypeAtLocation(object)
      if (names.some((name) => isGlobal(type.getProperty(name)))) context.report({ node, messageId: 'network' })
    }

    return {
      Identifier(node) {
        if (NAMES.has(node.name)) check(node, symbolAt(node))
      },
      // O nome entre colchetes: `window['fetch']`, ``window[`fetch`]``, `window[metodo]` com `metodo` de tipo `'fetch'`.
      'MemberExpression[computed=true] > .property'(node) {
        checkKey(node, node, true, node.parent.object)
      },
      // A desestruturação, também a abreviada, a de chave fixa e a de chave calculada: `const { fetch } = window`,
      // `{ 'fetch': f }`, `{ [chave]: f }`.
      'ObjectPattern > Property'(node) {
        checkKey(node, node.key, node.computed, node.parent)
      },
    }
  },
}

const PROCESS_MODULES = new Set(['process', 'node:process'])
const HOLDERS = new Set(['Process', 'ImportMeta'])
const WRAPPERS = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'TSTypeAssertion',
  'TSInstantiationExpression',
  'ChainExpression',
])

/** Reconhece a leitura de `process.env` e `import.meta.env` pelo tipo do objeto, e não pelo nome escrito. */
export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: { env: 'Leia variáveis de ambiente só em config/.' },
  },
  create(context) {
    const services = context.sourceCode.parserServices
    const checker = services.program.getTypeChecker()
    const report = (node) => context.report({ node, messageId: 'env' })

    /** O nome da propriedade, também quando ela vem entre colchetes. */
    function keyName(key, computed) {
      if (!computed) return key.name ?? key.value
      if (key.type === 'Literal') return key.value
      const type = services.getTypeAtLocation(key)
      return type.isStringLiteral() ? type.value : undefined
    }

    function isHolderType(type) {
      const present = checker.getNonNullableType(type)
      if (present.isUnionOrIntersection()) return present.types.some(isHolderType)
      const symbol = present.getSymbol()
      // Exige declaração de biblioteca, para não confundir com um tipo do projeto de mesmo nome.
      return (
        HOLDERS.has(symbol?.name) &&
        symbol.declarations.some((declaration) => declaration.getSourceFile().fileName.includes('/node_modules/'))
      )
    }

    function isGlobalProcess(node) {
      if (node.type !== 'Identifier' || node.name !== 'process') return false
      for (let scope = context.sourceCode.getScope(node); scope; scope = scope.upper) {
        const variable = scope.set.get(node.name)
        if (variable) return variable.defs.length === 0
      }
      return true
    }

    /** O objeto é `process` ou `import.meta`, mesmo com apelido ou conversão de tipo. */
    function holdsEnv(node) {
      if (WRAPPERS.has(node.type)) return holdsEnv(node.expression)
      if (node.type === 'MetaProperty' || isGlobalProcess(node)) return true
      return isHolderType(services.getTypeAtLocation(node))
    }

    /** Numa desestruturação, o objeto é o que vem do outro lado do `=`, quando ele existe. */
    function sourceOfPattern(pattern) {
      const { parent } = pattern
      if (parent.type === 'VariableDeclarator') return parent.init ?? pattern
      if (parent.type === 'AssignmentExpression' || parent.type === 'AssignmentPattern') return parent.right
      return pattern
    }

    function reportImported(specifiers, name) {
      for (const specifier of specifiers) {
        const imported = specifier[name]
        if (imported && (imported.name ?? imported.value) === 'env') report(specifier)
      }
    }

    return {
      MemberExpression(node) {
        if (keyName(node.property, node.computed) === 'env' && holdsEnv(node.object)) report(node)
      },
      'ObjectPattern > Property'(node) {
        if (keyName(node.key, node.computed) === 'env' && holdsEnv(sourceOfPattern(node.parent))) report(node)
      },
      ImportDeclaration(node) {
        if (PROCESS_MODULES.has(node.source.value)) reportImported(node.specifiers, 'imported')
      },
      ExportNamedDeclaration(node) {
        if (PROCESS_MODULES.has(node.source?.value)) reportImported(node.specifiers, 'local')
      },
      ExportAllDeclaration(node) {
        if (PROCESS_MODULES.has(node.source.value)) report(node)
      },
    }
  },
}

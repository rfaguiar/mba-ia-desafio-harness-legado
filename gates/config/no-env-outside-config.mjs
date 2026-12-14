import { isImportMeta } from '../lib/literals.mjs'

const PROCESS_MODULES = new Set(['process', 'node:process'])
const HOLDERS = new Set(['Process', 'ImportMeta'])
const GLOBAL_OBJECTS = new Set(['globalThis', 'global'])
const WRAPPERS = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'TSTypeAssertion',
  'TSInstantiationExpression',
  'ChainExpression',
  'AwaitExpression',
])

/**
 * Reconhece a leitura de `process.env` e `import.meta.env` pelo tipo do objeto, e não pelo nome escrito. Como o
 * objeto entregue a outro código pode ser lido lá de qualquer jeito, `process` e `import.meta` só podem ser
 * usados por uma propriedade escrita no próprio lugar.
 */
export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      env: 'Leia variáveis de ambiente só em config/.',
      escape: 'Use só uma propriedade de process ou import.meta. O objeto inteiro dá acesso ao ambiente fora de config/.',
    },
  },
  create(context) {
    const { sourceCode } = context
    const services = sourceCode.parserServices
    const checker = services.program.getTypeChecker()
    const report = (node, messageId = 'env') => context.report({ node, messageId })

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

    /** Um nome que ninguém do projeto declarou. */
    function isGlobal(node, names) {
      if (node.type !== 'Identifier' || !names.has(node.name)) return false
      for (let scope = sourceCode.getScope(node); scope; scope = scope.upper) {
        const variable = scope.set.get(node.name)
        if (variable) return variable.defs.length === 0
      }
      return true
    }

    const isGlobalProcess = (node) => isGlobal(node, new Set(['process']))

    /** O objeto é `process` ou `import.meta`, mesmo com apelido ou conversão de tipo. */
    function holdsEnv(node) {
      if (WRAPPERS.has(node.type)) return holdsEnv(node.argument ?? node.expression)
      if (isImportMeta(node) || isGlobalProcess(node)) return true
      if ((node.type === 'CallExpression' || node.type === 'ImportExpression') && loadsProcess(node)) return true
      return isHolderType(services.getTypeAtLocation(node))
    }

    /** O módulo `process` carregado por `require`, `import()` ou um equivalente. */
    function loadsProcess(node) {
      const source = node.type === 'ImportExpression' ? node.source : node.arguments?.[0]
      if (source?.type !== 'Literal' || !PROCESS_MODULES.has(source.value)) return false
      if (node.type === 'ImportExpression') return true
      const { callee } = node
      const loader = callee.type === 'MemberExpression' ? keyName(callee.property, callee.computed) : callee.name
      return loader === 'require' || loader === 'getBuiltinModule'
    }

    /** `Reflect.get` é o acesso entre colchetes escrito como chamada. */
    function checkReflection({ callee, arguments: [target, key] }) {
      if (callee.type !== 'MemberExpression' || callee.object.name !== 'Reflect' || !key) return false
      const name = keyName(key, true)
      if (name === 'env' && holdsEnv(target)) report(callee.parent)
      return name === 'process' && isGlobal(target, GLOBAL_OBJECTS)
    }

    /** Desestruturar só propriedades escritas, sem o resto e sem o módulo padrão, não entrega o objeto. */
    function takesOnlyNamed(pattern) {
      return (
        pattern.type === 'ObjectPattern' &&
        pattern.properties.every(
          (property) =>
            property.type === 'Property' && ![undefined, 'default'].includes(keyName(property.key, property.computed)),
        )
      )
    }

    /** O que se faz com o objeto não o entrega a outro código. */
    function keepsInPlace(used) {
      const { parent } = used
      switch (parent.type) {
        case 'MemberExpression': {
          if (parent.object !== used) return false
          const name = keyName(parent.property, parent.computed)
          // `.default` é o próprio módulo, e é conferido como ele. `.then` entrega o módulo à função.
          return name !== undefined && !(used.type === 'ImportExpression' && name === 'then')
        }
        case 'VariableDeclarator':
          return takesOnlyNamed(parent.id)
        case 'AssignmentExpression':
          return takesOnlyNamed(parent.left)
        case 'LogicalExpression':
          return parent.operator === '&&' && parent.left === used
        case 'IfStatement':
        case 'ConditionalExpression':
          return parent.test === used
        case 'UnaryExpression':
        case 'BinaryExpression':
        case 'ExpressionStatement':
          return true
        default:
          return false
      }
    }

    function checkUse(node) {
      let used = node
      while (WRAPPERS.has(used.parent.type)) used = used.parent
      if (!keepsInPlace(used)) report(node, 'escape')
    }

    /** Os usos de um nome importado que vale pelo módulo inteiro. */
    function checkModuleBinding(specifier) {
      for (const variable of sourceCode.getDeclaredVariables(specifier)) {
        for (const reference of variable.references) {
          if (reference.isValueReference !== false) checkUse(reference.identifier)
        }
      }
    }

    function checkImported(specifiers, name) {
      for (const specifier of specifiers) {
        const imported = specifier[name]?.name ?? specifier[name]?.value
        if (imported === 'env') report(specifier)
        else if (imported === 'default' && name === 'local') report(specifier, 'escape')
        else if (imported === 'default' || !specifier[name]) checkModuleBinding(specifier)
      }
    }

    return {
      MemberExpression(node) {
        const name = keyName(node.property, node.computed)
        if (name === 'env' && holdsEnv(node.object)) report(node)
        if (name === 'process' && isGlobal(node.object, GLOBAL_OBJECTS)) checkUse(node)
        if (name === 'default' && holdsEnv(node.object)) checkUse(node)
      },
      'ObjectPattern > Property'(node) {
        if (keyName(node.key, node.computed) !== 'env') return
        const { parent } = node.parent
        // Numa desestruturação, o objeto é o que vem do outro lado do `=`, quando ele existe.
        const source = parent.init ?? parent.right ?? node.parent
        if (holdsEnv(source)) report(node)
      },
      MetaProperty(node) {
        if (isImportMeta(node)) checkUse(node)
      },
      ImportExpression(node) {
        if (loadsProcess(node)) checkUse(node)
      },
      CallExpression(node) {
        if (loadsProcess(node) || checkReflection(node)) checkUse(node)
      },
      ImportDeclaration(node) {
        if (PROCESS_MODULES.has(node.source.value)) checkImported(node.specifiers, 'imported')
      },
      TSImportEqualsDeclaration(node) {
        if (PROCESS_MODULES.has(node.moduleReference.expression?.value)) checkModuleBinding(node)
      },
      ExportNamedDeclaration(node) {
        if (PROCESS_MODULES.has(node.source?.value)) checkImported(node.specifiers, 'local')
      },
      ExportAllDeclaration(node) {
        if (PROCESS_MODULES.has(node.source.value)) report(node)
      },
      'Program:exit'() {
        const { globalScope } = sourceCode.scopeManager
        const declared = globalScope.set.get('process')
        const references = [
          ...(declared?.defs.length ? [] : (declared?.references ?? [])),
          ...globalScope.through.filter(({ identifier }) => identifier.name === 'process'),
        ]
        for (const reference of new Set(references)) {
          if (reference.isValueReference !== false) checkUse(reference.identifier)
        }
      },
    }
  },
}

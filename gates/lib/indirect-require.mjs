// Objetos em que `.require` é o mesmo carregador de módulos.
const LOADER_HOLDERS = new Set(['module', 'globalThis', 'global', 'main', 'mainModule'])
// Propriedades de `require` que não carregam nada sem passar por uma chamada direta.
const HARMLESS = new Set(['main', 'resolve', 'cache', 'extensions'])

function propertyName({ property, computed }) {
  return computed ? property.value : property.name
}

/** Todo uso do `require` global como valor, em qualquer escopo. */
export function requireReferences(scope) {
  const own = scope.references.filter(
    ({ identifier, resolved, isValueReference }) =>
      identifier.name === 'require' && !resolved?.defs.length && isValueReference !== false,
  )
  return [...own.map(({ identifier }) => identifier), ...scope.childScopes.flatMap(requireReferences)]
}

/** O `require` usado fora de uma chamada direta, por onde as regras de import não enxergam o módulo. */
export function isIndirectReference(identifier, parent) {
  if (parent.type === 'CallExpression' && parent.callee === identifier) return false
  if (parent.type === 'MemberExpression' && parent.object === identifier) return !HARMLESS.has(propertyName(parent))
  return parent.type !== 'UnaryExpression'
}

/** `module.require` e os equivalentes. */
export function isLoaderMember(node) {
  if (node.type !== 'MemberExpression' || propertyName(node) !== 'require') return false
  const { object } = node
  return LOADER_HOLDERS.has(object.type === 'MemberExpression' ? propertyName(object) : object.name)
}

// O que um destino pede de um módulo que chega inteiro a ele, pelos tipos dos dois lados.
import ts from 'typescript'

const MAX_DEPTH = 6
const PROMISES = ['Promise', 'PromiseLike']

const isUnion = (type) => type.isUnionOrIntersection()
const isPromise = (type) => PROMISES.includes(type.symbol?.name)
const isOpen = (type) => Boolean(type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.NonPrimitive))
const isGeneric = (type) => Boolean(type.flags & ts.TypeFlags.Instantiable)

/** O arquivo do módulo, quando o tipo é o do módulo inteiro (`typeof import('./x')`). */
function moduleFile({ symbol }) {
  const declaration = symbol?.flags & ts.SymbolFlags.ValueModule ? symbol.valueDeclaration : undefined
  return declaration && ts.isSourceFile(declaration) ? declaration.fileName : undefined
}

/**
 * `isOpaque` diz se um arquivo é de pacote. O tipo genérico de um pacote que recebeu o módulo não mostra o que ele leu por
 * dentro, ao contrário dos tipos do projeto e dos da própria linguagem, como `Promise` e `Map`.
 */
export function moduleDemand(checker, isOpaque) {
  function typeArguments(type) {
    const declared = type.symbol?.declarations?.[0]?.getSourceFile()
    const known = type.objectFlags & ts.ObjectFlags.Reference && !(declared && isOpaque(declared))
    return known ? checker.getTypeArguments(type) : []
  }
  const isList = (type) => checker.isArrayType(type) || checker.isTupleType(type)
  const isLiteral = ({ symbol }) => Boolean(symbol?.flags & (ts.SymbolFlags.ObjectLiteral | ts.SymbolFlags.TypeLiteral))
  const properties = (type, at) =>
    checker.getPropertiesOfType(type).map((property) => [property.name, checker.getTypeOfSymbolAtLocation(property, at)])
  const returned = (type) => type.getCallSignatures().map((signature) => checker.getReturnTypeOfSignature(signature))

  /** Os módulos que o próprio tipo é, sem entrar em promessa, lista ou objeto. */
  function modulesOf(type) {
    const known = (type.flags & ts.TypeFlags.TypeParameter && checker.getBaseConstraintOfType(type)) || type
    if (isUnion(known)) return known.types.flatMap(modulesOf)
    return moduleFile(known) ? [known] : []
  }

  /** Os módulos que o tipo carrega em qualquer lugar: dentro de promessa, lista, retorno de função ou objeto. */
  function carried(type, at, depth = 0) {
    if (depth > MAX_DEPTH) return []
    if (moduleFile(type)) return [type]
    const inside = isUnion(type) ? type.types : [...typeArguments(type), ...returned(type)]
    if (isLiteral(type)) inside.push(...properties(type, at).map(([, value]) => value))
    return inside.flatMap((inner) => carried(inner, at, depth + 1))
  }

  /** Os nomes de valor do módulo. Os de tipo não existem nele em execução. */
  function valueNames(module) {
    const isValue = (symbol) => {
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
      return Boolean(target.flags & ts.SymbolFlags.Value)
    }
    return checker.getPropertiesOfType(module).filter(isValue).map(({ name }) => name)
  }

  const everything = (type, at) => carried(type, at).flatMap((module) => valueNames(module).map((name) => [module, name]))

  /** O que o destino pede do módulo, pelos nomes do tipo dele. Sem nome nenhum no tipo, pode pedir qualquer um. */
  function demandOfModule(module, target, at) {
    if (moduleFile(target) === moduleFile(module)) return []
    const names = checker.getPropertiesOfType(target).map(({ name }) => name)
    const unnamed = names.length === 0 && target.getCallSignatures().length === 0
    if (unnamed || checker.getIndexInfosOfType(target).length > 0) return everything(module, at)
    return valueNames(module).filter((name) => names.includes(name)).map((name) => [module, name])
  }

  /**
   * Os pares de módulo e nome que `target` pede de `source`. `onGeneric` responde pelo trecho de `source` que cai num
   * parâmetro de tipo sem limite, que aceita qualquer coisa e não diz os nomes.
   */
  function demand(source, target, at, onGeneric, depth = 0) {
    if (depth > MAX_DEPTH || carried(source, at).length === 0) return []
    const next = (from, to) => demand(from, to, at, onGeneric, depth + 1)
    if (isOpen(target)) return everything(source, at)
    if (isUnion(source)) return source.types.flatMap((type) => next(type, target))
    // `Mocked<typeof m>` é o próprio módulo com algo a mais.
    const same = target.isIntersection() && modulesOf(target).some((type) => moduleFile(type) === moduleFile(source))
    if (same) return []
    if (isUnion(target)) return target.types.flatMap((type) => next(source, type))
    if (isGeneric(target)) {
      const limit = moduleFile(source) && checker.getBaseConstraintOfType(target)
      const named = limit && !isOpen(limit) && !isGeneric(limit) && checker.getPropertiesOfType(limit).length > 0
      return named ? next(source, limit) : onGeneric(source)
    }
    if (!(target.flags & ts.TypeFlags.Object)) return []
    if (moduleFile(source)) return demandOfModule(source, target, at)

    if (isPromise(source) && isPromise(target)) return next(typeArguments(source)[0], typeArguments(target)[0])
    if (isList(source)) {
      const item = checker.getIndexTypeOfType(target, ts.IndexKind.Number) ?? typeArguments(target)[0]
      return item ? typeArguments(source).flatMap((type) => next(type, item)) : everything(source, at)
    }
    if (returned(source).length > 0 && returned(target).length > 0) {
      return returned(source).flatMap((from) => returned(target).flatMap((to) => next(from, to)))
    }
    const accepted = new Map(properties(target, at))
    const index = checker.getIndexTypeOfType(target, ts.IndexKind.String)
    if (!isLiteral(source) || (accepted.size === 0 && !index)) return everything(source, at)
    return properties(source, at).flatMap(([name, value]) => {
      const to = accepted.get(name) ?? index
      return to ? next(value, to) : []
    })
  }

  return { modulesOf, carried, everything, demand, fileOf: moduleFile }
}

// Quais exports cada arquivo lê de um módulo que tem inteiro na mão: `import * as`, `import()`, `typeof import()` ou
// `import x = require()`. O compilador segue o módulo por função, variável, promessa e lista até a leitura de cada nome.
import ts from 'typescript'
import { moduleDemand } from './module-demand.mjs'
import { compilerOptions } from './tsconfig.mjs'

// Sem nenhuma destas formas, nenhum arquivo tem um módulo inteiro.
const WHOLE_MODULE = /\bimport\s*\(|\*\s*as\b|\brequire\s*\(/
const DEFAULTS = { module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler }
const READING = {
  ...{ noEmit: true, composite: false, incremental: false, allowJs: true, allowImportingTsExtensions: true },
  // Um teste que só tem `import()` seria um script, e os nomes dele se misturariam com os dos outros.
  moduleDetection: ts.ModuleDetectionKind.Force,
}

const { EqualsToken, BarBarEqualsToken, AmpersandAmpersandEqualsToken, QuestionQuestionEqualsToken } = ts.SyntaxKind
const ASSIGNMENTS = new Set([EqualsToken, BarBarEqualsToken, AmpersandAmpersandEqualsToken, QuestionQuestionEqualsToken])
const MOCK = /^(vi|vitest|jest)\.(mock|doMock|unmock|doUnmock)$/
// Conferem o módulo, ou a falha ao carregar, sem ler nenhum nome dele.
const NAMELESS_MATCHER = /^to(Be(Defined|Undefined|Truthy|Falsy|Null|Nullable)?|Throw(Error)?)$/

/** O nome que a ferramenta entende: ela não lê o que é escrito entre aspas, como em `export { a as 'outro nome' }`. */
export const exportName = (written) => written.replace(/[^\w$\u0080-\uffff]/g, 'ꞏ')

/** O programa com todos os arquivos, no texto que a ferramenta lê, e não no do disco. */
function createProgram(directory, sources) {
  const options = { ...DEFAULTS, ...compilerOptions(directory), ...READING }
  const host = ts.createCompilerHost(options)
  const { getSourceFile } = host
  host.getSourceFile = (file, target, ...rest) =>
    sources.has(file) ? ts.createSourceFile(file, sources.get(file), target, true) : getSourceFile(file, target, ...rest)
  return ts.createProgram([...sources.keys()], options, host)
}

function isInMock(node) {
  for (let up = node.parent; up; up = up.parent) {
    if (ts.isCallExpression(up) && MOCK.test(up.expression.getText())) return true
  }
  return false
}

const withoutParentheses = (node) => (ts.isParenthesizedExpression(node) ? withoutParentheses(node.expression) : node)

/** O nome escrito na conferência de um `expect()`, e o método dela. */
function expectation(call) {
  const written = []
  const collect = (node) => {
    if (ts.isStringLiteralLike(node)) written.push(node.text.split('.')[0])
    if (ts.isObjectLiteralElement(node) && node.name) written.push(node.name.text)
    ts.forEachChild(node, collect)
  }
  let top = call
  let matcher
  while (ts.isPropertyAccessExpression(top.parent) || (ts.isCallExpression(top.parent) && top.parent.expression === top)) {
    top = top.parent
    if (ts.isPropertyAccessExpression(top)) matcher = top.name.text
    else top.arguments.forEach(collect)
  }
  return { written, matcher }
}

const isExpect = (call) => /^expect(\.\w+)?$/.test(call.expression.getText())

/** O `import x from` e o `import { default as x } from`. */
function importsDefault(statement) {
  if (!ts.isImportDeclaration(statement) || !statement.importClause) return false
  const { name, namedBindings } = statement.importClause
  const listed = namedBindings && ts.isNamedImports(namedBindings) ? namedBindings.elements : []
  return Boolean(name) || listed.some(({ propertyName }) => propertyName?.text === 'default')
}

/**
 * Para cada arquivo, os nomes que ele lê de cada módulo (`names`), os módulos que ele carrega e o compilador entende
 * (`understood`) e aqueles de que ele importa o `default` por escrito (`withDefault`). `sources` tem o texto de cada um.
 */
export function moduleReads(directory, sources) {
  const reads = new Map([...sources.keys()].map((file) => [file, { names: new Map(), understood: new Set(), withDefault: new Set() }]))
  if (![...sources.values()].some((source) => WHOLE_MODULE.test(source))) return reads

  const program = createProgram(directory, sources)
  const checker = program.getTypeChecker()
  const { modulesOf, carried, everything, demand, fileOf } = moduleDemand(
    checker,
    (file) => !sources.has(file.fileName) && !program.isSourceFileDefaultLibrary(file),
  )
  const typeOf = (node) => checker.getTypeAtLocation(node)

  function mark(from, pairs) {
    const { names } = reads.get(from.fileName)
    for (const [module, name] of pairs) {
      const file = fileOf(module)
      if (file === from.fileName || !checker.getPropertyOfType(module, name)) continue
      if (!names.has(file)) names.set(file, new Set())
      names.get(file).add(name)
    }
  }

  const named = (type, names) => modulesOf(type).flatMap((module) => names.map((name) => [module, exportName(name)]))

  const whole = (type, at) => modulesOf(type).flatMap((module) => everything(module, at))

  /** Os nomes que uma chave pode ter, ou todos quando só se conhece em execução. */
  function keyed(type, key, at) {
    const keys = key.isUnion() ? key.types : [key]
    if (keys.every((item) => item.isStringLiteral())) return named(type, keys.map(({ value }) => value))
    return whole(type, at)
  }

  /** O que um `{ a, b: c, ...resto }` lê. */
  function pattern(type, elements, at) {
    return elements.flatMap((element) => {
      if (element.dotDotDotToken || ts.isSpreadAssignment(element)) return whole(type, at)
      const key = element.propertyName ?? element.name
      if (ts.isComputedPropertyName(key)) return keyed(type, typeOf(key.expression), at)
      return named(type, [key.text])
    })
  }

  /** Só os nomes que estão escritos ali, quando há algum. */
  function writtenOr(names, written) {
    const found = names.filter(([, name]) => written.includes(name))
    return found.length > 0 ? found : names
  }

  /** O que quem recebe um módulo por um parâmetro de tipo lê dele: nada, se ele segue no resultado da chamada. */
  function generic(call) {
    return (source) => {
      const signature = checker.getResolvedSignature(call)
      if (carried(checker.getReturnTypeOfSignature(signature), call).length > 0) return []
      // `vi.spyOn(m, 'a')` diz o nome ao lado do módulo.
      return writtenOr(everything(source, call), call.arguments.filter(ts.isStringLiteralLike).map(({ text }) => text))
    }
  }

  function expected(source, call) {
    const { written, matcher } = expectation(call)
    if (NAMELESS_MATCHER.test(matcher)) return []
    return writtenOr(everything(source, call), written)
  }

  function argument(call, index) {
    const source = typeOf(call.arguments[index])
    if (carried(source, call).length === 0) return []
    if (isExpect(call)) return expected(source, call)
    const parameters = checker.getResolvedSignature(call)?.declaration?.parameters ?? []
    const parameter = parameters[index] ?? parameters.at(-1)
    if (!parameter || (index >= parameters.length && !parameter.dotDotDotToken)) return everything(source, call)
    const declared = typeOf(parameter)
    const item = parameter.dotDotDotToken && checker.getIndexTypeOfType(declared, ts.IndexKind.Number)
    return demand(source, item || declared, call, generic(call))
  }

  /** `promessa.then(criar)` e `lista.map(criar)`: a função recebe o módulo sem que ele apareça na chamada. */
  function callback(call) {
    if (!ts.isPropertyAccessExpression(call.expression)) return []
    const receiver = typeOf(call.expression.expression)
    const inside = modulesOf(receiver).length > 0 ? [] : carried(receiver, call)
    if (inside.length === 0) return []
    const received = call.arguments.flatMap((item) => typeOf(item).getCallSignatures().slice(0, 1))
    return received.flatMap(({ parameters: [first] }) => {
      if (!first) return []
      const target = checker.getTypeOfSymbolAtLocation(first, call)
      return inside.flatMap((module) => demand(module, target, call, generic(call)))
    })
  }

  /** A variável sem tipo escrito, que toma o tipo do que recebe. */
  function isInferred(node) {
    const declaration = ts.isIdentifier(node) ? checker.getSymbolAtLocation(node)?.valueDeclaration : undefined
    const open = declaration && ts.isVariableDeclaration(declaration) && !declaration.type && !declaration.initializer
    const { strict, noImplicitAny = strict } = program.getCompilerOptions()
    return Boolean(open && noImplicitAny)
  }

  function assignment({ left, right }) {
    const target = withoutParentheses(left)
    if (ts.isObjectLiteralExpression(target)) return pattern(typeOf(right), target.properties, right)
    return isInferred(target) ? [] : demandAs(right, typeOf(target))
  }

  const demandAs = (expression, target) =>
    demand(typeOf(expression), target, expression, (source) => everything(source, expression))

  function returnedAs(expression, owner) {
    if (!owner?.type || owner.asteriskToken) return []
    const target = checker.getTypeFromTypeNode(owner.type)
    const isAsync = ts.getCombinedModifierFlags(owner) & ts.ModifierFlags.Async
    if (!isAsync) return demandAs(expression, target)
    const source = checker.getAwaitedType(typeOf(expression))
    return demand(source, checker.getAwaitedType(target), expression, (type) => everything(type, expression))
  }

  function spread(expression, literal) {
    if (isInMock(literal)) return []
    const target = checker.getContextualType(literal)
    return target ? demandAs(expression, target) : everything(typeOf(expression), expression)
  }

  /** Um tipo que recebe o do módulo, como `Pick<typeof m, 'a'>`, pede os nomes que ele mesmo tem. */
  function typeReference(node) {
    const modules = node.typeArguments.flatMap((item) => modulesOf(typeOf(item)))
    if (modules.length === 0 || carried(typeOf(node), node).length > 0) return []
    const names = checker.getPropertiesOfType(typeOf(node)).map(({ name }) => name)
    return modules.flatMap((module) => names.map((name) => [module, name]))
  }

  function inCall(call) {
    if (MOCK.test(call.expression.getText())) return []
    return [...call.arguments.flatMap((_, index) => argument(call, index)), ...callback(call)]
  }

  function inExpression(node) {
    if (ts.isPropertyAccessExpression(node)) return named(typeOf(node.expression), [node.name.text])
    if (ts.isElementAccessExpression(node)) return keyed(typeOf(node.expression), typeOf(node.argumentExpression), node)
    if ((ts.isCallExpression(node) || ts.isNewExpression(node)) && node.arguments) return inCall(node)
    if (ts.isSpreadAssignment(node)) return spread(node.expression, node.parent)
    if (ts.isJsxSpreadAttribute(node)) return everything(typeOf(node.expression), node)
    if (ts.isJsxExpression(node) && node.expression) {
      const target = checker.getContextualType(node.expression)
      return target ? demandAs(node.expression, target) : everything(typeOf(node.expression), node)
    }
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isTypeAssertionExpression(node)) {
      return ts.isAsExpression(node.parent) || ts.isConstTypeReference(node.type) ? [] : demandAs(innermost(node), typeOf(node.type))
    }
    if (!ts.isBinaryExpression(node)) return []
    if (node.operatorToken.kind === ts.SyntaxKind.InKeyword) return keyed(typeOf(node.right), typeOf(node.left), node)
    return ASSIGNMENTS.has(node.operatorToken.kind) ? assignment(node) : []
  }

  /** O valor de `m as unknown as Tipo`, sem as conversões do meio. */
  function innermost(node) {
    const inside = withoutParentheses(node.expression)
    return ts.isAsExpression(inside) ? innermost(inside) : inside
  }

  function inDeclaration(node) {
    if (ts.isObjectBindingPattern(node)) return pattern(typeOf(node), node.elements, node)
    if (ts.isForInStatement(node)) return everything(typeOf(node.expression), node)
    if (ts.isReturnStatement(node) && node.expression) {
      return returnedAs(node.expression, ts.findAncestor(node, ts.isFunctionLike))
    }
    if (ts.isArrowFunction(node) && !ts.isBlock(node.body)) return returnedAs(node.body, node)
    const typed = ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isPropertyDeclaration(node)
    return typed && node.type && node.initializer ? demandAs(node.initializer, typeOf(node.type)) : []
  }

  function inType(node) {
    if (ts.isQualifiedName(node)) return named(typeOf(node.left), [node.right.text])
    if (ts.isIndexedAccessTypeNode(node)) return keyed(typeOf(node.objectType), typeOf(node.indexType), node)
    if (ts.isTypeOperatorNode(node) && node.operator === ts.SyntaxKind.KeyOfKeyword) {
      return whole(typeOf(node.type), node)
    }
    return ts.isTypeReferenceNode(node) && node.typeArguments ? typeReference(node) : []
  }

  for (const file of sources.keys()) {
    const source = program.getSourceFile(file)
    const { understood, withDefault } = reads.get(file)
    const visit = (node) => {
      if (ts.isStringLiteralLike(node)) {
        const symbol = checker.getSymbolAtLocation(node)
        const loaded = symbol?.valueDeclaration
        // Com `export =`, o tipo é o do valor exportado, e não o do módulo.
        if (loaded && ts.isSourceFile(loaded) && !symbol.exports.has('export=')) {
          understood.add(loaded.fileName)
          if (importsDefault(node.parent)) withDefault.add(loaded.fileName)
        }
      }
      mark(source, [...inExpression(node), ...inDeclaration(node), ...inType(node)])
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return reads
}

import tseslint from 'typescript-eslint'

/** AST, comentários e escopos de um código, ou null quando ele não tem sintaxe válida (o que a G1 e a G2 acusam). */
export function parseSource(code, file) {
  try {
    const options = { filePath: file, comment: true, loc: true, range: true, jsx: /x$/.test(file) }
    return tseslint.parser.parseForESLint(code, options)
  } catch {
    return null
  }
}

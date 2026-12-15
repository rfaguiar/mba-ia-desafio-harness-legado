import fs from 'node:fs'
import path from 'node:path'
import { readLiterals } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { listFiles, SOURCE } from './sources.mjs'

// As pastas que definem a regra: só nelas o endereço pode ser escrito à mão.
const FOLDERS = ['api/src', 'web/src']
const ALLOWED = /^(api|web)\/src\/config\//
// `localhost` sem diferença de maiúsculas, também dentro de outra palavra; `127.0.0.1` em qualquer posição; `/tmp` no
// início de um caminho absoluto, também o de `file://`, seguido de `/` ou do fim do texto.
const ADDRESS = /localhost|127\.0\.0\.1|(?:(?<![\w.\/-])|(?<=file:\/\/))\/tmp(?![\w.-])/gi
// A mesma expressão sem `g`, que guardaria a posição entre um `test` e outro.
const HAS_ADDRESS = new RegExp(ADDRESS.source, 'i')

/** Um arquivo com byte nulo não é texto. */
const isBinary = (content) => content.includes(0)

/** Cada ocorrência no texto inteiro do arquivo, com a linha dela. */
function occurrences(text) {
  return text.split('\n').flatMap((line, index) => [...line.matchAll(ADDRESS)].map(([found]) => `${index + 1}: ${found}`))
}

/** O que um arquivo tem de endereço ou pasta escrita à mão: no texto e, em código, no texto montado com as constantes. */
function findings(root, file) {
  const content = fs.readFileSync(path.join(root, file))
  if (isBinary(content)) return []
  const text = content.toString('utf8')
  const found = occurrences(text)
  if (!SOURCE.test(file)) return found
  if (!parseSource(text, file)) return [...found, 'erro de sintaxe impede conferir o texto montado']
  const assembled = readLiterals(root, file).filter((literal) => HAS_ADDRESS.test(literal))
  return [...found, ...assembled.map((literal) => `texto montado: ${literal}`)]
}

/** G11: uma linha por arquivo de `api/src/` e `web/src/`, fora de `config/`, com o detalhe de cada ocorrência. */
export function check({ root }) {
  const files = FOLDERS.filter((folder) => fs.existsSync(path.join(root, folder)))
    .flatMap((folder) => listFiles(root, folder))
    .filter((file) => !ALLOWED.test(file))
  const found = files.map((file) => ({ file, details: findings(root, file) })).filter(({ details }) => details.length > 0)
  return {
    violations: found.map(({ file }) => ({ rule: 'G11', file })),
    details: found.flatMap(({ file, details }) => details.map((detail) => `G11 ${file}:${detail}`)).join('\n'),
  }
}

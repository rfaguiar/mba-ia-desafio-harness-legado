// A leitura de uma folha de estilo, sem o que está em comentário: os textos dela e as folhas que ela carrega.
import fs from 'node:fs'
import path from 'node:path'

const STRING = /"(?:\\[^]|[^"\\\n])*"|'(?:\\[^]|[^'\\\n])*'/.source
const URL = `\\burl\\((?:${STRING}|[^)"'])*\\)`

// O texto e o `url()` vêm antes, porque podem ter dentro deles o que seria um comentário.
const BLOCK = new RegExp(`(${STRING}|${URL})|/\\*[^]*?(?:\\*/|$)`, 'g')
const BLOCK_OR_LINE = new RegExp(`${BLOCK.source}|//[^\\n]*`, 'g')

/** A folha sem os comentários. O de linha (`//`) só existe nos pré-processadores. */
export function withoutComments(source, file) {
  return source.replace(file.endsWith('.css') ? BLOCK : BLOCK_OR_LINE, (_, kept) => kept ?? ' ')
}

const VALUE = `(?:${STRING}|${URL}|[^;{}"'])*`
// Na sintaxe por recuo do Sass, quem termina a instrução é a linha.
const VALUE_IN_LINE = VALUE.replace('[^;{}', '[^;{}\\n')
// O texto vem antes, para que um `@import` escrito dentro dele não conte.
const loading = (value) =>
  new RegExp(
    [
      STRING,
      `@import\\b(?<list>${value})`,
      `(?:@(?:use|forward)\\s+|\\bload-css\\(\\s*(?:\\$url:\\s*)?|(?:\\bcomposes|@value)\\b[^;{}"']*?\\bfrom\\s+)(?<one>${STRING})`,
    ].join('|'),
    'g',
  )
const LOADING = loading(VALUE)
const LOADING_IN_LINE = loading(VALUE_IN_LINE)
const PART = new RegExp(`${URL}|${STRING}|\\((?:${STRING}|[^()"'])*\\)|,|[^\\s,("']+`, 'g')

const unquoted = (text) => text.replace(/^url\(\s*|\s*\)$/g, '').replace(/^["']|["']$/g, '')

/** Os caminhos de um `@import`: o começo de cada item da lista. O resto é condição, como `screen` e `layer(base)`. */
function importedPaths(list, bareNames) {
  const parts = (list.match(PART) ?? []).filter((part) => !part.startsWith('('))
  const starts = parts.filter((part, index) => part !== ',' && (index === 0 || parts[index - 1] === ','))
  return starts.filter((part) => bareNames || /^(["']|url\()/.test(part)).map(unquoted)
}

/** O caminho, como está escrito, de cada folha que a folha carrega, menos os módulos do Sass e os endereços da rede. */
export function styleLoads(source, file) {
  const inLine = file.endsWith('.sass')
  return [...withoutComments(source, file).matchAll(inLine ? LOADING_IN_LINE : LOADING)]
    .flatMap(({ groups: { list, one } }) => {
      if (list) return importedPaths(list, inLine)
      return one ? [unquoted(one)] : []
    })
    .map((written) => written.replace(/^pkg:/, ''))
    .filter((written) => written !== '' && !/^([\w-]+:|\/\/)/.test(written))
}

const STYLE_EXTENSIONS = ['', '.scss', '.sass', '.css', '.less']

/** O arquivo que uma folha carrega por um caminho: com a extensão omitida, com o `_` de parcial e pelo índice da pasta. */
export function findStyle(root, stem) {
  const partial = (base) => path.posix.join(path.posix.dirname(base), `_${path.posix.basename(base)}`)
  const stems = [stem, partial(stem), `${stem}/_index`, `${stem}/index`]
  return stems
    .flatMap((base) => STYLE_EXTENSIONS.map((extension) => base + extension))
    .find((file) => fs.statSync(path.join(root, file), { throwIfNoEntry: false })?.isFile())
}

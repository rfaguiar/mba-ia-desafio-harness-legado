// A leitura de uma folha de estilo: os textos dela, sem o que está em comentário.

export const STRING = /"(?:\\[^]|[^"\\\n])*"|'(?:\\[^]|[^'\\\n])*'/.source
const URL = `\\burl\\((?:${STRING}|[^)"'])*\\)`

// O texto e o `url()` vêm antes, porque podem ter dentro deles o que seria um comentário.
const BLOCK = new RegExp(`(${STRING}|${URL})|/\\*[^]*?(?:\\*/|$)`, 'g')
const BLOCK_OR_LINE = new RegExp(`${BLOCK.source}|//[^\\n]*`, 'g')

/** A folha sem os comentários. O de linha (`//`) só existe nos pré-processadores. */
export function withoutComments(source, file) {
  return source.replace(file.endsWith('.css') ? BLOCK : BLOCK_OR_LINE, (_, kept) => kept ?? ' ')
}

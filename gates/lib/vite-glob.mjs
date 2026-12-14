// O padrão de um `import.meta.glob` como expressão regular, com a gramática do build do Vite. Ele não lê extglob: os
// parênteses de `@(a|b)` são só texto. O servidor lê um pouco mais, como `[[:alpha:]]` e `{1..3}`, que não vai ao ar.
import { escapeRegExp } from './literals.mjs'

const ESCAPED = /^\\(.)/s
const GLOBSTAR = /^\*\*(\/|(?=[,}]|$))/
const STARS = /^\*+/
const CLASS = /^\[([!^]?)(\]?(?:\\.|[^\]\\])*)\]/s
// Um curinga não casa com o ponto do começo de um nome.
const NOT_HIDDEN = '(?!(?<![^/])\\.)'

/** O nome como padrão que só casa com ele mesmo. */
export const escapeGlob = (name) => name.replace(/[\\*?[\]{}()!]/g, '\\$&')

/** Os caracteres e os intervalos de uma classe. O intervalo invertido não casa com nada. */
function classItems(body) {
  const chars = [...body.matchAll(/\\(.)|(.)/gsu)].map(([, escaped, plain]) => escaped ?? plain)
  const escaped = (char) => char.replace(/[\]\\^-]/, '\\$&')
  let items = ''
  for (let index = 0; index < chars.length; index++) {
    const [first, dash, last] = chars.slice(index, index + 3)
    const isRange = dash === '-' && last !== undefined
    if (!isRange) items += escaped(first)
    else if (first <= last) items += `${escaped(first)}-${escaped(last)}`
    if (isRange) index += 2
  }
  return items
}

/** `dot` e `ignoreCase` são as opções `exhaustive` e `caseSensitive` da chamada. */
export function globToRegExp(glob, { dot = false, ignoreCase = false } = {}) {
  const visible = dot ? '' : NOT_HIDDEN
  let at = 0

  function take(pattern) {
    const match = glob.slice(at).match(pattern)
    if (match) at += match[0].length
    return match
  }

  /** As opções de um `{a,b}`. A chave que não fecha é só texto. */
  function braces(startsSegment) {
    const opened = at++
    const options = []
    do options.push(sequence(startsSegment, true))
    while (glob[at++] === ',')
    if (glob[at - 1] !== '}') {
      at = opened + 1
      return '\\{'
    }
    return `(?:${options.join('|')})`
  }

  function token(startsSegment) {
    const escaped = take(ESCAPED)
    if (escaped) return escapeRegExp(escaped[1])
    const globstar = startsSegment && take(GLOBSTAR)
    if (globstar) return globstar[1] ? `(?:${visible}[^/]+/)*` : `(?:${visible}[^/]+(?:/${visible}[^/]+)*)?`
    if (take(STARS)) return `${visible}[^/]*`
    const set = take(CLASS)
    if (set) return set[1] ? `[^/${classItems(set[2])}]` : `(?!/)[${classItems(set[2])}]`
    if (glob[at] === '{') return braces(startsSegment)
    const [char] = take(/^./su)
    return char === '?' ? `${visible}[^/]` : escapeRegExp(char)
  }

  function sequence(startsSegment, inBraces) {
    const start = at
    let source = ''
    while (at < glob.length && !(inBraces && /[,}]/.test(glob[at]))) {
      source += token(at === start ? startsSegment : glob[at - 1] === '/')
    }
    return source
  }

  // Só entra numa pasta de dependências quem a cita, ou com `exhaustive`.
  const installed = dot || glob.includes('node_modules') ? '' : '(?!(?:.*/)?node_modules/)'
  return new RegExp(`^${installed}${sequence(true, false)}$`, ignoreCase ? 'iu' : 'u')
}

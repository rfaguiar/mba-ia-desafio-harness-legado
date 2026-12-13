import path from 'node:path'
import { globToRegExp, readLiterals } from './literals.mjs'
import { listFiles, SOURCE, STYLE } from './sources.mjs'
import { guard } from './tool.mjs'

// A ferramenta só confere código e folha de estilo. O resto é usado quando alguém escreve o caminho dele.
const CHECKED_BY_TOOL = (file) => SOURCE.test(file) || STYLE.test(file) || file.endsWith('/.DS_Store')
const REFERRER = (file) => SOURCE.test(file) || STYLE.test(file) || file.endsWith('.html')

/** O texto, escrito no arquivo `from` da parte, aponta para o arquivo. */
function references(part, from, literal, file) {
  const target = literal.replace(/[?#].*$/, '')
  if (target === '') return false
  const bases = []
  if (target.startsWith('/')) bases.push(part, `${part}/public`)
  else if (target.startsWith('.') || !SOURCE.test(from)) bases.push(path.posix.dirname(from))
  // Nome solto, como em `path.join(__dirname, 'tabela.json')`.
  if (!/^[./]/.test(target) && !target.includes('*') && file.endsWith(`/${target}`)) return true
  return bases.some((base) => {
    const resolved = path.posix.join(base, target)
    return resolved.includes('*') ? globToRegExp(resolved).test(file) : resolved === file
  })
}

/** Arquivo de src/ que não é código nem folha de estilo, e que nenhum arquivo da parte cita. */
export function checkAssets(root, part) {
  return guard(['G10'], `${part}/src`, async () => {
    const assets = listFiles(root, `${part}/src`).filter((file) => !CHECKED_BY_TOOL(file))
    if (assets.length === 0) return { violations: [], details: '' }
    const referrers = listFiles(root, part)
      .filter((file) => REFERRER(file) && !file.startsWith(`${part}/dist/`))
      .map((from) => ({ from, literals: readLiterals(root, from) }))
    const unused = assets.filter(
      (file) => !referrers.some(({ from, literals }) => literals.some((literal) => references(part, from, literal, file))),
    )
    return {
      violations: unused.map((file) => ({ rule: 'G10', file })),
      details: unused.map((file) => `${file} sem uso: nenhum código, folha de estilo ou HTML cita o caminho`).join('\n'),
    }
  })
}

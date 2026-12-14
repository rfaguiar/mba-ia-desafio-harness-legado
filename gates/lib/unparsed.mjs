import fs from 'node:fs'
import path from 'node:path'
import { parseSource } from './parse.mjs'
import { listSources } from './sources.mjs'

/**
 * Uma violação para cada regra que deixa de conferir um arquivo da parte porque ele tem erro de sintaxe. Sem isso, o
 * comando aprovaria, com a regra pedida sozinha, um arquivo que ela não leu. `rulesOf` diz as regras de um arquivo.
 */
export function checkUnparsed(root, part, rulesOf) {
  const violations = listSources(root, part)
    .filter((file) => !file.startsWith(`${part}/dist/`))
    .flatMap((file) => {
      const rules = rulesOf(file)
      const unread = rules.length > 0 && !parseSource(fs.readFileSync(path.join(root, file), 'utf8'), file)
      return unread ? rules.map((rule) => ({ rule, file })) : []
    })
  return {
    violations,
    details: violations.map(({ rule, file }) => `${rule} ${file}: erro de sintaxe impede a verificação`).join('\n'),
  }
}

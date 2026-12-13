import fs from 'node:fs'
import path from 'node:path'

const SOURCE = /\.[cm]?[jt]sx?$/

/**
 * Todo arquivo TypeScript ou JavaScript da pasta, com caminho a partir da raiz. A lista é montada aqui porque
 * o `include` do compilador ignora nomes começados por ponto e o JavaScript de mesmo nome que um TypeScript.
 */
export function listSources(root, folder) {
  return fs.readdirSync(path.join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(folder, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : listSources(root, file)
    return SOURCE.test(entry.name) ? [file] : []
  })
}

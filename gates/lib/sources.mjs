import fs from 'node:fs'
import path from 'node:path'

export const SOURCE = /\.[cm]?[jt]sx?$/
export const STYLE = /\.(css|scss|sass|less)$/

/** Todo arquivo da pasta, com caminho a partir da raiz, fora as dependências instaladas. */
export function listFiles(root, folder) {
  return fs.readdirSync(path.join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(folder, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : listFiles(root, file)
    return [file]
  })
}

/**
 * Todo arquivo TypeScript ou JavaScript da pasta. A lista é montada aqui porque o `include` do compilador
 * ignora nomes começados por ponto e o JavaScript de mesmo nome que um TypeScript.
 */
export function listSources(root, folder) {
  return listFiles(root, folder).filter((file) => SOURCE.test(file))
}

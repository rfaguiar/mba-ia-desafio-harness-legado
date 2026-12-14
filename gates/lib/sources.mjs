import fs from 'node:fs'
import path from 'node:path'

/** As partes do projeto que os gates conferem. */
export const PARTS = ['api', 'web']

export const SOURCE = /\.[cm]?[jt]sx?$/
export const STYLE = /\.(css|scss|sass|less)$/

export const VITE_CONFIG = /(^|\/)vite(st)?(\.[\w-]+)*\.config\.[cm]?[jt]s$/

/** Saída do build, que não é código do projeto. */
export const isBuilt = (file) => /^(api|web)\/dist\//.test(file)

/** Uma pasta `node_modules` dentro de src/ guarda código do projeto, e não dependência instalada. */
export const isInstalled = (file) => /(^|\/)node_modules\//.test(file) && !/^(api|web)\/src\//.test(file)

/** Todo arquivo da pasta, com caminho a partir da raiz, fora as dependências instaladas. */
export function listFiles(root, folder) {
  return fs.readdirSync(path.join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(folder, entry.name)
    if (entry.isDirectory()) return isInstalled(`${file}/`) ? [] : listFiles(root, file)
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

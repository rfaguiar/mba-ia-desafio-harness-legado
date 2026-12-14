import path from 'node:path'
import ts from 'typescript'

/** As opções do tsconfig da parte, já com o `extends`. */
export function compilerOptions(directory) {
  const file = path.join(directory, 'tsconfig.json')
  const { config = {} } = ts.readConfigFile(file, ts.sys.readFile)
  // Com o nome do arquivo, os pacotes `@types` são procurados a partir da parte, e não da pasta onde o comando rodou.
  return ts.parseJsonConfigFileContent(config, { ...ts.sys, readDirectory: () => [] }, directory, {}, file).options
}

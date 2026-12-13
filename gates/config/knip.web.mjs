import fs from 'node:fs'
import path from 'node:path'
import { reexportCompilers } from './namespace-reexports.mjs'

const IMPORT = /@import\s+(?:url\(\s*)?['"]?([^'")\s;]+)/g

/** Os `@import` de uma folha de estilo viram imports, que a ferramenta sabe seguir. */
function styleImports(source, file) {
  return [...source.matchAll(IMPORT)]
    .map(([, target]) => {
      const sibling = fs.existsSync(path.resolve(path.dirname(file), target))
      return `import '${sibling && !target.startsWith('.') ? `./${target}` : target}'`
    })
    .join('\n')
}

export default {
  entry: ['src/main.tsx'],
  project: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts,css,scss,sass,less}', '!dist/**'],
  compilers: { ...reexportCompilers, css: styleImports, scss: styleImports, sass: styleImports, less: styleImports },
}

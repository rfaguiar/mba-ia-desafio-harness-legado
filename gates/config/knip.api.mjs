import { reexportCompilers } from './namespace-reexports.mjs'

export default {
  // Entradas explícitas: o padrão da ferramenta trataria qualquer `index` ou `main` como usado.
  entry: ['src/main.ts', 'src/jobs/triage-worker.ts', 'prisma/seed.ts'],
  project: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}', '!dist/**'],
  compilers: reexportCompilers,
}

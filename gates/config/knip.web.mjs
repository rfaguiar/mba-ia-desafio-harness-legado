import { compilers } from './knip-compilers.mjs'

export default {
  entry: ['src/main.tsx'],
  project: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts,css,scss,sass,less}', '!dist/**'],
  compilers: compilers('web'),
}

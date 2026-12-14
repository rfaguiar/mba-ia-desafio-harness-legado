// Carregado por lib/knip.mjs antes do Knip. Ele dá como usado o export que ninguém importa quando o próprio arquivo o
// cita no tipo de outro export usado, numa instrução solta ou em `customElements.define`, e não há opção para mudar
// isso. Nesses casos o `export` sobra, então aqui só vale o uso que vem de outro arquivo.
import { ProjectPrincipal } from '../node_modules/knip/dist/ProjectPrincipal.js'

const analyze = ProjectPrincipal.prototype.analyzeSourceFile
if (typeof analyze !== 'function') throw new Error('O Knip mudou por dentro: o export citado no próprio arquivo passa.')

ProjectPrincipal.prototype.analyzeSourceFile = function (...args) {
  const file = analyze.apply(this, args)
  for (const found of file.exports.values()) {
    for (const field of ['referencedIn', 'hasRefsInFile', 'isRegistered']) {
      if (!(field in found)) throw new Error(`O Knip mudou por dentro: o export não tem mais o campo ${field}.`)
    }
    Object.assign(found, { referencedIn: undefined, hasRefsInFile: false, isRegistered: false })
  }
  return file
}

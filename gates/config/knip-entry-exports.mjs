// Carregado por lib/knip.mjs antes do Knip. Ele não confere os exports de arquivo que um plugin registra como entrada
// (script do index.html ou do package.json, teste, preparo, entrada de build), e não há opção para mudar isso: a
// entrada explícita e `--include-entry-exports` perdem para o plugin. Aqui todo arquivo alcançado é conferido, e o
// que uma ferramenta consome por convenção é descontado depois, em lib/conventions.mjs.
import { ProjectPrincipal } from '../node_modules/knip/dist/ProjectPrincipal.js'

const record = ProjectPrincipal.prototype.recordEntryPath
if (typeof record !== 'function') throw new Error('O Knip mudou por dentro: os exports das entradas não são conferidos.')

ProjectPrincipal.prototype.recordEntryPath = function (file) {
  return record.call(this, file, { skipExportsAnalysis: false })
}

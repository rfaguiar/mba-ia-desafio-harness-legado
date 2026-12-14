// Roda o Knip com o que os gates corrigem dentro dele. Ao terminar, encerra o processo: a configuração do projeto, que
// roda aqui dentro, pode deixar aberto um recurso que o manteria vivo, como uma conexão.
import '../config/knip-entry-exports.mjs'
import '../config/knip-module-reads.mjs'
import '../config/knip-optional-peers.mjs'
import '../config/knip-own-file-uses.mjs'
import '../config/knip-star-reexports.mjs'

await import('../node_modules/knip/dist/cli.js')
process.exit()

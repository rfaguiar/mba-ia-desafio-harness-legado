// Carregado por lib/knip.mjs antes do Knip. Ele dá como usado todo pacote que é par de um pacote em uso, mesmo o par
// opcional, que ninguém precisa instalar (ws, jsdom, sass, esbuild). Aqui só o par exigido vale como uso, e o par
// opcional que o projeto usa de outra forma é descontado depois, em lib/dependency-use.mjs.
import { DependencyDeputy } from '../node_modules/knip/dist/DependencyDeputy.js'

const record = DependencyDeputy.prototype.setHostDependencies
if (typeof record !== 'function') throw new Error('O Knip mudou por dentro: os pares opcionais passam sem uso.')

DependencyDeputy.prototype.setHostDependencies = function (workspace, hosts) {
  const required = [...hosts].map(([name, list]) => [name, list.filter((host) => !host.isPeerOptional)])
  return record.call(this, workspace, new Map(required))
}

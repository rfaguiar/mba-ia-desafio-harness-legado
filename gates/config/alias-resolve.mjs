// Lido pelo dependency-cruiser como configuração de webpack, só para resolver os apelidos das duas partes.
import path from 'node:path'
import { aliasTarget } from '../lib/aliases.mjs'

const aliases = JSON.parse(process.env.BALCAO_ALIASES ?? '{}')

const plugin = {
  apply(resolver) {
    resolver.getHook('described-resolve').tapAsync('balcao-apelidos', (request, context, callback) => {
      // O destino de um apelido não passa por outro.
      if (request.semApelido) return callback()
      const written = request.request
      const from = `${path.relative(aliases.root, request.path)}/_`
      const next = aliasTarget(aliases, from, written)
      if (!next || next === written) return callback()
      resolver.doResolve(resolver.ensureHook('resolve'), { ...request, request: next, semApelido: true }, null, context, callback)
    })
  },
}

export default { resolve: { plugins: [plugin] } }

// Lido pelo dependency-cruiser como configuração de webpack, só para resolver os apelidos das duas partes.
import path from 'node:path'
import { aliasTargets, findFile } from '../lib/aliases.mjs'

const aliases = JSON.parse(process.env.BALCAO_ALIASES ?? '{}')

const plugin = {
  apply(resolver) {
    resolver.getHook('described-resolve').tapAsync('balcao-apelidos', (request, context, callback) => {
      const written = request.request
      const from = `${path.relative(aliases.root, request.path)}/_`
      const found = aliasTargets(aliases, from, written).map((target) => {
        const file = findFile(aliases.root, target)
        return file ? path.join(aliases.root, file) : target
      })
      // Arquivo que existe vem antes de nome de pacote.
      const next = found.find((target) => path.isAbsolute(target)) ?? found.find((target) => /^(@[\w-]+\/)?[\w-]/.test(target))
      if (!next || next === written) return callback()
      resolver.doResolve(resolver.ensureHook('resolve'), { ...request, request: next }, null, context, callback)
    })
  },
}

export default { resolve: { plugins: [plugin] } }

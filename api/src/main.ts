import { services } from './composition/container'
import { env } from './config/env'
import { createApp } from './http/app'

createApp(services).listen(env.PORT, () => {
  // A subida espera a linha "API rodando" no log (scripts/lib/services.mjs). Ao mudar o texto, mude lá também.
  console.log(`API rodando em http://localhost:${env.PORT}`)
})

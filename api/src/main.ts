import { env } from './config/env'
import { app } from './http/app'

app.listen(env.PORT, () => {
  // A subida espera a linha "API rodando" no log (scripts/lib/services.mjs). Ao mudar o texto, mude lá também.
  console.log(`API rodando em http://localhost:${env.PORT}`)
})

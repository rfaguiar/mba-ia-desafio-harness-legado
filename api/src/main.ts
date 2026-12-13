import { app } from './http/app'

const port = process.env.PORT || 4000

app.listen(port, () => {
  // A subida espera a linha "API rodando" no log (scripts/lib/services.mjs). Ao mudar o texto, mude lá também.
  console.log(`API rodando em http://localhost:${port}`)
})

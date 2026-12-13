import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assertSameServer } from './database-server.mjs'

const CONFIG = {
  db: { port: '5432' },
  database: 'localhost:6000/balcao',
  api: { settings: { DATABASE_URL: 'postgresql://usuario:segredo@localhost:6000/balcao' } },
}
const CONTAINER_ID = '7655555555555555555'

function refusal(urlId) {
  try {
    assertSameServer(CONFIG, { containerId: CONTAINER_ID, urlId })
  } catch (err) {
    return err.message
  }
  return assert.fail('o servidor deveria ter sido recusado')
}

test('aceita o servidor que é o do container', () => {
  assertSameServer(CONFIG, { containerId: CONTAINER_ID, urlId: CONTAINER_ID })
})

test('recusa outro servidor, e diz qual banco, que nada mudou e o que fazer', () => {
  const message = refusal('7644444444444444444')
  assert.match(message, /localhost:6000\/balcao não é o Postgres do container desta cópia/)
  assert.match(message, /Nenhum banco foi alterado/)
  assert.match(message, /porta 5432/)
  assert.doesNotMatch(message, /DATABASE_URL/)
})

test('recusa o servidor que não pôde ser consultado', () => {
  assert.match(refusal(null), /não foi possível consultar o banco localhost:6000\/balcao[^]*Nenhum banco foi alterado/)
})

test('não mostra usuário nem senha', () => {
  for (const urlId of ['7644444444444444444', null]) assert.doesNotMatch(refusal(urlId), /usuario|segredo/)
})

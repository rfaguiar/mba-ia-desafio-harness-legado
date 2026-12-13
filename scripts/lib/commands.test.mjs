import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { publishedPort } from './commands.mjs'

const terminalPath = process.env.PATH
let copy

beforeEach(() => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-commands-')))
  copy = { root, composeProject: 'balcao-teste', db: { port: '5432' } }
  process.env.PATH = `${root}${path.delimiter}${terminalPath}`
})

afterEach(() => {
  process.env.PATH = terminalPath
  fs.rmSync(copy.root, { recursive: true })
})

/** Docker de teste: `ps` responde `container`, e `port` responde `address`. */
function fakeDocker({ container, address }) {
  const script = `#!/bin/sh\ncase "$*" in\n  *" ps "*) echo "${container}" ;;\n  *" port db 5432") echo "${address}" ;;\nesac\n`
  fs.writeFileSync(path.join(copy.root, 'docker'), script, { mode: 0o755 })
}

test('informa a porta que o Docker publica para o container no ar', () => {
  fakeDocker({ container: 'abc123', address: '0.0.0.0:5434' })
  assert.equal(publishedPort(copy, 'db', 5432), 5434)
})

test('não informa porta quando o container não está no ar', () => {
  fakeDocker({ container: '', address: '0.0.0.0:5434' })
  assert.equal(publishedPort(copy, 'db', 5432), undefined)
})

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { wipeAttachments } from './attachments.mjs'

const STORED = '0a6e3729-8013-4f36-835b-62b27c1de979'

let dir

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-anexos-'))
})

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

function write(...names) {
  for (const name of names) fs.writeFileSync(path.join(dir, name), '')
}

test('apaga os anexos e a pasta que ficou vazia', () => {
  write(`${STORED}.txt`, `${STORED}.JPEG`, STORED)
  wipeAttachments(dir)
  assert.equal(fs.existsSync(dir), false)
})

test('preserva tudo que a API não gravou', () => {
  const others = ['notas.txt', `${STORED}.txt.bak`, `copia-${STORED}.txt`]
  write(`${STORED}.pdf`, ...others)
  fs.mkdirSync(path.join(dir, `${STORED}.dir`))
  wipeAttachments(dir)
  assert.deepEqual(fs.readdirSync(dir).sort(), [...others, `${STORED}.dir`].sort())
})

test('termina sem erro quando a pasta não existe', () => {
  fs.rmSync(dir, { recursive: true })
  wipeAttachments(dir)
})

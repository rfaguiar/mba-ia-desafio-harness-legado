import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { run as runCommand } from './commands.mjs'

// Fica dentro de node_modules para sumir junto com a instalação que ela descreve.
const MARK = 'node_modules/.balcao-install.json'
const SCHEMA = 'prisma/schema.prisma'
const PLATFORM = `${process.platform}-${process.arch}`

/** Diz o que falta para as dependências de `dir` corresponderem ao lockfile e ao schema. */
export function pendingWork(dir) {
  const mark = readMark(dir)
  const schema = hashFile(path.join(dir, SCHEMA))
  const install = mark.lockfile !== lockfileHash(dir) || mark.platform !== PLATFORM
  return { install, generate: schema !== null && (install || mark.schema !== schema) }
}

/** `env` vale para o `prisma generate`; a instalação usa o ambiente do terminal. */
export function prepareDependencies(dir, { env, run = runCommand } = {}) {
  const { install, generate } = pendingWork(dir)
  if (install) {
    run('npm', ['ci', '--include=dev', '--no-audit', '--no-fund'], { cwd: dir })
    writeMark(dir, { lockfile: lockfileHash(dir), platform: PLATFORM })
  }
  if (generate) {
    run(path.join(dir, 'node_modules/.bin/prisma'), ['generate'], { cwd: dir, env })
    writeMark(dir, { ...readMark(dir), schema: hashFile(path.join(dir, SCHEMA)) })
  }
}

function readMark(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, MARK), 'utf8'))
  } catch {
    return {}
  }
}

function writeMark(dir, mark) {
  fs.writeFileSync(path.join(dir, MARK), JSON.stringify(mark))
}

function lockfileHash(dir) {
  return hashFile(path.join(dir, 'package-lock.json'))
}

function hashFile(file) {
  if (!fs.existsSync(file)) return null
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

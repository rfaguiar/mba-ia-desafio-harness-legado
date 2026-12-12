import fs from 'node:fs'
import util from 'node:util'
import { wipeAttachments } from './lib/attachments.mjs'
import { compose } from './lib/commands.mjs'
import { loadCopyConfig } from './lib/copy-config.mjs'
import { stopProcess } from './lib/processes.mjs'
import { describeServices } from './lib/services.mjs'

async function down() {
  const { values } = util.parseArgs({ options: { wipe: { type: 'boolean', default: false } } })
  const config = loadCopyConfig()
  const failures = await stopAll(config, describeServices(config).reverse())
  // Um processo ainda no ar usa o banco, os anexos e o registro que a próxima derrubada vai consultar.
  const wipe = values.wipe && failures.length === 0

  try {
    compose(config.root, wipe ? ['down', '--volumes'] : ['down'])
  } catch (err) {
    failures.push(err.message)
  }
  if (failures.length > 0) {
    if (values.wipe) failures.push('Os anexos foram preservados. Resolva a falha e rode `npm run down -- --wipe` de novo.')
    throw new Error(failures.join('\n'))
  }

  if (wipe) {
    wipeAttachments(config.uploadDir)
    fs.rmSync(config.stateDir, { recursive: true, force: true })
  }
  console.log(`\nCópia encerrada. Banco e anexos foram ${wipe ? 'apagados' : 'preservados'}.`)
}

/** Tenta todos, mesmo quando um falha, e devolve as falhas. */
async function stopAll(config, services) {
  const failures = []
  for (const { name } of services) {
    try {
      await stopProcess(config, name)
    } catch (err) {
      failures.push(`${name}: ${err.message}`)
    }
  }
  return failures
}

try {
  await down()
} catch (err) {
  console.error(`\nA derrubada parou: ${err.message}`)
  process.exitCode = 1
}

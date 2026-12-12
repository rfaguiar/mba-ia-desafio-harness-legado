import fs from 'node:fs'
import util from 'node:util'
import { wipeAttachments } from './lib/attachments.mjs'
import { compose } from './lib/commands.mjs'
import { loadCopyConfig } from './lib/copy-config.mjs'
import { stopProcess } from './lib/processes.mjs'

async function down() {
  const { values } = util.parseArgs({ options: { wipe: { type: 'boolean', default: false } } })
  const config = loadCopyConfig()
  for (const name of ['web', 'worker', 'api']) await stopProcess(config, name)

  if (!values.wipe) {
    compose(config.root, ['down'])
    console.log('\nCópia encerrada. Banco e anexos foram preservados.')
    return
  }

  compose(config.root, ['down', '--volumes'])
  wipeAttachments(config.uploadDir)
  fs.rmSync(config.stateDir, { recursive: true, force: true })
  console.log('\nCópia encerrada. Banco e anexos foram apagados.')
}

try {
  await down()
} catch (err) {
  console.error(`\nA derrubada parou: ${err.message}`)
  process.exitCode = 1
}

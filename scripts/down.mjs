import { compose } from './lib/commands.mjs'
import { loadCopyConfig } from './lib/copy-config.mjs'
import { stopProcess } from './lib/processes.mjs'

async function down() {
  const config = loadCopyConfig()
  for (const name of ['web', 'worker', 'api']) await stopProcess(config, name)
  compose(config.root, ['down'])
  console.log('\nCópia encerrada. Banco e anexos foram preservados.')
}

try {
  await down()
} catch (err) {
  console.error(`\nA derrubada parou: ${err.message}`)
  process.exitCode = 1
}

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { RULES } from '../../gates/lib/rules.mjs'
import { citedCommands, citedPaths, missingPaths, missingScripts, unexplainedPlaceholders } from './agent-docs.mjs'
import {
  accountProblems,
  checkableText,
  exampleProblems,
  incidentLinkProblems,
  legacyProblems,
  missingParts,
  PARTS,
  ruleProblems,
} from './readme.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8')
const readme = () => read('README.md')
const gatesReadme = () => read('gates/README.md')
const fence = (...lines) => ['```bash', ...lines, '```'].join('\n')

const withParts = (parts) => `# Balcão\n\nIntrodução.\n\n${parts.map((part) => `## ${part}\n\nTexto.\n`).join('\n')}`

test('acha as cinco partes na ordem', () => {
  assert.deepEqual(missingParts(withParts(PARTS)), [])
  assert.deepEqual(missingParts(withParts(PARTS.filter((part) => part !== 'Decisões'))), ['Decisões'])
  assert.deepEqual(missingParts(withParts(['Como rodar', 'Gates', 'Decisões', 'Registro de incidentes', 'Contas da seed'])), [
    'Contas da seed',
  ])
  assert.deepEqual(missingParts(`${withParts(PARTS.slice(0, 3))}\n${fence('## Decisões')}\n`), ['Decisões', 'Registro de incidentes'])
})

test('extrai comandos e caminhos de blocos de código', () => {
  const source = 'gates/exemplos/G13-fetch-na-pagina/arquivos/web/src/pages/StatusDaApi.tsx.modelo'
  const text = `Rode:\n\n${fence(
    'npm run gates    # falha, e a lista traz: G13 web/src/pages/StatusDaApi.tsx',
    `cp ${source} web/src/pages/StatusDaApi.tsx`,
    'rm web/src/pages/StatusDaApi.tsx',
  )}\n`
  const checkable = checkableText(text, ROOT)
  assert.deepEqual(
    citedCommands(checkable).map(({ script }) => script),
    ['gates'],
  )
  assert.deepEqual(citedPaths(checkable, ROOT), [source])
  assert.deepEqual(missingPaths(checkable, ROOT), [])
})

const missingIn = (text) => missingPaths(checkableText(text, ROOT), ROOT)

test('acusa caminho relativo cuja primeira pasta não existe', () => {
  assert.deepEqual(missingIn('Veja `script/lib/copy-config.mjs`.\n'), ['script/lib/copy-config.mjs'])
  assert.deepEqual(missingIn('Veja `scripts-velhos/` e `.config/balcao.json`.\n'), ['scripts-velhos/', '.config/balcao.json'])
  assert.deepEqual(missingIn(fence('git worktree add ../copia-b', 'node script/up.mjs')), ['script/up.mjs'])
})

test('não confere como caminho o que não é caminho do repositório', () => {
  const spans = [
    'https://github.com/x/y.md',
    '@prisma/client',
    '@types/node',
    'typescript-eslint',
    '--prefix=outra/package.json',
    '<clone>/.balcao/uploads',
    '@AGENTS.md',
    '../copia-b',
    '../copia-b/README.md',
    '/tmp/balcao/x.log',
    '~/balcao/x.md',
    '$HOME/x.md',
    'application/json',
    'localhost:5432/balcao',
    '.balcao/ports.json',
    '.balcao/uploads/',
    'node_modules/pacote/index.js',
  ]
  assert.deepEqual(missingIn(`Veja ${spans.map((span) => `\`${span}\``).join(', ')}.\n`), [])
})

test('confere bloco sem cerca de fechamento no fim do texto', () => {
  assert.deepEqual(missingIn('```bash\ncat docs/naoexiste.md\n'), ['docs/naoexiste.md'])
})

test('isenta só o destino que o README planta com cp e o manifesto cita', () => {
  assert.deepEqual(missingIn(fence('rm -rf docs/naoexiste/')), ['docs/naoexiste/'])
  const source = 'gates/exemplos/G13-fetch-na-pagina/arquivos/web/src/pages/StatusDaApi.tsx.modelo'
  assert.deepEqual(missingIn(fence(`cp ${source} web/src/pages/Outra.tsx`, 'rm web/src/pages/Outra.tsx')), [
    'web/src/pages/Outra.tsx',
  ])
  assert.deepEqual(missingIn(fence('rm web/src/pages/StatusDaApi.tsx')), ['web/src/pages/StatusDaApi.tsx'])
})

test('confere linha de bloco com crase', () => {
  assert.deepEqual(missingIn(fence('echo `cat docs/naoexiste.md`')), ['docs/naoexiste.md'])
})

test('reconhece cerca de til', () => {
  assert.deepEqual(missingScripts(checkableText('~~~bash\nnpm run naoexiste\n~~~\n', ROOT), ROOT), ['npm run naoexiste'])
})

test('confere o comando npm depois de cd e de operador de shell na pasta escolhida', () => {
  const scriptsIn = (...lines) => missingScripts(checkableText(fence(...lines), ROOT), ROOT)
  assert.deepEqual(scriptsIn('cd api && npm run naoexiste'), ['cd api && npm run naoexiste'])
  assert.deepEqual(scriptsIn('cd api && npm test'), [])
  assert.deepEqual(scriptsIn('cd web && npm test'), ['cd web && npm test'])
  assert.deepEqual(scriptsIn('cd api; npm run seed || npm run naoexiste'), ['cd api; npm run seed || npm run naoexiste'])
  assert.deepEqual(scriptsIn('echo ok | npm run naoexiste'), ['echo ok | npm run naoexiste'])
  assert.deepEqual(scriptsIn('cd api', 'npm run seed', 'npm run gates'), ['cd api && npm run gates'])
  assert.deepEqual(scriptsIn('cd api && cd ..', 'npm run gates'), [])
  assert.deepEqual(scriptsIn('cd /outro && npm test'), ['cd /outro && npm test'])
  assert.deepEqual(scriptsIn('cd .. && npm test'), ['cd .. && npm test'])
})

test('cd em pipeline ou em segundo plano não muda a pasta do que vem depois', () => {
  const scriptsIn = (...lines) => missingScripts(checkableText(fence(...lines), ROOT), ROOT)
  assert.deepEqual(missingScripts('`cd api | npm run seed`', ROOT), ['cd api | npm run seed'])
  assert.deepEqual(missingScripts('`cd api & npm run seed`', ROOT), ['cd api & npm run seed'])
  assert.deepEqual(scriptsIn('cd api | npm run seed'), ['cd api | npm run seed'])
  assert.deepEqual(scriptsIn('cd api & npm run seed'), ['cd api & npm run seed'])
  assert.deepEqual(scriptsIn('cd api | true', 'npm run seed'), ['npm run seed'])
  assert.deepEqual(scriptsIn('cd api &', 'npm run seed'), ['npm run seed'])
  assert.deepEqual(scriptsIn('cd api && npm test'), [])
  assert.deepEqual(scriptsIn('cd api', 'npm test'), [])
})

test('tira o comentário onde o shell o começa', () => {
  assert.deepEqual(missingScripts(checkableText(fence('npm run gates;# confere tudo'), ROOT), ROOT), [])
  assert.deepEqual(missingScripts(checkableText(fence('npm run naoexiste#x'), ROOT), ROOT), ['npm run naoexiste#x'])
  assert.deepEqual(missingIn(fence('echo "# docs/naoexiste.md"')), ['docs/naoexiste.md'])
  assert.deepEqual(missingIn(fence("echo 'a #b' docs/naoexiste.md")), ['docs/naoexiste.md'])
})

test('cerca fecha só com a mesma marca e pelo menos o mesmo comprimento', () => {
  const nested = ['````md', '```bash', '## Falso', '```', '~~~', '````'].join('\n')
  const text = withParts(PARTS).replace('## Contas da seed', `${nested}\n\n## Contas da seed`)
  assert.deepEqual(missingParts(text), [])
  assert.deepEqual(missingParts(text.replace('## Falso', '## Decisões')), [])
})

test('acusa regra ou motivação diferente de rules.mjs', () => {
  const rows = gatesReadme()
    .split('\n')
    .filter((line) => /^\| G\d+ \|/.test(line))
  const text = rows.join('\n')
  assert.deepEqual(ruleProblems(text, RULES, gatesReadme()), [])
  const g4 = RULES.find(({ id }) => id === 'G4')
  const g12 = RULES.find(({ id }) => id === 'G12')
  const changed = text.replace(g4.text, 'A camada HTTP faz o que quiser.').replace(` ${g12.motivation} |`, ' |')
  assert.deepEqual(ruleProblems(changed, RULES, gatesReadme()), ['G4', 'G12'])
  const otherTool = text.replace('Knip, com', 'Outra ferramenta, com')
  assert.deepEqual(ruleProblems(otherTool, RULES, gatesReadme()), ['G10'])
})

/** Cada regra própria com a pasta do exemplo e o destino que o manifesto cita. */
const EXAMPLES_BY_RULE = [
  ['G11', 'G11-endereco-no-front', 'web/src/components/LinkDaApi.tsx'],
  ['G12', 'G12-prisma-no-servico', 'api/src/services/resumo-de-usuarios.ts'],
  ['G13', 'G13-fetch-na-pagina', 'web/src/pages/StatusDaApi.tsx'],
  ['G14', 'G14-dominio-importa-repositorio', 'api/src/domain/prazo-do-chamado.ts'],
]

/**
 * O bloco de um exemplo, como o README o escreve; `destination` troca o destino do `cp` e do `rm`, e `order` traz os
 * comandos (`cp`, `gates`, `rm`) na ordem pedida.
 */
function exampleBlock([rule, folder, target], destination = target, order = ['cp', 'gates', 'rm']) {
  const lines = {
    cp: `cp gates/exemplos/${folder}/arquivos/${target}.modelo ${destination}`,
    gates: `npm run gates    # falha, e a lista traz: ${rule} ${destination}`,
    rm: `rm ${destination}`,
  }
  return `#### ${rule}\n\n${fence(...order.map((command) => lines[command]))}\n`
}

test('acusa exemplo sem bloco ou com destino diferente do manifesto', () => {
  const blocks = (examples) => examples.map((example) => exampleBlock(example)).join('\n')
  assert.deepEqual(exampleProblems(blocks(EXAMPLES_BY_RULE), ROOT), [])
  assert.deepEqual(exampleProblems(blocks(EXAMPLES_BY_RULE.filter(([rule]) => rule !== 'G13')), ROOT), ['G13'])
  const moved = [
    exampleBlock(EXAMPLES_BY_RULE[0], 'web/src/components/OutroLink.tsx'),
    blocks(EXAMPLES_BY_RULE.slice(1)),
  ].join('\n')
  assert.deepEqual(exampleProblems(moved, ROOT), ['G11'])
  const withoutUndo = blocks(EXAMPLES_BY_RULE).replace('rm api/src/domain/prazo-do-chamado.ts', '')
  assert.deepEqual(exampleProblems(withoutUndo, ROOT), ['G14'])
})

test('acusa exemplo com os comandos fora da ordem aplicar, conferir e desfazer', () => {
  const others = EXAMPLES_BY_RULE.slice(0, 3).map((example) => exampleBlock(example))
  const reordered = (order) => [...others, exampleBlock(EXAMPLES_BY_RULE[3], undefined, order)].join('\n')
  assert.deepEqual(exampleProblems(reordered(['cp', 'gates', 'rm']), ROOT), [])
  assert.deepEqual(exampleProblems(reordered(['cp', 'rm', 'gates']), ROOT), ['G14'])
  assert.deepEqual(exampleProblems(reordered(['rm', 'cp', 'gates']), ROOT), ['G14'])
  assert.deepEqual(exampleProblems(reordered(['gates', 'cp', 'rm']), ROOT), ['G14'])
  assert.deepEqual(exampleProblems(reordered(['cp', 'gates', 'rm', 'cp']), ROOT), ['G14'])
})

test('lista os arquivos versionados sem as variáveis GIT_* herdadas, como dentro de um hook', (t) => {
  const index = process.env.GIT_INDEX_FILE
  process.env.GIT_INDEX_FILE = path.join(ROOT, '.git-indice-que-nao-existe')
  t.after(() => (index === undefined ? delete process.env.GIT_INDEX_FILE : (process.env.GIT_INDEX_FILE = index)))
  const examples = EXAMPLES_BY_RULE.map((example) => exampleBlock(example)).join('\n')
  assert.deepEqual(exampleProblems(examples, ROOT), [])
  assert.deepEqual(missingIn(`${examples}\n${fence('cat docs/naoexiste.md')}\n`), ['docs/naoexiste.md'])
})

const ACCOUNTS = `| Papel | E-mail | Senha |
|---|---|---|
| admin | \`admin@balcao.dev\` | \`Admin@123\` |
| atendente (\`agent\`) | \`agente@balcao.dev\` | \`Agente@123\` |
| cliente (\`customer\`) | \`cliente@balcao.dev\` | \`Cliente@123\` |
`

test('acusa conta diferente da seed', () => {
  assert.deepEqual(accountProblems(ACCOUNTS, ROOT), [])
  assert.deepEqual(accountProblems(ACCOUNTS.replace('Cliente@123', 'Cliente@999'), ROOT), ['cliente@balcao.dev'])
  assert.deepEqual(accountProblems(ACCOUNTS.replace('| atendente', '| cliente'), ROOT), ['agente@balcao.dev'])
  const withoutAdmin = ACCOUNTS.split('\n').filter((line) => !line.includes('admin@')).join('\n')
  assert.deepEqual(accountProblems(withoutAdmin, ROOT), ['admin@balcao.dev'])
  assert.deepEqual(accountProblems(`${ACCOUNTS}| admin | \`outro@balcao.dev\` | \`Outro@123\` |\n`, ROOT), ['outro@balcao.dev'])
})

test('acusa linha errada mesmo com outra linha certa do mesmo e-mail', () => {
  const extra = (row) => accountProblems(`${ACCOUNTS}${row}\n`, ROOT)
  assert.deepEqual(extra('| cliente | cliente@balcao.dev | Cliente@999 |'), ['cliente@balcao.dev'])
  assert.deepEqual(extra('| admin | `cliente@balcao.dev` | `Cliente@123` |'), ['cliente@balcao.dev'])
  assert.deepEqual(extra('| cliente (`customer`) | `cliente@balcao.dev` | `Cliente@123` |'), [])
})

test('acusa registro sem link', () => {
  const section = '## Registro de incidentes\n\nO registro: [docs/incidentes.md](docs/incidentes.md).\n'
  assert.deepEqual(incidentLinkProblems(`## Decisões\n\nTexto.\n\n${section}`), [])
  assert.deepEqual(incidentLinkProblems('## Registro de incidentes \n\n[registro](docs/incidentes.md)\n'), [])
  assert.deepEqual(incidentLinkProblems('## Registro de incidentes\n\nO registro: `docs/incidentes.md`.\n'), ['docs/incidentes.md'])
  assert.deepEqual(incidentLinkProblems('## Registro de incidentes\n\n[registro](docs/outro.md)\n'), ['docs/incidentes.md'])
  assert.deepEqual(incidentLinkProblems('## Decisões\n\n[registro](docs/incidentes.md)\n\n## Registro de incidentes\n\nTexto.\n'), [
    'docs/incidentes.md',
  ])
})

test('link do registro entre crases é texto, não link', () => {
  const section = (body) => incidentLinkProblems(`## Registro de incidentes\n\n${body}\n`)
  assert.deepEqual(section('`[docs/incidentes.md](docs/incidentes.md)`'), ['docs/incidentes.md'])
  assert.deepEqual(section('``[registro](docs/incidentes.md)``'), ['docs/incidentes.md'])
  assert.deepEqual(section('`x` ](docs/incidentes.md)'), ['docs/incidentes.md'])
  assert.deepEqual(section('`docs/` e [docs/incidentes.md](docs/incidentes.md)'), [])
})

test('acusa instrução do legado', () => {
  assert.deepEqual(legacyProblems('Rode `npm run up`.\n'), [])
  assert.deepEqual(legacyProblems('Mate o processo com kill -9 <pid>.\nOs anexos ficam em `/tmp/balcao/uploads`.\n'), [
    'kill -9',
    '/tmp/balcao',
  ])
})

test('README tem as cinco partes', () => {
  const missing = missingParts(readme())
  assert.deepEqual(missing, [], `README.md não traz, ou traz fora da ordem, as partes: ${missing.join(', ')}`)
})

test('todo caminho do README existe', () => {
  const missing = missingPaths(checkableText(readme(), ROOT), ROOT)
  assert.deepEqual(missing, [], `README.md cita caminhos que não existem ou não são versionados: ${missing.join(', ')}`)
})

test('todo comando do README é um script que existe', () => {
  const missing = missingScripts(checkableText(readme(), ROOT), ROOT)
  assert.deepEqual(missing, [], `README.md cita comandos sem script no package.json ou de forma não reconhecida: ${missing.join(', ')}`)
})

test('todo placeholder do README é explicado', () => {
  const unexplained = unexplainedPlaceholders(checkableText(readme(), ROOT))
  assert.deepEqual(unexplained, [], `README.md cita placeholders sem explicação: ${unexplained.join(', ')}`)
})

test('README traz cada regra de rules.mjs', () => {
  const problems = ruleProblems(readme(), RULES, gatesReadme())
  assert.deepEqual(
    problems,
    [],
    `README.md não traz o texto, a motivação ou a ferramenta de gates/lib/rules.mjs e gates/README.md para: ${problems.join(', ')}`,
  )
})

test('README traz o exemplo de cada regra própria', () => {
  const problems = exampleProblems(readme(), ROOT)
  assert.deepEqual(problems, [], `README.md não aplica, confere ou desfaz como o manifesto o exemplo de: ${problems.join(', ')}`)
})

test('README traz as contas da seed', () => {
  const problems = accountProblems(readme(), ROOT)
  assert.deepEqual(problems, [], `README.md traz conta diferente de api/prisma/seed.ts: ${problems.join(', ')}`)
})

test('README aponta para o registro de incidentes', () => {
  const problems = incidentLinkProblems(readme())
  assert.deepEqual(problems, [], `README.md não traz em "Registro de incidentes" o link para: ${problems.join(', ')}`)
})

test('README não traz instrução do legado', () => {
  const problems = legacyProblems(readme())
  assert.deepEqual(problems, [], `README.md traz instruções que o harness substituiu: ${problems.join(', ')}`)
})

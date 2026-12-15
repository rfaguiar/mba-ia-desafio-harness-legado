import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProject } from './project.mjs'

/** Cada chave é um arquivo com uma só forma; a lista precisa ter uma linha G11 por arquivo. */
function assertEachIsReported(t, files) {
  const project = createProject(files)
  t.after(project.remove)

  const { code, list, output } = project.gates('G11')

  assert.equal(code, 1, output)
  assert.deepEqual(list, Object.keys(files).map((file) => `G11 ${file}`).sort(), output)
}

test('acusa endereço e pasta em cada forma de escrever', (t) => {
  assertEachIsReported(t, {
    'api/src/services/espelho.ts': "export const a = 'http://LocalHost:4000'\n",
    'api/src/services/maiusculas.ts': "export const a = 'LOCALHOST'\n",
    'api/src/services/dentro.ts': "export const isLocalhost = (host: string) => host === ''\n",
    'api/src/http/porta.ts': 'export const a = `http://127.0.0.1:${4000}`\n',
    'api/src/jobs/limpeza.ts': "export const a = '/tmp/balcao/limpeza'\n",
    'api/src/jobs/so-pasta.ts': "export const a = '/tmp'\n",
    'api/src/jobs/arquivo.ts': "export const a = 'file:///tmp/x'\n",
    'web/src/utils/arquivo-pasta.ts': "export const a = 'FILE:///tmp'\n",
    'web/src/pages/Modelo.tsx': 'export const a = `/tmp/${1}`\n',
    'web/src/utils/destino.ts': "const host = 'localhost'\nexport const a = `http://${host}:4000`\n",
  })
})

test('acusa o endereço em comentário, folha de estilo, JSON e HTML', (t) => {
  assertEachIsReported(t, {
    'api/src/repositories/observacao.ts': '// conecta em 127.0.0.1\nexport const a = 1\n',
    'api/src/services/bloco.ts': '/* /tmp/x */\nexport const a = 1\n',
    'web/src/fundo.css': '.a { background: url(http://localhost:4000/fundo.png) }\n',
    'web/src/dados.json': '{ "url": "http://127.0.0.1" }\n',
    'web/src/pagina.html': '<a href="http://localhost">x</a>\n',
    'web/src/notas.md': 'Veja /tmp/notas\n',
  })
})

test('acusa o texto montado no próprio arquivo', (t) => {
  assertEachIsReported(t, {
    'api/src/integrations/destino.ts': "const host = 'local' + 'host'\nexport const a = `http://${host}:4000`\n",
    'web/src/components/Mapa.tsx': "export const a = `http://${'127.0.0'}.1:4000`\n",
    'web/src/utils/constante.ts': "const parte = 'loc'\nexport const a = `${parte}alhost`\n",
    'api/src/jobs/pasta.ts': "const raiz = '/t'\nexport const a = raiz + 'mp/x'\n",
  })
})

test('acusa o arquivo de teste', (t) => {
  assertEachIsReported(t, {
    'api/src/services/aviso.test.ts': "export const a = 'http://127.0.0.1:9999'\n",
  })
})

test('acusa o arquivo com erro de sintaxe, que fica sem a montagem conferida', (t) => {
  assertEachIsReported(t, { 'api/src/services/quebrado.ts': 'export const = 1\n' })
})

test('aceita o endereço em config/ e o uso de os.tmpdir()', (t) => {
  const project = createProject({
    'api/src/config/espelho.ts': "export const a = 'http://localhost:4000'\n",
    'api/src/config/sub/pasta.ts': "export const a = '/tmp/api'\n",
    'web/src/config/pasta.ts': "export const a = '/tmp/front'\n",
    'api/src/services/pasta-temporaria.ts': "import os from 'node:os'\nexport const a = os.tmpdir()\n",
    'api/src/services/parecido.ts': "export const a = '/var/tmp/x' + '/tmpfile' + 'local host'\n",
    'api/src/services/outro-esquema.ts': "export const a = 'file:///var/tmp/x' + 'http://exemplo/tmp' + 'file://tmp'\n",
    'web/src/imagem.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0x6c, 0x6f, 0x63, 0x61, 0x6c, 0x68, 0x6f, 0x73, 0x74]),
    'api/prisma/seed.ts': "export const a = 'localhost'\n",
  })
  t.after(project.remove)

  const { code, list, output } = project.gates('G11')

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

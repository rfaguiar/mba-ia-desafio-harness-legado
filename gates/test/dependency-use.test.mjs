import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { createProject } from './project.mjs'

const json = (value) => `${JSON.stringify(value)}\n`
const declared = (names) => Object.fromEntries(names.map((name) => [name, '*']))

const API_SCRIPTS = { test: 'vitest run', 'test:integration': 'vitest run --config vitest.integration.config.mts' }

/** As duas partes, com o Vitest na API e o Vite no front, mais o que cada teste declara. */
function packages({ api = {}, web = {} } = {}) {
  const manifest = (name, base, { dependencies = [], devDependencies = [], ...rest }) =>
    json({
      name,
      private: true,
      ...base.fields,
      ...rest,
      dependencies: declared(dependencies),
      devDependencies: declared([...base.tools, ...devDependencies]),
    })
  return {
    'api/package.json': manifest('api', { fields: { scripts: API_SCRIPTS }, tools: ['vitest'] }, api),
    'web/package.json': manifest(
      'web',
      { fields: { type: 'module', scripts: { dev: 'vite' } }, tools: ['vite', '@vitejs/plugin-react'] },
      web,
    ),
    'web/index.html': '<script type="module" src="/src/main.tsx"></script>\n',
  }
}

function listOf(t, files, prepare = () => {}) {
  const project = createProject(files)
  t.after(project.remove)
  // O Vitest de integração do repositório real lê um arquivo que o projeto de teste não tem.
  project.write('api/test/integration/base.test.ts', "import { it } from 'vitest'\nit('roda', () => {})\n")
  prepare(project)
  return project.gates('G10')
}

const lines = (part, names) => names.map((name) => `G10 ${part}/package.json ${name}`)

test('acusa o par opcional de um pacote usado quando nada no projeto o usa', (t) => {
  const api = ['ws', 'jsdom', 'happy-dom', '@vitest/ui', '@vitest/coverage-v8', 'sass', 'less', 'sass-embedded', 'stylus']
  const web = ['sass', 'less', 'sass-embedded', 'stylus', '@types/node', 'esbuild', 'terser', 'babel-plugin-react-compiler']
  const { list, output } = listOf(t, {
    ...packages({ api: { dependencies: ['openai'], devDependencies: api }, web: { devDependencies: web } }),
    'api/src/main.ts': "import 'openai'\n",
    // Parece `import.meta.dirname`, que só os tipos do Node declaram.
    'web/src/main.tsx': 'class Conta {\n  static dirname = 1\n  valor = new.target?.dirname\n}\nconsole.log(Conta)\n',
  })

  assert.deepEqual(list, [...lines('api', [...api].sort()), ...lines('web', [...web].sort())], output)
})

test('acusa o que a ferramenta credita só pelo nome ou pela declaração', (t) => {
  // A configuração de integração da API usa `process`: o `@types/node` dela não entra aqui.
  const api = ['@fastify/pre-commit', '@iconify/json', '@react-native-community/cli', '@types/raw-body', 'git-hooks', 'hardhat', 'is-odd', 'pre-commit']
  // O `@vitejs/plugin-react` fica sem uso porque o teste tira a configuração do Vite.
  const web = ['@mdx-js/react', '@tsrx/core', '@vitejs/plugin-react', 'sass', 'typescript']
  const { list, output } = listOf(
    t,
    {
      ...packages({
        api: {
          imports: { '#par': 'is-odd' },
          dependencies: ['raw-body', 'unplugin-icons', 'react-native'],
          devDependencies: api,
        },
        web: { devDependencies: web.filter((name) => name !== '@vitejs/plugin-react') },
      }),
      'api/src/main.ts': "import 'raw-body'\nimport 'unplugin-icons'\nimport 'react-native'\n",
      'web/src/main.tsx': '',
      'web/src/main.js': '',
      'web/index.html': '<script type="module" src="/src/main.js"></script>\n',
    },
    (project) => {
      for (const file of ['web/src/main.tsx', 'web/tsconfig.json', 'web/vite.config.ts']) {
        fs.rmSync(path.join(project.root, file))
      }
    },
  )

  assert.deepEqual(
    list.filter((line) => line.includes('package.json')),
    [...lines('api', api), ...lines('web', web)],
    output,
  )
})

test('aceita o par exigido por um pacote usado e o par opcional que o projeto usa', (t) => {
  const { code, list, output } = listOf(t, {
    ...packages({
      api: {
        dependencies: ['@prisma/client'],
        devDependencies: ['prisma', '@types/node', 'jsdom', '@vitest/coverage-v8', '@vitest/ui', 'happy-dom'],
      },
      web: {
        dependencies: ['react', 'react-dom'],
        devDependencies: ['@types/react', '@types/react-dom', '@types/node', 'sass', 'terser', 'babel-plugin-react-compiler'],
      },
    }),
    'api/src/main.ts': "import '@prisma/client'\nprocess.exitCode = 0\n",
    'api/prisma/schema.prisma': 'generator client {\n  provider = "prisma-client-js"\n}\n',
    'api/vitest.config.mts': [
      "import { defineConfig } from 'vitest/config'",
      "export default defineConfig({ test: { environment: 'jsdom', ui: true, coverage: { enabled: true } } })",
    ].join('\n'),
    'api/src/base.test.ts': "// @vitest-environment happy-dom\nimport { it } from 'vitest'\nit('roda', () => {})\n",
    'web/src/main.tsx': "import 'react-dom/client'\nimport './estilo.scss'\n",
    'web/src/estilo.scss': '.a {}\n',
    'web/vite.config.ts': [
      "import path from 'node:path'",
      "import react, { reactCompilerPreset } from '@vitejs/plugin-react'",
      "import { defineConfig } from 'vite'",
      'export default defineConfig({',
      '  plugins: [react()],',
      "  root: path.resolve('.'),",
      "  define: { PRESET: JSON.stringify(Boolean(reactCompilerPreset)) },",
      "  build: { minify: 'terser' },",
      '})',
    ].join('\n'),
  })

  assert.equal(code, 0, output)
  assert.deepEqual(list, [])
})

/** Troca o link de node_modules por uma pasta de links, onde cabe um pacote inventado. */
function install(project, part, name, manifest) {
  const modules = path.join(project.root, part, 'node_modules')
  const real = fs.realpathSync(modules)
  if (fs.lstatSync(modules).isSymbolicLink()) {
    fs.unlinkSync(modules)
    fs.mkdirSync(modules)
    for (const entry of fs.readdirSync(real)) fs.symlinkSync(path.join(real, entry), path.join(modules, entry))
  }
  project.write(`${part}/node_modules/${name}/package.json`, json({ name, version: '1.0.0', main: 'index.js', ...manifest }))
  project.write(`${part}/node_modules/${name}/index.js`, 'module.exports = {}\n')
}

test('aceita o driver que uma opção de configuração exige, e o acusa sem ela', (t) => {
  const host = {
    peerDependencies: { pg: '*', mysql2: '*' },
    peerDependenciesMeta: { pg: { optional: true }, mysql2: { optional: true } },
  }
  const { list, output } = listOf(
    t,
    {
      ...packages({ api: { dependencies: ['orm', 'pg', 'mysql2'] } }),
      'api/src/main.ts': "import orm from 'orm'\norm({ dialect: 'postgres' })\n",
    },
    (project) => install(project, 'api', 'orm', host),
  )

  assert.deepEqual(list, lines('api', ['mysql2']), output)
})

test('não conta como uso o tipo citado num comentário JSDoc de arquivo TypeScript', (t) => {
  const { list, output } = listOf(t, {
    ...packages({ api: { devDependencies: ['is-odd', 'is-even', 'is-number'] } }),
    'api/src/main.ts': [
      "/** @type {import('is-odd').Tipo} */",
      "/** @import { Tipo } from 'is-even' */",
      "import './script.js'",
    ].join('\n'),
    'api/src/script.js': "/** @type {import('is-number').Tipo} */\nexport {}\n",
  })

  assert.deepEqual(list, lines('api', ['is-even', 'is-odd']), output)
})

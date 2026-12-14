import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { createProject } from './project.mjs'

/** Troca a pasta de dependências de uma parte por uma com tudo, menos os pacotes dados. */
function withoutPackages(t, part, missing) {
  const project = createProject({ 'api/src/certo.ts': 'export {}\n' })
  t.after(project.remove)
  const modules = path.join(project.root, part, 'node_modules')
  const installed = fs.realpathSync(modules)
  fs.unlinkSync(modules)
  if (missing === undefined) return project
  fs.mkdirSync(modules)
  for (const name of fs.readdirSync(installed).filter((entry) => !missing.includes(entry))) {
    fs.symlinkSync(path.join(installed, name), path.join(modules, name))
  }
  return project
}

for (const part of ['gates', 'api', 'web']) {
  test(`sem as dependências de ${part}/, diz o que falta e como instalar`, (t) => {
    const { code, list, output } = withoutPackages(t, part).gates()

    assert.equal(code, 1, output)
    assert.deepEqual(list, [])
    assert.equal(output, `Faltam dependências instaladas: ${part}/node_modules. Rode \`npm run up\` e tente de novo.\n`)
  })
}

test('com a instalação dos gates incompleta, diz o pacote que falta e como instalar', (t) => {
  for (const [missing, name = missing] of [['typescript'], ['typescript-eslint'], ['eslint'], ['@eslint', '@eslint/js'], ['dependency-cruiser'], ['knip']]) {
    const { code, output } = withoutPackages(t, 'gates', [missing]).gates('G1')

    assert.equal(code, 1, output)
    assert.equal(output, `Faltam dependências instaladas: gates/node_modules/${name}. Rode \`npm run up\` e tente de novo.\n`)
  }
})

test('sem um pacote de que as ferramentas dependem, não aprova e diz como instalar', (t) => {
  const project = withoutPackages(t, 'gates', ['typescript-eslint', '@typescript-eslint'])
  project.write('gates/node_modules/typescript-eslint/package.json', '{ "name": "typescript-eslint", "exports": "./index.mjs" }\n')
  project.write('gates/node_modules/typescript-eslint/index.mjs', "export * from '@typescript-eslint/parser'\n")

  const { code, output } = project.gates('G4')

  assert.equal(code, 1, output)
  assert.match(output, /^A instalação de gates\/ está incompleta.*@typescript-eslint.*Rode `npm run up` e tente de novo\.\n$/s)
})

test('sem a ferramenta de uma das partes, não aprova', (t) => {
  for (const [part, name, rule] of [['api', 'vitest', 'G3'], ['web', 'vite', 'G8']]) {
    const { code, output } = withoutPackages(t, part, [name]).gates(rule)

    assert.equal(code, 1, output)
  }
})

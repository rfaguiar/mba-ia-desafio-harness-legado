import js from '@eslint/js'
import path from 'node:path'
import ts from 'typescript'
import tseslint from 'typescript-eslint'
import { listSources } from '../lib/sources.mjs'
import noEnvOutsideConfig from './no-env-outside-config.mjs'
import noIndirectRequire from './no-indirect-require.mjs'
import noJsdocAny from './no-jsdoc-any.mjs'
import noNetworkOutsideApi from './no-network-outside-api.mjs'

const root = path.resolve(import.meta.dirname, '../..')

// Caminho calculado some das regras de import, então não pode existir no código das partes.
const computedPaths = [
  'ImportExpression:not([source.type="Literal"], [source.type="TemplateLiteral"][source.expressions.length=0])',
  'CallExpression[callee.name="require"]:not([arguments.0.type="Literal"], [arguments.0.type="TemplateLiteral"][arguments.0.expressions.length=0])',
  'ImportSpecifier[imported.name="createRequire"]',
  'MemberExpression[property.name="createRequire"]',
  'Property[key.name="createRequire"]',
].map((selector) => ({ selector, message: 'Importe com um caminho fixo, que os gates consigam ler.' }))

/** O programa TypeScript com todo o código de uma parte, inclusive o que o `include` deixaria de fora. */
function programOf(part) {
  const config = path.join(root, `gates/config/tsconfig.${part}.json`)
  const { options } = ts.getParsedCommandLineOfConfigFile(config, {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic({ messageText }) {
      throw new Error(ts.flattenDiagnosticMessageText(messageText, '\n'))
    },
  })
  const files = listSources(root, `${part}/src`).map((file) => path.join(root, file))
  return ts.createProgram(files, options)
}

/** A G5 usa os tipos, então o lint do código de cada parte recebe o programa dela. */
function sourceOf(part) {
  return {
    files: [`${part}/src/**`],
    languageOptions: { parserOptions: { programs: [programOf(part)] } },
    rules: { 'no-restricted-syntax': ['error', ...computedPaths], 'gates/no-indirect-require': 'error' },
  }
}

const ownRules = {
  'no-env-outside-config': noEnvOutsideConfig,
  'no-indirect-require': noIndirectRequire,
  'no-jsdoc-any': noJsdocAny,
  'no-network-outside-api': noNetworkOutsideApi,
}

export default [
  // O ESLint ignora todo `node_modules`, e o que está dentro de src/ é código do projeto.
  { ignores: ['api/dist/**', 'web/dist/**', '!api/src/**/node_modules/', '!web/src/**/node_modules/'] },
  { plugins: { gates: { rules: ownRules } } },
  { files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Comentário não liga nem desliga regra, e o que tentar fazer isso vira aviso.
    linterOptions: { noInlineConfig: true },
    rules: {
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { args: 'all', argsIgnorePattern: '^_' }],
    },
  },
  // Nome não declarado em JavaScript já é erro da checagem de tipos.
  { files: ['**/*.{js,jsx,mjs,cjs}'], rules: { 'no-undef': 'off', 'gates/no-jsdoc-any': 'error' } },
  sourceOf('api'),
  sourceOf('web'),
  {
    files: ['api/src/**', 'web/src/**'],
    ignores: ['api/src/config/**', 'web/src/config/**'],
    rules: { 'gates/no-env-outside-config': 'error' },
  },
  { files: ['web/src/**'], ignores: ['web/src/api/**'], rules: { 'gates/no-network-outside-api': 'error' } },
]

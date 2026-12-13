import js from '@eslint/js'
import path from 'node:path'
import tseslint from 'typescript-eslint'
import noEnvOutsideConfig from './no-env-outside-config.mjs'

const root = path.resolve(import.meta.dirname, '../..')

// Caminho calculado some das regras de import, então não pode existir no código das partes.
const computedPaths = [
  'ImportExpression:not([source.type="Literal"], [source.type="TemplateLiteral"][source.expressions.length=0])',
  'CallExpression[callee.name="require"]:not([arguments.0.type="Literal"], [arguments.0.type="TemplateLiteral"][arguments.0.expressions.length=0])',
  'ImportSpecifier[imported.name="createRequire"]',
  'MemberExpression[property.name="createRequire"]',
  'Property[key.name="createRequire"]',
].map((selector) => ({ selector, message: 'Importe com um caminho fixo, que os gates consigam ler.' }))

/** A G5 usa os tipos, então cada parte aponta o projeto TypeScript que contém o código dela. */
function sourceOf(part) {
  return {
    files: [`${part}/src/**`],
    languageOptions: {
      parserOptions: { project: `gates/config/tsconfig.${part}.json`, tsconfigRootDir: root },
    },
    rules: { 'no-restricted-syntax': ['error', ...computedPaths] },
  }
}

export default [
  { ignores: ['api/dist/**', 'web/dist/**'] },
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
  { files: ['**/*.{js,jsx,mjs,cjs}'], rules: { 'no-undef': 'off' } },
  sourceOf('api'),
  sourceOf('web'),
  {
    files: ['api/src/**', 'web/src/**'],
    ignores: ['api/src/config/**', 'web/src/config/**'],
    plugins: { gates: { rules: { 'no-env-outside-config': noEnvOutsideConfig } } },
    rules: { 'gates/no-env-outside-config': 'error' },
  },
]

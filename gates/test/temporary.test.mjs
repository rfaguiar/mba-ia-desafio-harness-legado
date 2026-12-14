import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { createProject, json, SCRIPTS } from './project.mjs'

// No macOS, a pasta temporária do sistema é um atalho.
test('dá o mesmo resultado quando a pasta temporária é um atalho', (t) => {
  const project = createProject({
    'api/package.json': json({
      ...{ name: 'api', private: true, scripts: SCRIPTS, devDependencies: { vitest: '*' } },
      ...{ optionalDependencies: { zod: '*' }, peerDependencies: { cors: '*' } },
    }),
    'api/tsconfig.json': json({ compilerOptions: { module: 'esnext', moduleResolution: 'bundler', strict: true, skipLibCheck: true, paths: { '@/*': ['./src/*'] } } }),
    'api/src/main.ts': "import { valida } from '@/valida'\nvalida()\n",
    'api/src/valida.ts': "import { z } from 'zod'\nexport const valida = () => z\n",
    'api/vitest.integration.config.mts': "export default { test: { include: ['test/**/*.test.ts'] } }\n",
    'web/package.json': json({ name: 'web', private: true, type: 'module', scripts: { dev: 'vite' }, devDependencies: { vite: '*', '@vitejs/plugin-react': '*' } }),
    'web/index.html': '<script type="module" src="/src/main.tsx"></script>\n',
    'temporaria/.manter': '',
  })
  t.after(project.remove)
  const shortcut = path.join(project.root, 'atalho')
  fs.symlinkSync(path.join(project.root, 'temporaria'), shortcut)

  const { list, output } = project.gatesWith({ TMPDIR: shortcut })

  assert.deepEqual(list, ['G10 api/package.json cors'], output)
  // As outras pastas são caches das ferramentas, que elas reaproveitam.
  assert.deepEqual(fs.readdirSync(shortcut).filter((name) => name.startsWith('balcao-')), [])
})

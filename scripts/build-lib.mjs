import { build } from 'vite'
import { writeFile, cp } from 'node:fs/promises'
import vue from '@vitejs/plugin-vue'

// 独立构建不覆盖站点 dist，不把 Vue、页面、模拟数据或请求层打入组件。
await build({
  configFile: false,
  plugins: [vue()],
  build: {
    outDir: 'lib',
    lib: {
      entry: 'src/index.js',
      formats: ['es'],
      fileName: () => 'index.js',
      cssFileName: 'style',
    },
    rollupOptions: { external: ['vue'] },
  },
})
const manifest = {
  name: '@niebin_develop/flownode-vue3',
  version: '2.1.0',
  license: 'MIT',
  description: 'FlowNode · Vue 3 SVG 流程进度图，支持五种布局、多分支和历史轮次',
  repository: { type: 'git', url: 'git+https://github.com/niebinDevelop/flownode-vue3.git' },
  bugs: { url: 'https://github.com/niebinDevelop/flownode-vue3/issues' },
  homepage: 'https://niebindevelop.github.io/flownode-vue3/',
  keywords: ['vue3', 'workflow', 'svg', 'progress'],
  type: 'module',
  types: './index.d.ts',
  exports: { '.': { types: './index.d.ts', import: './index.js' }, './examples/*.json': './examples/*.json', './style.css': './style.css' },
  peerDependencies: { vue: '^3.5.13' },
  sideEffects: ['*.css'],
}
await writeFile('lib/package.json', JSON.stringify(manifest, null, 2) + '\n')

// 随包提供可直接运行的示例及授权声明。
for (const file of ['README.md', 'LICENSE', 'examples', 'index.d.ts', 'CHANGELOG.md']) await cp(file, 'lib/' + file, { recursive: true })

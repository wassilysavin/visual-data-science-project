import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

const { output } = await build({
  configFile: false,
  plugins: [react(), tailwind()],
  base: './',
  build: {
    write: false,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 100000,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const code = output.find(asset => asset.type === 'chunk' && asset.isEntry).code
const styles = output.find(asset => asset.fileName.endsWith('.css')).source
const icon = 'data:image/svg+xml;base64,' + (await readFile('public/mark.svg')).toString('base64')
const html = (await readFile('index.html', 'utf8'))
  .replace('<script type="module" src="/src/main.tsx"></script>', () =>
    '<script type="module">' + code.replaceAll('</script', '<\\/script') + '</script>')
  .replace('</head>', () => '<style>' + styles + '</style></head>')
  .replaceAll('./mark.svg', icon)
await mkdir('outputs', { recursive: true })
await writeFile('outputs/VisualDecisions.html', html)

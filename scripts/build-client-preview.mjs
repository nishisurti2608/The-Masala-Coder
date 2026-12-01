// In-store menu: publish only menu presentation and category/search interactions.
import { readFile, writeFile, copyFile, mkdtemp, mkdir, rm } from 'node:fs/promises'
import { resolve, join, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { readMenuSnapshot } from './menu-snapshot.mjs'

const output = resolve('client-menu-preview/dist')
await mkdir(output, { recursive: true })
await mkdir('node_modules/.tmp', { recursive: true })
const temporary = await mkdtemp(resolve('node_modules/.tmp/tmc-preview-'))
try {
  const modules = ['PublicPreview', 'menuPresentation', 'menuChoices']
  const plain = ['menuPresentation', 'menuChoices']
  for (const name of modules) {
    const source = await readFile(`src/${name}.${plain.includes(name) ? 'ts' : 'tsx'}`, 'utf8')
    const result = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText
      .replace(/from (['"])\.\/([A-Za-z]+)(?:\.ts)?\1/g, "from './$2.mjs'")
      .replace(/import ['"]\.\/[^'"]+\.css['"];?\n/g, '')
    await writeFile(join(temporary, `${name}.mjs`), result)
  }
  const { PublicPreview } = await import(pathToFileURL(join(temporary, 'PublicPreview.mjs')))
  const items = await readMenuSnapshot()
  if (items.length !== 46 || items.find(item => item.id === 'garlic-chutney')?.price !== 1 || items.find(item => item.id === 'spicy-dip')?.price !== 1.49 || items.find(item => item.id === 'cheddar-cheese-slice')?.price !== 0.99 || items.some(item => item.id === 'chinese-bhel')) throw new Error('Menu does not match owner-approved corrections')
  const markup = renderToString(createElement(PublicPreview, { items }))
  const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="description" content="Browse the TMC restaurant menu, food photos and prices by category."><title>TMC | Menu</title><link rel="icon" href="/images/tmc-logo.webp"><link rel="stylesheet" href="/styles.css"><script src="/menu.js" type="module"></script></head><body><div id="preview-root">${markup}</div><script id="menu-data" type="application/json">${JSON.stringify(items).replaceAll('<', '\\u003c')}</script></body></html>`
  if (/sk_test_|whsec_|mongodb\+srv:|\/api\/|#kitchen|#payment/.test(html)) throw new Error('Public preview boundary failed')
  await writeFile(`${output}/index.html`, html)
  await writeFile(`${output}/styles.css`, await readFile('src/PublicPreview.css', 'utf8'))
  const { menuPhoto } = await import(pathToFileURL(join(temporary, 'menuPresentation.mjs')))
  const photos = new Set([...items.map(item => menuPhoto(item)), '/images/tmc-logo.webp'])
  for (const photo of photos) {
    await mkdir(dirname(`${output}${photo}`), { recursive: true })
    await copyFile(`public${photo}`, `${output}${photo}`)
  }
  await build({ configFile: false, define: { 'process.env.NODE_ENV': JSON.stringify('production') }, plugins: [react()], publicDir: false, build: { outDir: output, emptyOutDir: false, lib: { entry: resolve('src/publicPreviewClient.tsx'), formats: ['es'], fileName: () => 'menu.js' }, minify: true } })
  const browser = await readFile(`${output}/menu.js`, 'utf8')
  if (/\/api\/|sk_test_|whsec_|mongodb\+srv:|#kitchen|#payment|STRIPE_SECRET|MONGODB_URI|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(browser)) throw new Error('Public browser bundle contains server/network code')
  await rm(`${output}/cart.js`, { force: true })
  console.log(`Built isolated public preview with ${items.length} menu items, category browsing and owner photos.`)
} finally {
  await rm(temporary, { recursive: true, force: true })
}

// FR-005/010/012: publish only storefront presentation and browser-local selections.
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
  const modules = ['PublicPreview', 'Icon', 'HomePage', 'AboutPage', 'menuPresentation', 'StorefrontHeader', 'CategoryIcon', 'Testimonials', 'heroSlider', 'MenuQuantity', 'CartLine', 'MenuSuggestions', 'menuAddons', 'menuChoices', 'previewCart']
  const plain = ['menuPresentation', 'heroSlider', 'menuAddons', 'menuChoices', 'previewCart']
  for (const name of modules) {
    const source = await readFile(`src/${name}.${plain.includes(name) ? 'ts' : 'tsx'}`, 'utf8')
    const result = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText
      .replace(/from (['"])\.\/([A-Za-z]+)(?:\.ts)?\1/g, "from './$2.mjs'")
      .replace(/import ['"]\.\/[^'"]+\.css['"];?\n/g, '')
    await writeFile(join(temporary, `${name}.mjs`), result)
  }
  const { PublicPreview } = await import(pathToFileURL(join(temporary, 'PublicPreview.mjs')))
  const items = await readMenuSnapshot()
  if (items.length !== 44 || items.find(item => item.id === 'garlic-chutney')?.price !== 1.49 || items.some(item => item.id === 'chinese-bhel')) throw new Error('Menu does not match owner-approved corrections')
  const markup = renderToString(createElement(PublicPreview, { items }))
  const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="description" content="Explore TMC, our food menu and delivery options in Mississauga."><title>TMC | Home</title><link rel="icon" href="/images/tmc-logo.webp"><link rel="stylesheet" href="/styles.css"><script src="/menu.js" type="module"></script></head><body><div id="preview-root">${markup}</div><script id="menu-data" type="application/json">${JSON.stringify(items).replaceAll('<', '\\u003c')}</script></body></html>`
  if (/sk_test_|whsec_|mongodb\+srv:|\/api\/|#kitchen|#payment/.test(html)) throw new Error('Public preview boundary failed')
  await writeFile(`${output}/index.html`, html)
  await writeFile(`${output}/styles.css`, `${await readFile('src/index.css', 'utf8')}\n${await readFile('src/App.css', 'utf8')}\n${await readFile('src/AboutPage.css', 'utf8')}\n[hidden]{display:none!important}.item-title-row h2{font-size:19px;line-height:1.35;letter-spacing:0}.preview-tracking{padding-block:48px;min-height:350px}.preview-tracking p,.preview-cart-note{font-size:14px;line-height:1.8}.site-footer p{font-size:12px;color:#696961}`)
  const { menuPhoto } = await import(pathToFileURL(join(temporary, 'menuPresentation.mjs')))
  const photos = new Set([...items.map(item => menuPhoto(item)), '/images/tmc-logo.webp', ...['doordash', 'uber-eats', 'skip'].map(name => `/images/delivery/${name}.png`), ...['snacks', 'burgers', 'indo-chinese', 'combos', 'drinks', 'extras'].map(name => `/images/categories/${name}.svg`)])
  for (const photo of photos) {
    await mkdir(dirname(`${output}${photo}`), { recursive: true })
    await copyFile(`public${photo}`, `${output}${photo}`)
  }
  await build({ configFile: false, define: { 'process.env.NODE_ENV': JSON.stringify('production') }, plugins: [react()], publicDir: false, build: { outDir: output, emptyOutDir: false, lib: { entry: resolve('src/publicPreviewClient.tsx'), formats: ['es'], fileName: () => 'menu.js' }, minify: true } })
  const browser = await readFile(`${output}/menu.js`, 'utf8')
  if (/\/api\/|sk_test_|whsec_|mongodb\+srv:|#kitchen|#payment|STRIPE_SECRET|MONGODB_URI|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(browser)) throw new Error('Public browser bundle contains server/network code')
  await rm(`${output}/cart.js`, { force: true })
  console.log(`Built isolated public preview with ${items.length} menu items, current choices and owner photos.`)
} finally {
  await rm(temporary, { recursive: true, force: true })
}

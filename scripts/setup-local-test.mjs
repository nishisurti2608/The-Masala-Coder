import { readFile, writeFile, chmod } from 'node:fs/promises'
import { secret } from './secret-prompt.mjs'

const path = new URL('../.dev.vars', import.meta.url)
let content = await readFile(path, 'utf8').catch(error => { if (error.code === 'ENOENT') return ''; throw error })
const has = key => new RegExp(`^${key}=`, 'm').test(content)
const set = (key, value) => {
  const line = `${key}=${JSON.stringify(value)}`
  content = has(key) ? content.replace(new RegExp(`^${key}=.*$`, 'm'), line) : `${content.trimEnd()}\n${line}\n`
}
if (!has('LOCAL_TEST_ENABLED')) set('LOCAL_TEST_ENABLED', 'true')
for (const key of ['STRIPE_TEST_SECRET_KEY', 'STRIPE_TEST_WEBHOOK_SECRET']) if (!has(key)) set(key, '')

if (process.argv.includes('--stripe')) {
  console.log('Paste only a Stripe SANDBOX secret key. Input is hidden and never printed.')
  const key = (await secret('Sandbox secret key (sk_test_...): ')).trim()
  if (!/^sk_test_[A-Za-z0-9]+$/.test(key)) throw new Error('A test secret key is required; live/restricted/placeholder keys are rejected.')
  set('STRIPE_TEST_SECRET_KEY', key)
}
await writeFile(path, content.trimStart(), { mode: 0o600 })
await chmod(path, 0o600)
console.log('Local test settings saved in ignored .dev.vars. Run npm run setup:kitchen to create or reset the local kitchen account.')
console.log('Next: npm run stripe:login, then npm run stripe:listen in a second terminal. Restart npm run dev after configuration.')

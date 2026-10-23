import { spawn } from 'node:child_process'
import { readFile, writeFile, chmod } from 'node:fs/promises'

// Stripe CLI is official tooling. Keep webhook secrets out of terminal logs and source control.
const settings = await readFile(new URL('../.dev.vars', import.meta.url), 'utf8')
const keyLine = /^STRIPE_TEST_SECRET_KEY=(.*)$/m.exec(settings)?.[1]?.trim()
let sandboxKey = ''
try { sandboxKey = JSON.parse(keyLine ?? '""') } catch { sandboxKey = keyLine ?? '' }
if (!/^sk_test_[A-Za-z0-9]+$/.test(sandboxKey)) throw new Error('Run npm run setup:stripe first. A sandbox secret key is required.')
const child = spawn('npx', ['--yes', '@stripe/cli', 'listen', '--events', 'checkout.session.completed', '--forward-to', 'http://127.0.0.1:5174/api/stripe/webhook'], { stdio: ['inherit', 'pipe', 'pipe'], env: { ...process.env, STRIPE_API_KEY: sandboxKey } })
let saving = Promise.resolve()
function pipe(stream) {
  let pending = ''
  stream.setEncoding('utf8')
  stream.on('data', chunk => {
    pending += chunk
    const lines = pending.split('\n')
    pending = lines.pop()
    for (const line of lines) {
      const secret = /whsec_[A-Za-z0-9]+/.exec(line)?.[0]
      if (secret) saving = saving.then(async () => {
        const path = new URL('../.dev.vars', import.meta.url)
        const source = await readFile(path, 'utf8')
        const value = `STRIPE_TEST_WEBHOOK_SECRET=${JSON.stringify(secret)}`
        const changed = /^STRIPE_TEST_WEBHOOK_SECRET=/m.test(source) ? source.replace(/^STRIPE_TEST_WEBHOOK_SECRET=.*$/m, value) : `${source}\n${value}\n`
        await writeFile(path, changed, { mode: 0o600 }); await chmod(path, 0o600)
        console.log('Stripe webhook signing secret saved locally. Restart the dev server; leave this listener running.')
      }).catch(() => console.error('Could not save webhook secret. Run npm run setup:test first.'))
      console.log(line.replace(/whsec_[A-Za-z0-9]+/g, '[saved locally]'))
    }
  })
  stream.on('end', () => { if (pending) console.log(pending.replace(/whsec_[A-Za-z0-9]+/g, '[redacted]')) })
}
pipe(child.stdout); pipe(child.stderr)
child.on('error', () => console.error('Stripe CLI could not start. Run npm run stripe:login in your own terminal.'))
child.on('exit', async code => { await saving; process.exitCode = code ?? 1 })
process.on('SIGINT', () => child.kill('SIGINT'))

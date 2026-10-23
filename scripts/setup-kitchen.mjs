import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { passwordHash, validUsername } from '../worker/password.ts'
import { localSettings } from './local-settings.mjs'
import { connectMongo } from '../worker/mongoStore.ts'
import { secret } from './secret-prompt.mjs'

const root = dirname(fileURLToPath(new URL('../package.json', import.meta.url)))
const run = args => {
  const result = spawnSync(process.execPath, [join(root, 'node_modules/wrangler/bin/wrangler.js'), ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } })
  // Never print command output: the SQL file contains a password hash.
  if (result.status !== 0) throw new Error('Local database setup failed. Run npm run db:migrate:local, then retry. No remote database was used.')
}
let directory
try {
  if (!process.stdin.isTTY) throw new Error('Run npm run setup:kitchen in your own interactive project terminal.')
  const settings = await localSettings()
  if (!['mongodb', 'd1'].includes(settings.STORAGE_PROVIDER ?? 'mongodb')) throw new Error('Storage configuration is invalid. Kitchen setup stopped.')
  if (settings.STORAGE_MIGRATION === 'freeze') throw new Error('Storage migration is in progress. Wait until cutover before resetting the account.')
  console.log('Create or reset the ONE kitchen account. This signs out existing kitchen sessions. No Stripe settings will change.')
  const username = (await secret('Username [admin]: ', true)).trim().toLowerCase() || 'admin'
  if (!validUsername(username)) throw new Error('Use 3–40 lowercase letters, numbers, dots, underscores or hyphens for the username.')
  const password = await secret('Choose password (5–128 characters; hidden): ')
  const encoded = await passwordHash(password)
  if (await secret('Confirm password (hidden): ') !== password) throw new Error('Passwords did not match. Nothing was changed.')
  if ((settings.STORAGE_PROVIDER ?? 'mongodb') === 'mongodb') {
    const { client, store } = await connectMongo(settings)
    try {
      await store.transaction(async session => {
        await store.collection('admin_credentials').updateOne({ _id: 1 }, { $set: { id: 1, username, password_hash: encoded, password_updated_at: new Date().toISOString(), credential_version: crypto.randomUUID() } }, { session, upsert: true })
        for (const name of ['admin_sessions','dashboard_heartbeats','kitchen_login_attempts']) await store.collection(name).deleteMany({}, { session })
      })
    } finally { await client.close() }
  } else {
    run(['d1', 'migrations', 'apply', 'tmc-pickup-ordering', '--local'])
    directory = await mkdtemp(join(tmpdir(), 'tmc-kitchen-'))
    const sqlPath = join(directory, 'account.sql')
    // Every interpolated value is strictly validated, encoded, or generated; plaintext never reaches SQL or disk.
    const version = crypto.randomUUID()
    await writeFile(sqlPath, `INSERT INTO admin_credentials (id,username,password_hash,password_updated_at,credential_version)
  VALUES (1,'${username}','${encoded}','${new Date().toISOString()}','${version}')
  ON CONFLICT(id) DO UPDATE SET username=excluded.username,password_hash=excluded.password_hash,password_updated_at=excluded.password_updated_at,credential_version=excluded.credential_version;
  DELETE FROM admin_sessions;
  DELETE FROM dashboard_heartbeats;
  DELETE FROM kitchen_login_attempts;`, { mode: 0o600 })
    run(['d1', 'execute', 'tmc-pickup-ordering', '--local', '--file', sqlPath])
  }
  console.log(`Kitchen account saved. Username: ${username}. Password was not saved to a text file.`)
  console.log('Open http://127.0.0.1:5174/#kitchen and sign in. The old access-code file no longer grants access.')
} catch (error) {
  console.error(error instanceof Error && /^(Run |Storage migration|Use |Choose |Passwords |Local database|Cancelled)/.test(error.message) ? error.message : 'Kitchen setup failed safely. Check your database connection and retry.')
  process.exitCode = 1
} finally {
  if (directory) await rm(directory, { recursive: true, force: true })
}

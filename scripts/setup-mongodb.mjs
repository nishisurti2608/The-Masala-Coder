import { readFile, writeFile, rename, rm } from 'node:fs/promises'
import { MongoClient } from 'mongodb'
import { secret } from './secret-prompt.mjs'
import { mongoDatabase, readLocalMongo, validateMongoUri } from './mongodb-config.mjs'

const path = new URL('../.dev.vars', import.meta.url)
const temporary = new URL('../.dev.vars.mongodb.tmp', import.meta.url)
let client
try {
  const checkOnly = process.argv.includes('--check')
  let uri
  if (checkOnly) uri = readLocalMongo(await readFile(path, 'utf8'))
  else {
    console.log('Connect your Atlas FREE cluster for TMC sandbox testing. Input is hidden; never paste credentials into chat.')
    uri = (await secret('Atlas driver connection string (hidden): ')).trim()
    if (uri.includes('<db_password>')) {
      const password = await secret('Atlas DATABASE USER password (hidden): ')
      if (!password) throw new Error('A database user password is required.')
      uri = uri.replace('<db_password>', encodeURIComponent(password))
    }
    uri = validateMongoUri(uri)
  }
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, maxPoolSize: 2, minPoolSize: 0, appName: 'tmc-sandbox-setup' })
  await client.connect()
  await client.db(mongoDatabase).command({ ping: 1 })
  if (!checkOnly) {
    let content = await readFile(path, 'utf8').catch(error => { if (error.code === 'ENOENT') return ''; throw error })
    for (const [key, value] of [['MONGODB_URI', uri], ['MONGODB_DATABASE', mongoDatabase]]) {
      const line = `${key}=${JSON.stringify(value)}`
      content = new RegExp(`^${key}=`, 'm').test(content) ? content.replace(new RegExp(`^${key}=.*$`, 'm'), () => line) : `${content.trimEnd()}\n${line}\n`
    }
    await writeFile(temporary, content.trimStart(), { mode: 0o600 })
    await rename(temporary, path)
    console.log('MongoDB connection verified. Credentials saved only in ignored .dev.vars.')
  } else console.log('MongoDB connection verified.')
  console.log('Database: tmc_sandbox. This check does not migrate records or switch the app away from D1.')
} catch (error) {
  // Driver errors can contain hostnames, usernames or URIs: never echo them.
  const safe = error instanceof Error && !error.name.startsWith('Mongo') && /^(Use |An authenticated |Unsupported |A database |Run npm |MongoDB settings|Run this setup)/.test(error.message)
  console.error(safe ? error.message : 'MongoDB could not be verified. Check your database user password and Atlas Network Access (allow this computer’s current IP), then retry. Existing app data and Stripe settings were not changed.')
  process.exitCode = 1
} finally {
  if (client) await client.close().catch(() => {})
  await rm(temporary, { force: true }).catch(() => {})
}

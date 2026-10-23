export const mongoDatabase = 'tmc_sandbox'
export function validateMongoUri(value) {
  if (typeof value !== 'string' || value.length > 4096 || /[<>\r\n]/.test(value)) throw new Error('Use the Atlas driver connection string with the database password filled in.')
  let url
  try { url = new URL(value) } catch { throw new Error('Use a valid Atlas driver connection string.') }
  if (url.protocol !== 'mongodb+srv:' || !url.hostname.endsWith('.mongodb.net') || !url.username || !url.password || url.hash) throw new Error('An authenticated mongodb+srv Atlas connection string is required.')
  const allowed = new Set(['retrywrites', 'w', 'appname', 'readpreference', 'authsource', 'authmechanism'])
  for (const key of url.searchParams.keys()) if (!allowed.has(key.toLowerCase())) throw new Error('Unsupported connection option. Use the default Atlas driver string without custom TLS options.')
  return value
}
export function readLocalMongo(content) {
  const line = /^MONGODB_URI=(.*)$/m.exec(content)?.[1]
  if (!line) throw new Error('Run npm run setup:mongodb first.')
  try { return validateMongoUri(JSON.parse(line)) } catch { throw new Error('MongoDB settings are invalid. Run npm run setup:mongodb again.') }
}

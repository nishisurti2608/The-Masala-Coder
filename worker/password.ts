// Local shared-account credentials. Review work factor and CPU budget before public release.
const iterations = 100000
const hex = (bytes: Uint8Array) => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
export const validUsername = (value: string) => /^[a-z0-9._-]{3,40}$/.test(value)
export const validPassword = (value: string) => value.length >= 5 && value.length <= 128
async function derive(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256)))
}
export async function passwordHash(password: string): Promise<string> {
  if (!validPassword(password)) throw new Error('Choose a password of 5–128 characters.')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2-sha256$${iterations}$${hex(salt)}$${await derive(password, salt)}`
}
export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  if (!validPassword(password) || !/^pbkdf2-sha256\$100000\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(encoded)) return false
  const [, , salt, expected] = encoded.split('$')
  const actual = await derive(password, Uint8Array.from(salt.match(/../g)!, byte => parseInt(byte, 16)))
  let difference = 0
  for (let i = 0; i < actual.length; i++) difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i)
  return difference === 0
}

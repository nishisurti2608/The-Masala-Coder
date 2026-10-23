import { readFile, writeFile, rename } from 'node:fs/promises'
const path = new URL('../.dev.vars', import.meta.url)
export async function localSettings() {
  const text = await readFile(path, 'utf8')
  return Object.fromEntries(text.split('\n').flatMap(line => {
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line)
    if (!match) return []
    try { return [[match[1], JSON.parse(match[2])]] } catch { return [] }
  }))
}
export async function updateLocalSettings(changes) {
  let text = await readFile(path, 'utf8')
  for (const [key, value] of Object.entries(changes)) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(key)) throw new Error('Invalid setting name')
    const line = `${key}=${JSON.stringify(value)}`
    text = new RegExp(`^${key}=`, 'm').test(text) ? text.replace(new RegExp(`^${key}=.*$`, 'm'), () => line) : `${text.trimEnd()}\n${line}\n`
  }
  const temporary = new URL(`../.dev.vars.${process.pid}.tmp`, import.meta.url)
  await writeFile(temporary, text, { mode: 0o600 })
  await rename(temporary, path)
}

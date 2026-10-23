import assert from 'node:assert/strict'
import test from 'node:test'
import { passwordHash, verifyPassword, validUsername } from '../worker/password.ts'

test('NFR-003: passwords use fresh salts and a bounded work factor, rejecting wrong and malformed credentials', async () => {
  const password = 'Synthetic test password 2026!'
  const first = await passwordHash(password)
  assert.notEqual(first, await passwordHash(password))
  assert.ok(!first.includes(password))
  assert.equal(await verifyPassword(password, first), true)
  assert.equal(await verifyPassword('Different synthetic password!', first), false)
  for (const encoded of ['', 'a'.repeat(64), first.replace('100000', '999999999'), first + 'x']) assert.equal(await verifyPassword(password, encoded), false)
  await assert.rejects(passwordHash('four'))
  const minimum = await passwordHash('test5')
  assert.equal(await verifyPassword('test5', minimum), true)
  assert.equal(await verifyPassword('four', minimum), false)
  assert.equal(await verifyPassword('x'.repeat(129), first), false)
  assert.equal(validUsername('admin'), true)
  assert.equal(validUsername("admin';--"), false)
})

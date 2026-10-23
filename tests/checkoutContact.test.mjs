import assert from 'node:assert/strict'
import test from 'node:test'
import { validateContact } from '../src/checkoutContact.ts'

const contact = { name: 'Test Guest', mobile: '+1 (416) 555-0100', email: 'guest@example.test' }
test('FR-001/002: guest details require a name, mobile, and email without an account', () => {
  assert.deepEqual(validateContact(contact), {})
  assert.deepEqual(Object.keys(validateContact({ name: '  ', mobile: '', email: '' })).sort(), ['email', 'mobile', 'name'])
})
test('FR-002: reject invalid mobile/email and excessive field lengths', () => {
  assert.ok(validateContact({ ...contact, mobile: 'call-me-please' }).mobile)
  assert.ok(validateContact({ ...contact, mobile: '123' }).mobile)
  assert.ok(validateContact({ ...contact, email: 'not-an-email' }).email)
  assert.ok(validateContact({ ...contact, name: 'x'.repeat(101) }).name)
})

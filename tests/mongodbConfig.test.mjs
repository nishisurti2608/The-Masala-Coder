import assert from 'node:assert/strict'
import test from 'node:test'
import { validateMongoUri, readLocalMongo } from '../scripts/mongodb-config.mjs'

test('Atlas setup validates encrypted Atlas credentials and rejects unsafe TLS or non-Atlas connections', () => {
  const uri = 'mongodb+srv://fixture:synthetic-password@example.mongodb.net/?retryWrites=true&w=majority'
  assert.equal(validateMongoUri(uri), uri)
  assert.equal(readLocalMongo(`OTHER="preserved"\nMONGODB_URI=${JSON.stringify(uri)}\n`), uri)
  for (const value of [uri.replace('mongodb+srv:', 'mongodb:'), uri.replace('example.mongodb.net','localhost'), uri.replace('example.mongodb.net','example.mongodb.net.evil.test'), uri.replace('synthetic-password','<db_password>'), uri + '&tls=false', uri + '&tlsAllowInvalidCertificates=true', uri + '&tlsInsecure=true', uri + '\n']) assert.throws(() => validateMongoUri(value))
  assert.throws(() => readLocalMongo(''), /setup:mongodb/)
})

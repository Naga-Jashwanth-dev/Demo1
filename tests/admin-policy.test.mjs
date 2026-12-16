import assert from 'node:assert/strict'
import test from 'node:test'
import { canAccessAdmin } from '../lib/auth/admin-policy.ts'

const adminEmail = 'infinitycoders1@gmail.com'

test('grants administrator access only to the designated account email', () => {
  assert.equal(canAccessAdmin({ email: adminEmail, emailVerified: true }), true)
  assert.equal(canAccessAdmin({ email: ` ${adminEmail.toUpperCase()} `, emailVerified: true }), true)
  assert.equal(canAccessAdmin({ email: adminEmail, emailVerified: false }), false)
  assert.equal(canAccessAdmin({ email: adminEmail }), false)
  assert.equal(canAccessAdmin({ email: 'another@example.com', emailVerified: true, role: 'admin' }), false)
  assert.equal(canAccessAdmin({ email: 'another@example.com' }), false)
  assert.equal(canAccessAdmin(null), false)
  assert.equal(canAccessAdmin(undefined), false)
})

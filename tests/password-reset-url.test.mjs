import assert from 'node:assert/strict'
import test from 'node:test'
import { getPasswordResetRedirectUrl } from '../lib/auth/password-reset-url.ts'

test('redirects local password reset requests to the production app', () => {
  assert.equal(
    getPasswordResetRedirectUrl('http://localhost:3000/login'),
    'https://www.infinitycoders-ai.cv/reset-password',
  )
})

test('redirects localhost subdomains to the production app', () => {
  assert.equal(
    getPasswordResetRedirectUrl('http://dev.localhost:3000/login'),
    'https://www.infinitycoders-ai.cv/reset-password',
  )
})

test('keeps the current origin for deployed app requests', () => {
  assert.equal(
    getPasswordResetRedirectUrl('https://www.infinitycoders-ai.cv/login'),
    'https://www.infinitycoders-ai.cv/reset-password',
  )
})

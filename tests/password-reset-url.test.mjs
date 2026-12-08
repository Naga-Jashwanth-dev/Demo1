import assert from 'node:assert/strict'
import test from 'node:test'
import { getPasswordResetRedirectUrl } from '../lib/auth/password-reset-url.ts'

test('sends reset links to the configured production deployment', () => {
  const previousHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'accounts.example.com'

  try {
    assert.equal(
      getPasswordResetRedirectUrl(),
      'https://accounts.example.com/reset-password',
    )
  } finally {
    if (previousHost === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = previousHost
  }
})

test('falls back to the canonical application domain when deployment host is missing', () => {
  const previousHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL

  try {
    assert.equal(
      getPasswordResetRedirectUrl(),
      'https://www.infinitycoders-ai.cv/reset-password',
    )
  } finally {
    if (previousHost !== undefined) process.env.VERCEL_PROJECT_PRODUCTION_URL = previousHost
  }
})

test('does not derive password reset destinations from untrusted request URLs', () => {
  const previousHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL

  try {
    assert.equal(
      getPasswordResetRedirectUrl('https://unwanted.example/redirect'),
      'https://www.infinitycoders-ai.cv/reset-password',
    )
  } finally {
    if (previousHost !== undefined) process.env.VERCEL_PROJECT_PRODUCTION_URL = previousHost
  }
})

test('rejects non-HTTPS or malformed deployment host configuration', () => {
  const previousHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'http://bad.example.com'

  try {
    assert.equal(
      getPasswordResetRedirectUrl(),
      'https://www.infinitycoders-ai.cv/reset-password',
    )
  } finally {
    if (previousHost === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = previousHost
  }
})

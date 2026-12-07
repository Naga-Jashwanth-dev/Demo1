import assert from 'node:assert/strict'
import test from 'node:test'
import { getPublicGeneratedAppDestination } from '../lib/public-generated-app.ts'

test('allows a canonical Vercel deployment URL for public sharing', () => {
  assert.equal(
    getPublicGeneratedAppDestination('https://studio-abc123.vercel.app'),
    'https://studio-abc123.vercel.app/',
  )
})

test('rejects non-HTTPS and non-Vercel destinations', () => {
  assert.equal(getPublicGeneratedAppDestination('http://studio-abc123.vercel.app'), null)
  assert.equal(getPublicGeneratedAppDestination('https://example.com'), null)
  assert.equal(getPublicGeneratedAppDestination('https://vercel.app.evil.example'), null)
})

test('rejects deployment URLs with credentials, ports, paths, queries, or fragments', () => {
  assert.equal(getPublicGeneratedAppDestination('https://user:secret@studio.vercel.app'), null)
  assert.equal(getPublicGeneratedAppDestination('https://studio.vercel.app:8443'), null)
  assert.equal(getPublicGeneratedAppDestination('https://studio.vercel.app/other'), null)
  assert.equal(getPublicGeneratedAppDestination('https://studio.vercel.app/?x=1'), null)
  assert.equal(getPublicGeneratedAppDestination('https://studio.vercel.app/#section'), null)
})

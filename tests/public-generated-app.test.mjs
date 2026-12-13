import assert from 'node:assert/strict'
import test from 'node:test'
import { getGeneratedAppPreviewOrigin, getPublicGeneratedAppDestination, makeGeneratedProjectPublic, PublicGeneratedAppAccessError } from '../lib/public-generated-app.ts'

test('uses the production Vercel deployment host as an isolated preview origin', () => {
  assert.equal(
    getGeneratedAppPreviewOrigin({ VERCEL_ENV: 'production', VERCEL_URL: 'demo1-abc123-team.vercel.app' }),
    'https://demo1-abc123-team.vercel.app',
  )
  assert.equal(getGeneratedAppPreviewOrigin({ VERCEL_ENV: 'preview', VERCEL_URL: 'demo1-preview.vercel.app' }), null)
  assert.equal(getGeneratedAppPreviewOrigin({ VERCEL_ENV: 'production', VERCEL_URL: 'https://evil.example' }), null)
  assert.equal(getGeneratedAppPreviewOrigin({ VERCEL_ENV: 'production' }), null)
})

test('allows a canonical Vercel deployment URL for legacy public sharing', () => {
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

test('removes deployment protection from the generated project only', async () => {
  let request
  await makeGeneratedProjectPublic({ projectId: 'prj_abc123', teamId: 'team_XYZ789' }, 'server-token', async (url, init) => {
    request = { url: String(url), init }
    return new Response(null, { status: 200 })
  })

  assert.equal(request.url, 'https://api.vercel.com/v9/projects/prj_abc123?teamId=team_XYZ789')
  assert.equal(request.init.method, 'PATCH')
  assert.equal(request.init.headers.Authorization, 'Bearer server-token')
  assert.deepEqual(JSON.parse(request.init.body), { passwordProtection: null, ssoProtection: null })
})

test('rejects invalid project identifiers before sending a Vercel request', async () => {
  let wasCalled = false
  await assert.rejects(
    makeGeneratedProjectPublic({ projectId: 'not-a-project' }, 'server-token', async () => {
      wasCalled = true
      return new Response(null, { status: 200 })
    }),
    /valid Vercel project ID/,
  )
  assert.equal(wasCalled, false)
})

test('reports Vercel permission errors when public access cannot be configured', async () => {
  await assert.rejects(
    makeGeneratedProjectPublic({ projectId: 'prj_abc123' }, 'server-token', async () => new Response(null, { status: 403 })),
    (error) => error instanceof PublicGeneratedAppAccessError && error.status === 403,
  )
})

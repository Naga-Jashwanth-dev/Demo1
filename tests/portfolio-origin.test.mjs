import assert from 'node:assert/strict'
import test from 'node:test'
import { getGeneratedAppShareUrl, getPublicPortfolioOrigin, getPublicPortfolioUrl } from '../lib/portfolio-origin.ts'

test('uses the branded agent domain for requests on either custom domain', () => {
  assert.equal(
    getPublicPortfolioOrigin('https://infinitycoders-ai.cv/api/portfolios', {
      VERCEL_URL: 'demo1-deployment.vercel.app',
    }),
    'https://www.infinitycoders-ai.cv',
  )
})

test('uses the branded agent domain for production deployment URLs', () => {
  assert.equal(
    getPublicPortfolioOrigin('https://demo1-deployment.vercel.app/api/portfolios', {
      VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'demo1.vercel.app',
    }),
    'https://www.infinitycoders-ai.cv',
  )
})

test('always uses the public branded origin instead of deployment or forwarded hosts', () => {
  assert.equal(
    getPublicPortfolioOrigin('https://demo1-git-feature.vercel.app/api/portfolios', {
      VERCEL_ENV: 'preview',
      VERCEL_URL: 'demo1-git-feature.vercel.app',
      VERCEL_PROJECT_PRODUCTION_URL: 'demo1.vercel.app',
    }),
    'https://www.infinitycoders-ai.cv',
  )
})

test('generates a stable public portfolio URL from any deployed network origin', () => {
  assert.equal(
    getPublicPortfolioUrl('candidate-123', 'https://demo1-git-feature.vercel.app/api/portfolios', {
      VERCEL_ENV: 'preview',
      VERCEL_URL: 'demo1-git-feature.vercel.app',
    }),
    'https://www.infinitycoders-ai.cv/candidate-123',
  )
})

test('generates production portfolio links on the branded HTTPS domain', () => {
  assert.equal(
    getPublicPortfolioUrl('candidate-123', 'https://demo1.vercel.app/api/portfolios', {
      VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'demo1.vercel.app',
    }),
    'https://www.infinitycoders-ai.cv/candidate-123',
  )
})

test('creates generated app share links on the existing public app domain', () => {
  assert.equal(
    getGeneratedAppShareUrl('b6639d2a-7d23-49bb-9e02-054c2834a2c9'),
    'https://www.infinitycoders-ai.cv/apps/b6639d2a-7d23-49bb-9e02-054c2834a2c9',
  )
})

test('does not publish local portfolio links', () => {
  assert.equal(getPublicPortfolioOrigin('http://localhost:3000/api/portfolios'), null)
  assert.equal(getPublicPortfolioUrl('candidate-123', 'http://localhost:3000/api/portfolios'), null)
})

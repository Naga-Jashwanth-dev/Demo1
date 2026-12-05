import assert from 'node:assert/strict'
import test from 'node:test'
import { getPublicPortfolioOrigin } from '../lib/portfolio-origin.ts'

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

test('keeps preview portfolio links on the preview deployment', () => {
  assert.equal(
    getPublicPortfolioOrigin('https://demo1-git-feature.vercel.app/api/portfolios', {
      VERCEL_ENV: 'preview',
      VERCEL_URL: 'demo1-git-feature.vercel.app',
      VERCEL_PROJECT_PRODUCTION_URL: 'demo1.vercel.app',
    }),
    'https://demo1-git-feature.vercel.app',
  )
})

test('does not publish local portfolio links', () => {
  assert.equal(getPublicPortfolioOrigin('http://localhost:3000/api/portfolios'), null)
})

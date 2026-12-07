import assert from 'node:assert/strict'
import test from 'node:test'
import { createPortfolioPortraitPath, isOwnedPortfolioPortraitPath } from '../lib/portfolio-photo-path.ts'
import { portfolioPortraitMaxBytes, portfolioResumeMaxBytes } from '../lib/portfolio-upload-limits.ts'

test('allows resume and portrait uploads up to 3 MiB', () => {
  assert.equal(portfolioResumeMaxBytes, 3 * 1024 * 1024)
  assert.equal(portfolioPortraitMaxBytes, 3 * 1024 * 1024)
})

test('portrait paths are scoped to the authenticated owner and a safe generated filename', () => {
  const path = createPortfolioPortraitPath('user-1', 'image/jpeg')
  assert.match(path, /^candidate-portraits\/[\da-f]{64}\/[\da-f]{36}\.jpg$/)
  assert.equal(isOwnedPortfolioPortraitPath('user-1', path), true)
  assert.equal(isOwnedPortfolioPortraitPath('user-2', path), false)
  assert.equal(isOwnedPortfolioPortraitPath('user-1', `${path}/../../other`), false)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { createPortfolioPortraitPath, isOwnedPortfolioPortraitPath } from '../lib/portfolio-photo-path.ts'
import { getPortfolioPortraitMimeType, isSupportedPortfolioPortraitFile, portfolioPortraitMaxBytes, portfolioPortraitSourceMaxBytes, portfolioResumeMaxBytes } from '../lib/portfolio-upload-limits.ts'

test('allows resume and portrait uploads up to 3 MiB', () => {
  assert.equal(portfolioResumeMaxBytes, 3 * 1024 * 1024)
  assert.equal(portfolioPortraitMaxBytes, 3 * 1024 * 1024)
})

test('accepts supported mobile photos with a missing MIME type and enforces the source-size cap', () => {
  assert.equal(portfolioPortraitSourceMaxBytes, 15 * 1024 * 1024)
  assert.equal(isSupportedPortfolioPortraitFile({ name: 'camera-photo.jpg', type: '', size: 5 * 1024 * 1024 }), true)
  assert.equal(isSupportedPortfolioPortraitFile({ name: 'camera-photo', type: 'image/png', size: 2 * 1024 * 1024 }), true)
  assert.equal(isSupportedPortfolioPortraitFile({ name: 'camera-photo.heic', type: 'image/heic', size: 2 * 1024 * 1024 }), false)
  assert.equal(isSupportedPortfolioPortraitFile({ name: 'camera-photo.jpg', type: '', size: portfolioPortraitSourceMaxBytes + 1 }), false)
})

test('detects portrait formats from file bytes instead of trusting browser MIME metadata', () => {
  assert.equal(getPortfolioPortraitMimeType(Uint8Array.from([0xff, 0xd8, 0xff, 0x00])), 'image/jpeg')
  assert.equal(getPortfolioPortraitMimeType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png')
  assert.equal(getPortfolioPortraitMimeType(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), 'image/webp')
  assert.equal(getPortfolioPortraitMimeType(Uint8Array.from([0x00, 0x01, 0x02])), null)
})

test('portrait paths are scoped to the authenticated owner and a safe generated filename', () => {
  const path = createPortfolioPortraitPath('user-1', 'image/jpeg')
  assert.match(path, /^candidate-portraits\/[\da-f]{64}\/[\da-f]{36}\.jpg$/)
  assert.equal(isOwnedPortfolioPortraitPath('user-1', path), true)
  assert.equal(isOwnedPortfolioPortraitPath('user-2', path), false)
  assert.equal(isOwnedPortfolioPortraitPath('user-1', `${path}/../../other`), false)
})

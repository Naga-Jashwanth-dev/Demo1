import assert from 'node:assert/strict'
import test from 'node:test'
import { adaptiveTimeoutMs, isLimitedNetwork, resolveNetworkQuality } from '../lib/network-quality.ts'

test('classifies offline before any connection hints', () => {
  assert.equal(resolveNetworkQuality({ online: false, effectiveType: '4g' }), 'offline')
})

test('classifies slow, moderate and fast connections', () => {
  assert.equal(resolveNetworkQuality({ online: true, effectiveType: 'slow-2g' }), 'slow')
  assert.equal(resolveNetworkQuality({ online: true, effectiveType: '2g' }), 'slow')
  assert.equal(resolveNetworkQuality({ online: true, effectiveType: '3g' }), 'moderate')
  assert.equal(resolveNetworkQuality({ online: true, effectiveType: '4g' }), 'fast')
})

test('treats Data Saver and low downlink as slow connections', () => {
  assert.equal(resolveNetworkQuality({ online: true, saveData: true, effectiveType: '4g' }), 'slow')
  assert.equal(resolveNetworkQuality({ online: true, downlink: 0.4 }), 'slow')
  assert.equal(resolveNetworkQuality({ online: true, downlink: 1.4 }), 'fast')
  assert.equal(resolveNetworkQuality({ online: true, downlink: 4 }), 'fast')
})

test('treats browsers without Connection API hints as fast', () => {
  assert.equal(resolveNetworkQuality({ online: true }), 'fast')
  assert.equal(resolveNetworkQuality({}), 'fast')
})

test('extends timeouts only on limited networks', () => {
  assert.equal(adaptiveTimeoutMs(60_000, 95_000, 'fast'), 60_000)
  assert.equal(adaptiveTimeoutMs(60_000, 95_000, 'moderate'), 95_000)
  assert.equal(adaptiveTimeoutMs(60_000, 95_000, 'slow'), 95_000)
  assert.equal(adaptiveTimeoutMs(60_000, 95_000, 'offline'), 60_000)
  assert.equal(isLimitedNetwork('slow'), true)
  assert.equal(isLimitedNetwork('fast'), false)
})

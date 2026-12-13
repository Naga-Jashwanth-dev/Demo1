import assert from 'node:assert/strict'
import test from 'node:test'
import { APP_BUILDER_SYSTEM_PROMPT, buildAppGenerationMessage, getAppGenerationBlocker, getAppGenerationConfigurationError } from '../lib/app-builder-generation.ts'

test('guides unspecified ecommerce requests toward a truthful storefront prototype', () => {
  const message = buildAppGenerationMessage('I want a website like an ecommerce website')

  assert.match(message, /I want a website like an ecommerce website/)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /storefront prototype/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /sample products/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /checkout visibly labeled as a demo/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /Do not pause to request external tools/i)
})

test('reports exactly which server credentials app generation needs', () => {
  assert.match(getAppGenerationConfigurationError({}), /V0_API_KEY and VERCEL_PERSONAL_ACCESS_TOKEN/)
  assert.match(getAppGenerationConfigurationError({ V0_API_KEY: 'configured' }), /VERCEL_PERSONAL_ACCESS_TOKEN/)
  assert.equal(getAppGenerationConfigurationError({ V0_API_KEY: 'configured', VERCEL_TOKEN: 'configured' }), null)
  assert.equal(getAppGenerationConfigurationError({ V0_API_KEY: 'configured', VERCEL_PERSONAL_ACCESS_TOKEN: 'configured' }), null)
})

test('does not treat v0 integration setup actions as a deployable completion', () => {
  const blocker = getAppGenerationBlocker({
    finishReason: 'tool-calls',
    filesStatus: 'ready',
    parts: [{
      type: 'agent-action',
      name: 'get_or_request_integration',
      data: { requestedIntegrations: ['Shopify'] },
    }],
  })

  assert.match(blocker, /Shopify setup/)
  assert.match(blocker, /demo\/prototype/)
})

test('blocks incomplete tool-call pauses and failed file saves', () => {
  assert.match(getAppGenerationBlocker({ finishReason: 'tool-calls', filesStatus: 'ready', parts: [] }), /paused for an external setup/)
  assert.match(getAppGenerationBlocker({ finishReason: 'error', filesStatus: 'failed' }), /could not finish saving/)
  assert.equal(getAppGenerationBlocker({ finishReason: 'stop', filesStatus: 'ready' }), null)
})

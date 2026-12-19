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

test('directs app generation to match each product domain instead of defaulting to a storefront', () => {
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /identify the app's actual domain, audience, primary task, and interaction model/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /Use commerce patterns only when the user explicitly asks/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /Do not add product grids, shopping categories, cart buttons, checkout, or storefront copy to unrelated apps/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /Do not force every app into the same hero-plus-categories-plus-grid structure/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /Unless the user explicitly requests a landing page, marketing site, or storefront, build the actual application interface/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /Put the main working screen, navigation, and core task directly in the first view/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /a game opens into playable game mechanics/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /a finance tool uses transactions and meaningful calculations/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /Never reuse another app’s product imagery, shopping catalog, or visual template/i)
})

test('requires only the v0 API key and does not require Vercel deployment credentials', () => {
  assert.match(getAppGenerationConfigurationError({}), /V0_API_KEY/)
  assert.equal(getAppGenerationConfigurationError({ V0_API_KEY: 'configured' }), null)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /Never deploy the generated app/i)
  assert.match(APP_BUILDER_SYSTEM_PROMPT, /existing domain/i)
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

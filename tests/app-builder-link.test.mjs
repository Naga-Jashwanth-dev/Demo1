import assert from 'node:assert/strict'
import test from 'node:test'
import LZString from 'lz-string'
import { decodeAppLink } from '../lib/app-builder-link.ts'

function makeHash(value) {
  return `#${LZString.compressToEncodedURIComponent(JSON.stringify(value))}`
}

test('decodes generated HTML app links into isolated app payloads', () => {
  const payload = { appName: 'Travel Planner', html: '<!doctype html><html><body>Plan a trip</body></html>' }
  assert.deepEqual(decodeAppLink(makeHash(payload)), { type: 'html', ...payload })
})

test('continues to decode catalog-format app links', () => {
  const spec = { appName: 'Catalog', items: [{ id: '1', title: 'Book', category: 'Books', price: 12, description: 'A book' }] }
  assert.deepEqual(decodeAppLink(makeHash(spec)), { type: 'catalog', spec })
})

test('continues to decode legacy standalone HTML links', () => {
  const html = '<!doctype html><html><body>Legacy app</body></html>'
  assert.deepEqual(decodeAppLink(`#${LZString.compressToEncodedURIComponent(html)}`), { type: 'legacy-html', html })
})

test('rejects missing, malformed, and unsupported app links', () => {
  assert.equal(decodeAppLink(''), null)
  assert.equal(decodeAppLink('#not-a-compressed-payload'), null)
  assert.equal(decodeAppLink(makeHash({ appName: 'Empty' })), null)
  assert.equal(decodeAppLink(makeHash({ appName: 'Too large', html: 'x'.repeat(1_000_001) })), null)
})

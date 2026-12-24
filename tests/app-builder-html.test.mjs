import assert from 'node:assert/strict'
import test from 'node:test'
import {
  APP_HTML_SYSTEM_PROMPT,
  buildAppHtmlPrompt,
  buildPublicAppUrl,
  cleanGeneratedHtml,
  injectAppRuntime,
  isCompleteHtmlDocument,
  prepareGeneratedAppHtml,
  sealGeneratedHtml,
} from '../lib/app-builder-html.ts'
import { decodeAppLink } from '../lib/app-builder-link.ts'

const completeApp = '<!DOCTYPE html><html><head><title>Demo</title></head><body><main>Hello</main><script>console.log("ok")</script></body></html>'

test('covers every app category with professional UI expectations', () => {
  assert.match(APP_HTML_SYSTEM_PROMPT, /ANY product category/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /Social\/community feed/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /Messaging\/chat/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /Music\/podcast audio/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /Video streaming/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /E-commerce\/marketplace/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /SaaS\/analytics dashboard/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /Finance\/banking/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /Games\/puzzles/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /design system with CSS custom properties/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /window\.icStore/)
  assert.match(APP_HTML_SYSTEM_PROMPT, /NEVER use inline event attributes/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /\/script><\/body><\/html>/)
  assert.match(buildAppHtmlPrompt('Build a travel planner'), /Build a travel planner/)
})

test('cleans fenced, prose-wrapped, and JSON-wrapped model output', () => {
  assert.equal(cleanGeneratedHtml(`\`\`\`html\n${completeApp}\n\`\`\``), completeApp)
  assert.equal(cleanGeneratedHtml(`Here you go:\n${completeApp}\nEnjoy!`), completeApp)
  assert.equal(cleanGeneratedHtml(JSON.stringify({ html: completeApp })), completeApp)
  assert.equal(cleanGeneratedHtml(`<!doctype html><html><body>${'x'.repeat(200)}</body></html>`).startsWith('<!doctype html>'), true)
})

test('detects complete documents and seals truncated ones', () => {
  assert.equal(isCompleteHtmlDocument(completeApp), true)
  const truncated = '<!DOCTYPE html><html><head><style>body{color:red}</style></head><body><main>Half built</main><script>const items = [1, 2'
  assert.equal(isCompleteHtmlDocument(truncated), false)
  const sealed = sealGeneratedHtml(truncated)
  assert.match(sealed, /<\/script>\n<\/body>\n<\/html>$/)
  assert.equal(isCompleteHtmlDocument(sealed), true)
})

test('injects the safe runtime and base polish once inside the head', () => {
  const prepared = injectAppRuntime(completeApp)
  assert.equal(prepared.match(/id="ic-safe-runtime"/g)?.length, 1)
  assert.equal(prepared.match(/id="ic-base-polish"/g)?.length, 1)
  assert.ok(prepared.indexOf('ic-safe-runtime') > prepared.indexOf('<head>'))
  assert.ok(prepared.indexOf('ic-safe-runtime') < prepared.indexOf('<title>'))
  assert.equal(injectAppRuntime(prepared), prepared)
})

test('prepares a complete sandbox-safe app document', () => {
  const prepared = prepareGeneratedAppHtml(`\`\`\`html\n${completeApp}\n\`\`\``)
  assert.match(prepared, /^<!DOCTYPE html>/)
  assert.match(prepared, /<\/html>$/)
  assert.match(prepared, /window\.icStore =/)
  assert.equal(isCompleteHtmlDocument(prepared), true)
})

test('keeps the existing public app URL format and round-trips the HTML', () => {
  const html = prepareGeneratedAppHtml(completeApp)
  const url = buildPublicAppUrl(html)
  assert.ok(url.startsWith('https://infinitycoders-ai.cv/p#'))

  const hash = new URL(url).hash
  const decoded = decodeAppLink(hash)
  assert.equal(decoded?.type, 'legacy-html')
  assert.equal(decoded.html, html)
})

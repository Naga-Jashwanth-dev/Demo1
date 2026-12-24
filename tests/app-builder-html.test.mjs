import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import {
  APP_HTML_SYSTEM_PROMPT,
  APP_IMAGE_LIBRARY,
  APP_SAFE_RUNTIME,
  buildAppHtmlPrompt,
  buildPublicAppUrl,
  cleanGeneratedHtml,
  injectAppRuntime,
  isCompleteHtmlDocument,
  normalizeGeneratedAppImages,
  prepareGeneratedAppHtml,
  reMatchGeneratedAppImage,
  resolveAppLibraryImage,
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

test('ships a curated photo library inside the generation prompt', () => {
  assert.ok(APP_IMAGE_LIBRARY.length >= 40)
  for (const image of APP_IMAGE_LIBRARY) {
    assert.ok(image.path.startsWith('/app-builder-images/'))
    assert.ok(image.tags.length > 0)
  }
  assert.match(APP_HTML_SYSTEM_PROMPT, /REAL IMAGES ARE MANDATORY/i)
  assert.match(APP_HTML_SYSTEM_PROMPT, /\/app-builder-images\/product-headphones\.webp/)
  assert.match(APP_HTML_SYSTEM_PROMPT, /\/app-builder-images\/food-pizza\.webp/)
})

test('resolves image hints to real library photos', () => {
  assert.equal(resolveAppLibraryImage('/app-builder-images/food-pizza.webp'), '/app-builder-images/food-pizza.webp')
  assert.equal(resolveAppLibraryImage('https://cdn.example.com/wireless-headphones.jpg'), '/app-builder-images/product-headphones.webp')
  assert.equal(resolveAppLibraryImage('food-sushi'), '/app-builder-images/food-sushi.webp')
  assert.match(resolveAppLibraryImage('user-profile-photo'), /\/app-builder-images\/avatar-[1-6]\.webp$/)
  assert.ok(APP_IMAGE_LIBRARY.some((image) => image.path === resolveAppLibraryImage('something-totally-unknown-xyz')))
})

test('matches every menu dish to its own photo', () => {
  assert.equal(resolveAppLibraryImage('Classic Burger'), '/app-builder-images/food-burger.webp')
  assert.equal(resolveAppLibraryImage('Cheese Fries'), '/app-builder-images/food-fries.webp')
  assert.equal(resolveAppLibraryImage('French Fries'), '/app-builder-images/food-fries.webp')
  assert.equal(resolveAppLibraryImage('Milkshake'), '/app-builder-images/food-milkshake.webp')
  assert.equal(resolveAppLibraryImage('Chocolate Shake'), '/app-builder-images/food-milkshake.webp')
  assert.equal(resolveAppLibraryImage('Onion Rings'), '/app-builder-images/food-onion-rings.webp')
  assert.equal(resolveAppLibraryImage('Caesar Salad'), '/app-builder-images/food-salad.webp')
  assert.equal(resolveAppLibraryImage('Chicken Wings'), '/app-builder-images/food-chicken.webp')
  assert.equal(resolveAppLibraryImage('Margherita Pizza'), '/app-builder-images/food-pizza.webp')
  assert.equal(resolveAppLibraryImage('Chocolate Brownie'), '/app-builder-images/food-dessert.webp')
  assert.match(APP_HTML_SYSTEM_PROMPT, /food-onion-rings\.webp/)
  assert.match(APP_HTML_SYSTEM_PROMPT, /food-milkshake\.webp/)
})

test('corrects a library photo attached to the wrong dish name', () => {
  const html = '<!DOCTYPE html><html><body>'
    + '<img src="/app-builder-images/food-burger.webp" alt="Cheese Fries">'
    + '<img src="/app-builder-images/food-dessert.webp" alt="Milkshake">'
    + '<img src="/app-builder-images/food-pasta.webp" alt="Onion Rings">'
    + '<img src="/app-builder-images/food-burger.webp" alt="Classic Burger">'
    + '</body></html>'
  const normalized = normalizeGeneratedAppImages(html)
  assert.match(normalized, /<img src="\/app-builder-images\/food-fries\.webp" alt="Cheese Fries">/)
  assert.match(normalized, /<img src="\/app-builder-images\/food-milkshake\.webp" alt="Milkshake">/)
  assert.match(normalized, /<img src="\/app-builder-images\/food-onion-rings\.webp" alt="Onion Rings">/)
  assert.match(normalized, /<img src="\/app-builder-images\/food-burger\.webp" alt="Classic Burger">/)
  assert.equal(reMatchGeneratedAppImage('/app-builder-images/food-burger.webp', 'Classic Burger'), '/app-builder-images/food-burger.webp')
  assert.equal(reMatchGeneratedAppImage('/app-builder-images/food-dessert.webp', 'Burger Bliss logo'), '/app-builder-images/food-dessert.webp')
})

test('every library photo is present in the public folder', () => {
  for (const image of APP_IMAGE_LIBRARY) {
    assert.ok(existsSync(`public${image.path}`), `Missing photo file: ${image.path}`)
  }
})

test('rewrites foreign and invented image sources to library photos', () => {
  const html = '<!DOCTYPE html><html><head><style>.hero{background-image:url("https://images.unsplash.com/random.jpg")}</style></head><body><img src="https://cdn.example.com/gaming-keyboard.png" alt="Mechanical keyboard"><img src="/app-builder-images/travel-beach.webp" alt="Beach"><img src="data:image/png;base64,AAA" alt="Dot"></body></html>'
  const normalized = normalizeGeneratedAppImages(html)
  assert.match(normalized, /<img src="\/app-builder-images\/product-keyboard\.webp" alt="Mechanical keyboard">/)
  assert.match(normalized, /<img src="\/app-builder-images\/travel-beach\.webp" alt="Beach">/)
  assert.match(normalized, /src="data:image\/png;base64,AAA"/)
  assert.match(normalized, /background-image:url\("\/app-builder-images\/[a-z0-9-]+\.webp"\)/)
})

test('leaves data-driven template image sources for the runtime matcher', () => {
  const html = '<!DOCTYPE html><html><head><style>.hero{background-image:url("${heroPhoto}")}</style></head><body>'
    + '<img src="${item.image}" alt="${item.name}">'
    + '<img src="/images/${item.image}.jpg" alt="Product">'
    + '<img src="assets/" + name + ".jpg" alt="Product">'
    + '<img src="/images/headphones.jpg" alt="Wireless Over-Ear Headphones">'
    + '</body></html>'
  const normalized = normalizeGeneratedAppImages(html)

  assert.match(normalized, /<img src="\$\{item\.image\}" alt="\$\{item\.name\}">/)
  assert.match(normalized, /<img src="\/images\/\$\{item\.image\}\.jpg" alt="Product">/)
  assert.match(normalized, /<img src="assets\/" \+ name \+ "\.jpg" alt="Product">/)
  assert.match(normalized, /<img src="\/app-builder-images\/product-headphones\.webp" alt="Wireless Over-Ear Headphones">/)
  assert.match(normalized, /background-image:url\("\$\{heroPhoto\}"\)/)
})

test('ships a runtime matcher that maps each rendered photo to its product name', () => {
  const runtime = APP_SAFE_RUNTIME
  assert.match(runtime, /window\.icStore =/)
  assert.match(runtime, /"product-headphones","Wireless over-ear headphones"/)
  assert.match(runtime, /home-desk\.webp/)
  assert.match(runtime, /function resolveImageHint/)
  assert.match(runtime, /MutationObserver/)
  assert.match(runtime, /alt/)
  assert.equal(runtime.match(/<\/script>/g)?.length, 1)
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

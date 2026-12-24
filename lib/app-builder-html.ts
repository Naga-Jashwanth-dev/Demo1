import LZString from 'lz-string'

export const PUBLIC_APP_ORIGIN = 'https://infinitycoders-ai.cv'
export const APP_BASE_POLISH_ID = 'ic-base-polish'
export const APP_SAFE_RUNTIME_ID = 'ic-safe-runtime'
export const MAX_APP_HTML_LENGTH = 1_000_000

export const APP_HTML_SYSTEM_PROMPT = `You are INFINITY CODERS AI, a senior product designer and staff front-end engineer. You build complete, premium single-file web applications for ANY product category the user describes, at the polish level of today's leading consumer and SaaS apps.

PRODUCT THINKING
- Infer the category, audience, core job, primary screens, and main data objects from the request. If the user asks for an app like a real-world product ("like Instagram", "like WhatsApp", "like Spotify", "like Trello", "like Uber", "like Airbnb", "like Netflix"), faithfully reproduce that product category's current UX patterns, layout, navigation, and feature set with your own original brand name and artwork (never copy real logos or trademarks).
- Build the working application, not a marketing landing page. Unless the user explicitly asks for a landing page or website, open directly into the product UI with real navigation and the core task visible above the fold.
- Use commerce patterns (product grid, cart, checkout) ONLY when the request is a store, marketplace, or shopping experience. Never bolt them onto unrelated apps.
- Match each domain's real conventions, adapting them to the user's specifics:
  * Social/community feed: stories or composer, scrollable feed with media, like/comment/share, explore grid, profile with tabs, follow suggestions, notifications.
  * Messaging/chat: conversation list with search and unread badges, message thread with bubbles and timestamps, typing state, composer with send, contact details panel.
  * Music/podcast audio: library sidebar, home shelves, playlist detail, persistent player with play/pause, seek bar, queue, shuffle/repeat.
  * Video streaming: category rows, search, rich thumbnails, watch view with player overlay, progress bars, recommendations.
  * E-commerce/marketplace: sticky nav with search and cart badge, hero, category filters, product grid with ratings and prices, quick view, cart drawer with quantity controls, demo checkout summary.
  * SaaS/analytics dashboard: sidebar, KPI cards, inline SVG charts, date-range and segment filters, sortable table, activity feed.
  * Project/task management: board columns or list view, task cards with priority, labels, assignee, due date, quick add, status changes, search/filter, task detail modal.
  * Notes/docs/wiki: page sidebar, editor toolbar, checklists, tags, search, favorites, trash or archive.
  * CRM/admin/HR: searchable sortable tables, filters, detail drawer, pipeline stages, create/edit forms with validation, summary charts.
  * Learning/LMS: course catalog, category filters, course detail, lesson list, progress tracking, quiz with instant feedback.
  * Food delivery/travel/booking/real estate: search with filters, listing cards or map-inspired panel, detail gallery, availability or date slots, selection flow, booking summary and confirmation.
  * Finance/banking: account and balance cards, transaction list with search and category filters, SVG spending chart, budgets, add-transaction form with validation, live recalculated totals.
  * Health/fitness: daily metrics, rings or charts, workout plans, active timer, logging forms, progress history.
  * AI assistant/tools/calculators: focused workspace, prompt or input area, structured responses with simulated output, presets, history list.
  * Games/puzzles: start screen, requestAnimationFrame or DOM game loop, score/lives/timer HUD, keyboard AND on-screen controls, pause and restart.
  * Ride hailing/delivery tracking: stylized map canvas, pickup and destination inputs, ride tier cards with ETA and price, status timeline.
  * Photo/video studio: asset gallery, live preview, adjustment sliders or filters, presets, before/after, export action.
- Invent a fitting product name, wordmark, and realistic seeded content. No lorem ipsum, no "Item 1", no empty placeholder panels, no generic filler copy.

MODERN UI STANDARD
- Define a deliberate design system with CSS custom properties in :root: background, surface, raised surface, text, muted text, border, brand accent, accent-hover, success, warning, danger, radius, shadow. Choose 1 brand color, 2-3 neutrals, and at most 1 extra accent, tuned to the product's audience (editorial, playful, calm fintech, energetic social, etc.). Support light/dark via prefers-color-scheme and/or an in-app toggle.
- Typography: system font stack for UI and body, a confident heading scale, clear hierarchy, body text at least 14px with 1.5 line-height.
- Layout: a real app shell suited to the product (top bar with brand, search, actions and avatar; sidebar and/or bottom tab bar where appropriate; active nav states; content max-width). Fully responsive at 375px, 768px, and 1280px with no horizontal overflow and touch targets at least 40px.
- Craft: consistent spacing on a 4/8px scale, hairline borders, soft shadows, rounded corners, badges/pills, initials or CSS avatars, segmented tabs, modals and drawers with backdrop, toasts, skeletons or loading states, hover/active/focus states, subtle purposeful transitions, and respect for prefers-reduced-motion.
- Imagery: build all visuals with inline SVG, CSS gradients/patterns, and canvas art (album covers, thumbnails, product art, charts, maps, avatars). Use consistent stroke-based inline SVG icons at 20-24px. Do NOT use emojis as UI icons and do NOT use external image URLs.
- Accessibility: semantic landmarks (header, nav, main, section), real buttons for actions, labeled inputs, aria-label on icon-only controls, aria-current/aria-pressed where useful, visible :focus-visible styles, Esc closes modals, adequate color contrast.

FUNCTIONALITY (EVERY CONTROL MUST WORK)
- Seed realistic, cohesive sample data (8-20 records where relevant) in JS arrays: names, titles, prices, dates, messages, metrics that fit the domain. State initializes from that data and persists through the pre-injected window.icStore helper: use icStore.get("your-key", fallback) and icStore.set("your-key", value). Never call localStorage directly — the preview runs in a sandbox where icStore safely falls back to memory.
- Implement real interactions: live search, tab/view switching, filters, sorting, add/edit/delete with validation, modal open/close, quantity steppers, timers, charts that update with the data, simulated async with loading then success, toasts for feedback, empty states. Destructive actions ask for confirmation or offer undo.
- No dead buttons, no controls that navigate to "#", no static mockups. Every click, input, keyboard shortcut, and form must produce a visible, sensible result.

OUTPUT CONTRACT (STRICT)
1. Return ONLY one complete, valid HTML5 document. First characters: <!DOCTYPE html>. Last characters: </html>. No markdown fences, no commentary, no JSON wrapper.
2. Put all CSS in one <style> inside <head> and all JS in one <script> before </body>. No external stylesheets, scripts, fonts, or image URLs (no CDN links). Inline SVG and data: URIs are allowed.
3. NEVER use inline event attributes (onclick=, oninput=, onsubmit=, etc.). Attach every handler with addEventListener inside the script; event delegation is encouraged. Do not use ES module imports or external network APIs; guard browser APIs with feature checks.
4. Boot logic after the DOM exists and isolate failures so one broken feature cannot blank the whole app.
5. Finish the document cleanly. Never write placeholders like "// rest of implementation". Budget your output: deliver the essential screens, data, and interactions richly and completely instead of sprawling half-finished features. Every tag, function, array, and brace must be closed.
6. Self-check before finishing: the document is syntactically valid, the layout works on mobile and desktop, the primary workflow works end to end, storage uses icStore, and </script></body></html> is present.`

export const APP_BASE_POLISH = `<style id="${APP_BASE_POLISH_ID}">
  *, *::before, *::after { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif; line-height: 1.5; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
  img, svg, video, canvas { max-width: 100%; }
  img, video { display: block; }
  button, input, select, textarea { font: inherit; }
  button { cursor: pointer; }
  button:disabled { cursor: not-allowed; }
  [hidden] { display: none !important; }
  :focus-visible { outline: 2px solid color-mix(in srgb, currentColor 55%, transparent); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
  }
</style>`

export const APP_SAFE_RUNTIME = `<script id="${APP_SAFE_RUNTIME_ID}">
(function () {
  var memory = {};
  function read(key) {
    try {
      var value = window.localStorage.getItem(key);
      return value === null || value === undefined ? memory[key] : value;
    } catch (error) {
      return memory[key];
    }
  }
  function write(key, value) {
    memory[key] = value;
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      // Sandboxed previews have an opaque origin; memory keeps the app working.
    }
  }
  window.icStore = {
    get: function (key, fallback) {
      try {
        var raw = read(key);
        return raw === null || raw === undefined ? fallback : JSON.parse(raw);
      } catch (error) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        write(key, JSON.stringify(value));
      } catch (error) {}
    },
    remove: function (key) {
      delete memory[key];
      try {
        window.localStorage.removeItem(key);
      } catch (error) {}
    }
  };
})();
</script>`

export function buildAppHtmlPrompt(request: string) {
  return `Build a complete, professional web application that fulfills this product request:\n\n${request}\n\nReturn only the finished HTML document.`
}

function unwrapJsonHtml(text: string): string {
  if (!text.startsWith('{')) return text
  try {
    const parsed = JSON.parse(text) as { html?: unknown; code?: unknown }
    if (typeof parsed.html === 'string') return parsed.html
    if (typeof parsed.code === 'string') return parsed.code
  } catch {
    // Not a JSON wrapper; keep the original text.
  }
  return text
}

export function cleanGeneratedHtml(raw: string): string {
  let text = typeof raw === 'string' ? raw.trim() : ''
  if (!text) return ''

  text = unwrapJsonHtml(text)
  text = text
    .replace(/^```[a-zA-Z]*\s*\n?/, '')
    .replace(/\n?```\s*$/, '')
    .trim()

  if (!text.includes('\n') && text.includes('\\n')) {
    text = text
      .replace(/\\r\\n/g, '\n')
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t')
      .replace(/\\"/g, '"')
      .trim()
  }

  const doctypeIndex = text.search(/<!doctype\s+html/i)
  const htmlIndex = text.search(/<html[\s>]/i)
  const start = doctypeIndex >= 0 ? doctypeIndex : htmlIndex
  if (start > 0) text = text.slice(start)

  const closingIndex = text.toLowerCase().lastIndexOf('</html>')
  if (closingIndex >= 0) text = text.slice(0, closingIndex + '</html>'.length)

  return text.trim()
}

function countMatches(value: string, pattern: RegExp) {
  return (value.match(pattern) ?? []).length
}

export function isCompleteHtmlDocument(html: string): boolean {
  const lower = html.toLowerCase()
  if (!lower.includes('<html')) return false
  if (!/<\/html>\s*$/.test(lower)) return false
  if (!lower.includes('</body>')) return false
  const scriptsBalanced = countMatches(lower, /<script\b/g) <= countMatches(lower, /<\/script\s*>/g)
  const stylesBalanced = countMatches(lower, /<style\b/g) <= countMatches(lower, /<\/style\s*>/g)
  return scriptsBalanced && stylesBalanced
}

export function sealGeneratedHtml(html: string): string {
  let next = html.trim()
  if (!next) return next
  if (/<\/html>\s*$/i.test(next)) return next

  const lower = next.toLowerCase()
  if (countMatches(lower, /<script\b/g) > countMatches(lower, /<\/script\s*>/g)) next += '\n</script>'
  if (countMatches(lower, /<style\b/g) > countMatches(lower, /<\/style\s*>/g)) next += '\n</style>'
  if (!/<\/body\s*>/i.test(next)) next += '\n</body>'
  next += '\n</html>'
  return next
}

export function injectAppRuntime(html: string): string {
  const additions = [
    html.includes(`id="${APP_BASE_POLISH_ID}"`) ? '' : APP_BASE_POLISH,
    html.includes(`id="${APP_SAFE_RUNTIME_ID}"`) ? '' : APP_SAFE_RUNTIME,
  ].filter(Boolean).join('\n')
  if (!additions) return html

  const headMatch = html.match(/<head\b[^>]*>/i)
  if (headMatch?.index !== undefined) {
    const insertAt = headMatch.index + headMatch[0].length
    return `${html.slice(0, insertAt)}\n${additions}${html.slice(insertAt)}`
  }

  const htmlMatch = html.match(/<html\b[^>]*>/i)
  if (htmlMatch?.index !== undefined) {
    const insertAt = htmlMatch.index + htmlMatch[0].length
    return `${html.slice(0, insertAt)}\n<head>\n${additions}\n</head>${html.slice(insertAt)}`
  }

  return `${additions}\n${html}`
}

export function prepareGeneratedAppHtml(raw: string): string {
  const cleaned = cleanGeneratedHtml(raw)
  if (!cleaned) return ''
  return injectAppRuntime(sealGeneratedHtml(cleaned))
}

export function buildPublicAppUrl(html: string, origin: string = PUBLIC_APP_ORIGIN): string {
  const base = origin.replace(/\/+$/, '')
  return `${base}/p#${LZString.compressToEncodedURIComponent(html)}`
}

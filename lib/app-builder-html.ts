import LZString from 'lz-string'

export const PUBLIC_APP_ORIGIN = 'https://infinitycoders-ai.cv'
export const APP_BASE_POLISH_ID = 'ic-base-polish'
export const APP_SAFE_RUNTIME_ID = 'ic-safe-runtime'
export const MAX_APP_HTML_LENGTH = 1_000_000
export const APP_IMAGE_BASE_PATH = '/app-builder-images'
export const APP_IMAGE_FALLBACK = `${APP_IMAGE_BASE_PATH}/home-desk.webp`

type AppImageSeed = [file: string, label: string, tags: string]

const APP_IMAGE_GROUPS: Array<{ category: string; items: AppImageSeed[] }> = [
  {
    category: 'Tech & product photos',
    items: [
      ['product-headphones', 'Wireless over-ear headphones', 'headphone headphones over-ear audio noise anc'],
      ['product-earbuds', 'Wireless earbuds with charging case', 'earbud earbuds airpods in-ear buds audio'],
      ['product-smartwatch', 'Smartwatch with sport band', 'smartwatch watch wearable tracker band'],
      ['product-gaming-mouse', 'Ergonomic gaming mouse', 'mouse gaming peripheral controller'],
      ['product-keyboard', 'Backlit mechanical keyboard', 'keyboard mechanical keycaps typing peripheral'],
      ['product-monitor', '4K computer monitor', 'monitor display screen 4k tv'],
      ['product-speaker', 'Portable bluetooth speaker', 'speaker bluetooth sound audio'],
      ['product-ssd', 'Portable external SSD drive', 'ssd drive storage disk hard external memory'],
      ['product-drone', 'Foldable camera drone', 'drone quadcopter aerial'],
      ['product-smartphone', 'Flagship smartphone', 'smartphone phone mobile android device handset'],
      ['product-laptop', 'Thin aluminum laptop', 'laptop notebook computer'],
      ['product-camera', 'Mirrorless camera with prime lens', 'camera lens photography mirrorless dslr'],
    ],
  },
  {
    category: 'Fashion & accessories',
    items: [
      ['fashion-sneakers', 'Modern running sneakers', 'sneaker sneakers shoes footwear trainers shoe'],
      ['fashion-jacket', 'Wool blend coat on a hanger', 'jacket coat apparel clothing hoodie shirt fashion outerwear'],
      ['fashion-sunglasses', 'Designer sunglasses', 'sunglasses glasses eyewear shades'],
      ['fashion-bag', 'Minimalist leather backpack', 'bag backpack handbag purse luggage tote'],
    ],
  },
  {
    category: 'Home, beauty & property',
    items: [
      ['home-sofa', 'Linen sofa in a sunlit living room', 'sofa couch furniture living room interior'],
      ['home-desk', 'Tidy home office desk', 'desk workspace office table interior setup'],
      ['home-kitchen', 'Ceramic tableware on an oak counter', 'kitchen ceramic tableware mug plate cookware dinnerware'],
      ['realestate-house', 'Modern house with garden at dusk', 'house home property apartment villa building estate'],
      ['beauty-cosmetics', 'Skincare serum and cream jars', 'cosmetics beauty skincare serum makeup cream perfume lotion'],
    ],
  },
  {
    category: 'Food & drink',
    items: [
      ['food-burger', 'Gourmet double cheeseburger', 'burger cheeseburger fastfood fries'],
      ['food-pizza', 'Wood-fired margherita pizza', 'pizza margherita italian'],
      ['food-sushi', 'Sushi platter', 'sushi roll japanese sashimi'],
      ['food-pasta', 'Creamy truffle pasta', 'pasta noodle noodles italian spaghetti'],
      ['food-coffee', 'Latte with latte art and croissant', 'coffee latte cafe espresso drink tea breakfast croissant'],
      ['food-dessert', 'Berry cheesecake slice', 'dessert cake cheesecake sweet bakery pastry'],
    ],
  },
  {
    category: 'Travel & stays',
    items: [
      ['travel-beach', 'Tropical beach with turquoise water', 'beach resort tropical vacation sea ocean island'],
      ['travel-mountain', 'Mountain lake cabin at dusk', 'mountain cabin lake nature hiking forest'],
      ['travel-city', 'City skyline at blue hour', 'city skyline urban downtown travel'],
      ['travel-hotel', 'Boutique hotel bedroom', 'hotel bedroom room stay interior bed'],
    ],
  },
  {
    category: 'Fitness & wellness',
    items: [
      ['fitness-gym', 'Modern gym with dumbbells', 'gym dumbbell weights workout strength training fitness'],
      ['fitness-yoga', 'Calm yoga studio', 'yoga mat pilates stretch meditation wellness'],
    ],
  },
  {
    category: 'Music, film & gaming',
    items: [
      ['media-concert', 'Live concert stage with spotlights', 'concert music live stage band festival event'],
      ['media-podcast', 'Podcast studio with microphone', 'podcast microphone studio radio audio record'],
      ['media-cinema', 'Home theater room with glowing screen', 'cinema movie film theater streaming screen'],
      ['gaming-setup', 'Gaming setup with ambient light', 'gaming gamer esports rig'],
    ],
  },
  {
    category: 'People & avatars',
    items: [
      ['avatar-1', 'Portrait of a smiling woman in a rust sweater', 'avatar portrait profile headshot person people user'],
      ['avatar-2', 'Portrait of a smiling man in a blue shirt', 'avatar portrait profile headshot person people user'],
      ['avatar-3', 'Portrait of a smiling young man in a dark shirt', 'avatar portrait profile headshot person people user'],
      ['avatar-4', 'Portrait of a smiling woman in a cream blouse', 'avatar portrait profile headshot person people user'],
      ['avatar-5', 'Portrait of a friendly man in a navy polo', 'avatar portrait profile headshot person people user'],
      ['avatar-6', 'Portrait of a smiling woman in a mustard blouse', 'avatar portrait profile headshot person people user'],
    ],
  },
  {
    category: 'Books, learning, team & cars',
    items: [
      ['book-library', 'Bookshop shelves', 'book books library reading bookshop literature'],
      ['pet-dog', 'Golden retriever puppy', 'dog puppy pet animal'],
      ['education-study', 'Student studying with a laptop', 'study student education learning course school notebook'],
      ['office-team', 'Startup team collaborating', 'team office meeting business collaboration startup'],
      ['car-sedan', 'Electric sedan at sunset', 'car sedan vehicle automotive electric'],
    ],
  },
]

export type AppLibraryImage = {
  file: string
  path: string
  label: string
  category: string
  tags: string[]
}

export const APP_IMAGE_LIBRARY: AppLibraryImage[] = APP_IMAGE_GROUPS.flatMap((group) =>
  group.items.map(([file, label, tags]) => ({
    file,
    path: `${APP_IMAGE_BASE_PATH}/${file}.webp`,
    label,
    category: group.category,
    tags: tags.split(' '),
  })),
)

const APP_IMAGES_BY_PATH = new Map(APP_IMAGE_LIBRARY.map((image) => [image.path, image]))
const APP_AVATAR_PATHS = APP_IMAGE_LIBRARY.filter((image) => image.file.startsWith('avatar-')).map((image) => image.path)
const APP_IMAGE_STOP_WORDS = new Set([
  'app', 'builder', 'image', 'images', 'img', 'photo', 'photos', 'product', 'products', 'assets', 'static',
  'webp', 'png', 'jpg', 'jpeg', 'svg', 'https', 'http', 'www', 'com', 'cdn', 'file', 'files', 'src',
  'placeholder', 'placehold', 'unsplash', 'pexels', 'picsum', 'source', 'external', 'upload', 'uploads',
])

export const APP_IMAGE_PROMPT_GUIDE = `IMAGE LIBRARY — ${APP_IMAGE_LIBRARY.length} professional photos are hosted for every app at these exact paths. Use them as-is; never edit or invent a path:
${APP_IMAGE_GROUPS.map((group) => `${group.category}:\n${group.items.map(([file, label]) => `- ${APP_IMAGE_BASE_PATH}/${file}.webp — ${label}`).join('\n')}`).join('\n')}`

function appImageTokens(value: string) {
  return value
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}(?=$|[?#])/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !APP_IMAGE_STOP_WORDS.has(token))
}

export function resolveAppLibraryImage(hint: string): string {
  const raw = (hint || '').toLowerCase().trim()
  if (!raw) return APP_IMAGE_FALLBACK

  const cleaned = raw.split(/[?#]/)[0]
  if (APP_IMAGES_BY_PATH.has(cleaned)) return cleaned

  const base = cleaned.split('/').pop() ?? ''
  const stem = base.replace(/\.[a-z0-9]+$/i, '')
  const direct = APP_IMAGES_BY_PATH.get(`${APP_IMAGE_BASE_PATH}/${stem}.webp`)
  if (direct) return direct.path

  const tokens = appImageTokens(cleaned)
  const wantsAvatar = tokens.some((token) =>
    ['avatar', 'profile', 'portrait', 'headshot', 'user', 'member', 'person', 'people', 'testimonial'].includes(token),
  )
  if (wantsAvatar && APP_AVATAR_PATHS.length) {
    const hash = Array.from(raw).reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 7)
    return APP_AVATAR_PATHS[hash % APP_AVATAR_PATHS.length]
  }

  let bestPath: string | null = null
  let bestScore = 0
  for (const image of APP_IMAGE_LIBRARY) {
    let score = 0
    for (const tag of image.tags) {
      if (tag.length <= 3) {
        if (tokens.includes(tag)) score += 4
        continue
      }
      if (raw.includes(tag)) {
        score += 5
        continue
      }
      if (tokens.some((token) => token.length >= 4 && (token.startsWith(tag) || tag.startsWith(token)))) score += 4
    }
    const labelTokens = appImageTokens(image.label)
    for (const token of tokens) {
      if (token.length >= 4 && labelTokens.includes(token)) score += 3
    }
    if (score > bestScore) {
      bestScore = score
      bestPath = image.path
    }
  }

  return bestPath ?? APP_IMAGE_FALLBACK
}

export function normalizeGeneratedAppImages(html: string): string {
  let next = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const srcMatch = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i)
    if (!srcMatch) return tag
    const value = (srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '').trim()
    if (!value || /^(data:|blob:)/i.test(value)) return tag
    if (APP_IMAGES_BY_PATH.has(value.split(/[?#]/)[0])) return tag
    const altMatch = tag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
    const replacement = resolveAppLibraryImage(`${value} ${altMatch?.[1] ?? altMatch?.[2] ?? ''}`)
    return tag.replace(srcMatch[0], `src="${replacement}"`)
  })

  next = next.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, _quote, rawUrl) => {
    const value = String(rawUrl).trim()
    if (!value || value.startsWith('#') || /^data:/i.test(value)) return match
    if (APP_IMAGES_BY_PATH.has(value.split(/[?#]/)[0])) return match
    return `url("${resolveAppLibraryImage(value)}")`
  })

  return next
}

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
  * E-commerce/marketplace: sticky nav with search and cart badge, photographic hero, category filters, product grid where every card has a crisp product photo from the library, star ratings, prices and badges, product quick view with larger photo and gallery, slide-over cart with quantity controls, promo/summary and a demo checkout summary.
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
- Craft: consistent spacing on a 4/8px scale, hairline borders, soft shadows, rounded corners, badges/pills, segmented tabs, modals and drawers with backdrop, toasts, skeletons or loading states, hover/active/focus states, subtle purposeful transitions, and respect for prefers-reduced-motion. Refined details separate premium work from templates: text-wrap balance on headings, tabular numbers for prices and metrics, 12px uppercase tracked labels, 1px hairline dividers, sticky headers with translucent blur, and buttons with distinct primary / secondary / ghost styles.
- Finish: no default browser-styled controls, no full-width stretched buttons inside cards, no raw <select> or unlabeled inputs, no overlapping text, no 2-line truncated headings. Every screen should look like a shipped product from a top design team, not a wireframe.

PHOTOGRAPHY — REAL IMAGES ARE MANDATORY
- Every product card, listing, menu item, course, article, recipe, destination, hotel, property, album, movie, team member, testimonial, and hero MUST render a real photograph as <img src="/app-builder-images/....webp" alt="..." /> using an exact path from the IMAGE LIBRARY below. The same applies to avatars (use the avatar entries) and to any "image" field in your seed data.
- NEVER draw a product, menu item, listing, or hero as a solid-color block, gradient rectangle, or text-only card. A card whose image area is empty or abstract is a failed build. If nothing in the library matches an item, reuse the closest photo rather than leaving it blank.
- Photo craft: wrap every <img> in a fixed-ratio frame (aspect-ratio: 4 / 3 for products, 16 / 9 or 3 / 2 for heroes and listings, 1 / 1 for avatars) with width: 100%, height: 100%, object-fit: cover, border-radius, a subtle border or shadow, loading="lazy" (except the hero), and descriptive alt text that names the subject. Interactive cards can add a gentle transform: scale(1.04) on hover.
- Inline SVG and canvas stay in reserve for icons, logos, charts, maps, flags, and abstract art only — never as a stand-in for photographic content. Use consistent stroke-based SVG icons at 20-24px. No emojis as UI icons, no external image URLs, no hotlinking.
- Never write "image", "photo", "img-1", "banner" or a color name as an image src or CSS filename. Every src must be one of the library paths below.

${APP_IMAGE_PROMPT_GUIDE}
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
  return injectAppRuntime(sealGeneratedHtml(normalizeGeneratedAppImages(cleaned)))
}

export function buildPublicAppUrl(html: string, origin: string = PUBLIC_APP_ORIGIN): string {
  const base = origin.replace(/\/+$/, '')
  return `${base}/p#${LZString.compressToEncodedURIComponent(html)}`
}

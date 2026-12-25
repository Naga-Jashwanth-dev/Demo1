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
    category: 'Food & drink — match each menu item to its own dish photo',
    items: [
      ['food-burger', 'Gourmet double cheeseburger', 'burger burgers cheeseburger hamburger patty beef'],
      ['food-pizza', 'Wood-fired margherita pizza', 'pizza pizzas pepperoni margherita italian'],
      ['food-sushi', 'Sushi platter', 'sushi sashimi japanese maki'],
      ['food-ramen', 'Steaming bowl of ramen noodles', 'ramen broth'],
      ['food-pasta', 'Creamy truffle pasta', 'pasta spaghetti fettuccine linguine alfredo carbonara penne lasagna mac macaroni noodle noodles'],
      ['food-fries', 'Basket of cheesy french fries', 'fries fry chips cheese cheesy loaded poutine'],
      ['food-onion-rings', 'Crispy beer-battered onion rings', 'onion onions rings ring batter appetizer'],
      ['food-chicken', 'Crispy fried chicken wings', 'chicken wings wing drumstick drumsticks nuggets tenders'],
      ['food-steak', 'Grilled ribeye steak with herb butter', 'steak ribeye sirloin beef grilled'],
      ['food-bbq', 'Glazed barbecue ribs platter', 'bbq barbecue ribs rib smoked pulled pork brisket'],
      ['food-seafood', 'Grilled salmon fillet with lemon', 'salmon fish seafood shrimp prawn prawns cod tuna lobster crab'],
      ['food-salad', 'Fresh garden salad with parmesan', 'salad salads greens caesar garden veggie'],
      ['food-veggie-bowl', 'Healthy grain bowl with avocado', 'bowl grain quinoa avocado buddha poke vegan vegetarian'],
      ['food-tacos', 'Three beef tacos with lime', 'taco tacos mexican fajita fajitas'],
      ['food-nachos', 'Loaded nachos with cheese and salsa', 'nachos nacho salsa guacamole jalapeno'],
      ['food-wrap', 'Grilled chicken wrap', 'wrap wraps burrito burritos shawarma kebab quesadilla pita gyro'],
      ['food-sandwich', 'Toasted club sandwich', 'sandwich sandwiches club sub panini blt toastie'],
      ['food-hotdog', 'Classic hot dog with mustard', 'hotdog hotdogs sausage frankfurter'],
      ['food-breakfast', 'Pancakes with maple syrup and berries', 'pancakes pancake waffle waffles breakfast eggs omelette omelet brunch french toast'],
      ['food-coffee', 'Latte with latte art and croissant', 'coffee latte cappuccino espresso iced cafe mocha brew croissant tea chai'],
      ['food-milkshake', 'Strawberry and chocolate milkshakes', 'milkshake milkshakes shake shakes malt float'],
      ['food-smoothie', 'Fruit smoothie with berries', 'smoothie smoothies juice juices lemonade drink drinks beverage mocktail soda'],
      ['food-dessert', 'Berry cheesecake slice', 'dessert desserts cake cakes cheesecake sweet sweets bakery pastry brownie brownies pie tart tiramisu'],
      ['food-ice-cream', 'Ice cream sundae with chocolate sauce', 'ice icecream gelato sundae scoop scoops cone'],
      ['food-donut', 'Glazed and frosted donuts', 'donut donuts doughnut doughnuts glazed sprinkles cinnamon'],
      ['food-soup', 'Tomato basil soup with bread', 'soup soups bisque chowder stew'],
      ['food-curry', 'Chicken curry with rice and naan', 'curry curries masala naan tikka indian biryani rice'],
      ['food-spread', 'Shared table of dishes', 'spread feast platter buffet catering'],
      ['restaurant-interior', 'Restaurant dining room interior', 'restaurant bistro dining interior ambience ambiance venue diner'],
      ['cafe-interior', 'Coffee shop counter interior', 'cafe coffeehouse shop counter bakery'],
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

const APP_IMAGE_CONNECTOR_WORDS = new Set([
  'the', 'and', 'with', 'of', 'in', 'on', 'for', 'to', 'a', 'an', 'our', 'your', 'from', 'at', 'by', 'or',
])
const APP_IMAGE_AVATAR_WORDS = new Set([
  'avatar', 'profile', 'portrait', 'headshot', 'user', 'member', 'person', 'people', 'testimonial',
])

function appImageTokens(value: string) {
  return value
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}(?=$|[?#])/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !APP_IMAGE_STOP_WORDS.has(token) && !APP_IMAGE_CONNECTOR_WORDS.has(token))
}

export function stemAppImageToken(token: string) {
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`
  if (token.length > 4 && /(ches|shes|xes|zes|sses)$/.test(token)) return token.slice(0, -2)
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1)
  return token
}

const APP_IMAGE_TOKENS_BY_PATH = new Map(APP_IMAGE_LIBRARY.map((image) => {
  const labelTokens = new Set(appImageTokens(image.label).map(stemAppImageToken))
  const tagTokens = new Set(image.tags.map(stemAppImageToken))
  return [image.path, { labelTokens, tagTokens }] as const
}))

function scoreAppImage(path: string, hintTokens: string[]) {
  const tokens = APP_IMAGE_TOKENS_BY_PATH.get(path)
  if (!tokens) return 0
  let score = 0
  for (const token of hintTokens) {
    if (tokens.tagTokens.has(token)) {
      // A word that appears in both the tags and the descriptive label is a strong signal.
      score += tokens.labelTokens.has(token) ? 6 : 5
      continue
    }
    if (tokens.labelTokens.has(token)) {
      if (token.length >= 3) score += 3
      continue
    }
    if (token.length < 4) continue
    for (const tag of tokens.tagTokens) {
      if (tag.length >= 4 && (tag.startsWith(token) || token.startsWith(tag))) {
        score += 2
        break
      }
    }
  }
  return score
}

function findBestAppImage(hintTokens: string[]) {
  let bestPath = ''
  let bestScore = 0
  for (const image of APP_IMAGE_LIBRARY) {
    const score = scoreAppImage(image.path, hintTokens)
    if (score > bestScore) {
      bestScore = score
      bestPath = image.path
    }
  }
  return { path: bestPath, score: bestScore }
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

  const tokens = appImageTokens(cleaned).map(stemAppImageToken)
  if (tokens.some((token) => APP_IMAGE_AVATAR_WORDS.has(token)) && APP_AVATAR_PATHS.length) {
    const hash = Array.from(raw).reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 7)
    return APP_AVATAR_PATHS[hash % APP_AVATAR_PATHS.length]
  }

  const best = findBestAppImage(tokens.filter((token) => !APP_IMAGE_AVATAR_WORDS.has(token)))
  return best.path || APP_IMAGE_FALLBACK
}

// Corrects a library photo that the model attached to the wrong item (for example a
// pasta photo on "Onion Rings"). The item name in the alt/title text wins when it
// clearly points at a different dish than the current photo.
export function reMatchGeneratedAppImage(currentPath: string, contextHint: string): string {
  const existing = APP_IMAGES_BY_PATH.get(currentPath)
  const hint = (contextHint || '').trim()
  if (!existing || !hint || /\b(logo|icon|brand)\b/i.test(hint)) return currentPath

  const tokens = appImageTokens(hint).map(stemAppImageToken)
  if (!tokens.length) return currentPath

  const existingScore = scoreAppImage(currentPath, tokens)
  const best = findBestAppImage(tokens)
  if (best.path && best.path !== currentPath && best.score >= Math.max(5, existingScore + 2)) return best.path
  return currentPath
}

function isDynamicAssetReference(value: string): boolean {
  return /\$\{|<%|\{\{|["']\s*\+|\+\s*["']/.test(value)
}

export function normalizeGeneratedAppImages(html: string): string {
  let next = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const srcMatch = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i)
    if (!srcMatch) return tag
    const value = (srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '').trim()
    if (!value || /^(data:|blob:)/i.test(value)) return tag
    const altMatch = tag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
    const titleMatch = tag.match(/\btitle\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
    const context = `${altMatch?.[1] ?? altMatch?.[2] ?? ''} ${titleMatch?.[1] ?? titleMatch?.[2] ?? ''}`.trim()
    const cleaned = value.split(/[?#]/)[0]
    if (APP_IMAGES_BY_PATH.has(cleaned)) {
      const corrected = reMatchGeneratedAppImage(cleaned, context)
      return corrected === cleaned ? tag : tag.replace(srcMatch[0], `src="${corrected}"`)
    }
    if (isDynamicAssetReference(value) || isDynamicAssetReference(tag)) return tag
    const replacement = resolveAppLibraryImage(`${value} ${context}`)
    return tag.replace(srcMatch[0], `src="${replacement}"`)
  })

  next = next.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, _quote, rawUrl) => {
    const value = String(rawUrl).trim()
    if (!value || value.startsWith('#') || /^data:/i.test(value)) return match
    if (isDynamicAssetReference(value)) return match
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
- Match every record to its own photo by its name: headphones get the headphones photo, earbuds get the earbuds photo, a sofa gets the sofa photo — never reuse one photo across a catalog. In data-driven apps, store the exact library path on each seed record (e.g. image: "/app-builder-images/product-headphones.webp") and render it with <img src="\${item.image}" alt="\${item.name}">; never assemble image paths from product names at render time.
- Restaurant, cafe, and delivery menus: give every dish its own matching dish photo and keep alt text equal to the dish name — Cheese Fries → /app-builder-images/food-fries.webp, Milkshake → /app-builder-images/food-milkshake.webp, Onion Rings → /app-builder-images/food-onion-rings.webp, Classic Burger → /app-builder-images/food-burger.webp. Never put a burger photo on fries, a cake photo on a milkshake, or a pasta photo on onion rings. If a dish is not listed, choose the closest photo of the same dish type (sides → food-fries, drinks → food-smoothie or food-milkshake, desserts → food-dessert or food-ice-cream).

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

const APP_IMAGE_CLIENT_LIBRARY = JSON.stringify(
  APP_IMAGE_LIBRARY.map((image) => [image.file, image.label, image.tags.join(' ')]),
).replace(/</g, '\\u003c')

const APP_IMAGE_CLIENT_AVATARS = JSON.stringify(
  APP_IMAGE_LIBRARY.filter((image) => image.file.startsWith('avatar-')).map((image) => image.file),
)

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

  var IMAGE_BASE = '/app-builder-images/';
  var IMAGE_FALLBACK = IMAGE_BASE + 'home-desk.webp';
  var IMAGE_LIBRARY = ${APP_IMAGE_CLIENT_LIBRARY};
  var IMAGE_AVATARS = ${APP_IMAGE_CLIENT_AVATARS};
  var IMAGE_BY_FILE = {};
  var IMAGE_STOP_WORDS = { app: 1, builder: 1, image: 1, images: 1, img: 1, photo: 1, photos: 1, product: 1, products: 1, assets: 1, static: 1, webp: 1, png: 1, jpg: 1, jpeg: 1, svg: 1, https: 1, http: 1, www: 1, com: 1, cdn: 1, file: 1, files: 1, src: 1, placeholder: 1, placehold: 1, unsplash: 1, pexels: 1, picsum: 1, source: 1, external: 1, upload: 1, uploads: 1 };
  var IMAGE_AVATAR_WORDS = ['avatar', 'profile', 'portrait', 'headshot', 'user', 'member', 'person', 'people', 'testimonial'];
  var IMAGE_CONNECTOR_WORDS = { the: 1, and: 1, with: 1, of: 1, in: 1, on: 1, for: 1, to: 1, a: 1, an: 1, our: 1, your: 1, from: 1, at: 1, by: 1, or: 1 };
  var IMAGE_TOKENS_BY_FILE = {};
  var libraryIndex;
  for (libraryIndex = 0; libraryIndex < IMAGE_LIBRARY.length; libraryIndex += 1) {
    IMAGE_BY_FILE[IMAGE_LIBRARY[libraryIndex][0]] = IMAGE_LIBRARY[libraryIndex];
  }

  function libraryPath(file) {
    return file && IMAGE_BY_FILE[file] ? IMAGE_BASE + file + '.webp' : '';
  }

  function referenceFile(value) {
    var clean = String(value || '').split('#')[0].split('?')[0];
    var base = clean.substring(clean.lastIndexOf('/') + 1);
    return base.replace(/\\.[a-z0-9]+$/i, '').toLowerCase();
  }

  function stemToken(token) {
    if (token.length > 4 && token.slice(-3) === 'ies') return token.slice(0, -3) + 'y';
    if (token.length > 4 && /(ches|shes|xes|zes|sses)$/.test(token)) return token.slice(0, -2);
    if (token.length > 3 && token.slice(-1) === 's' && token.slice(-2) !== 'ss') return token.slice(0, -1);
    return token;
  }

  function imageTokens(value) {
    var out = [];
    var parts = String(value || '').toLowerCase().replace(/\\.[a-z0-9]{2,5}(?=$|[?#])/g, ' ').split(/[^a-z0-9]+/);
    for (var i = 0; i < parts.length; i += 1) {
      if (parts[i].length > 1 && !IMAGE_STOP_WORDS[parts[i]] && !IMAGE_CONNECTOR_WORDS[parts[i]]) out.push(stemToken(parts[i]));
    }
    return out;
  }

  function buildEntryTokens(entry) {
    var label = {};
    var labelTokens = imageTokens(entry[1]);
    for (var l = 0; l < labelTokens.length; l += 1) label[labelTokens[l]] = 1;
    var tags = {};
    var rawTags = String(entry[2] || '').split(' ');
    for (var t = 0; t < rawTags.length; t += 1) {
      var tag = stemToken(String(rawTags[t]).toLowerCase());
      if (tag) tags[tag] = 1;
    }
    return { label: label, tags: tags };
  }

  for (libraryIndex = 0; libraryIndex < IMAGE_LIBRARY.length; libraryIndex += 1) {
    IMAGE_TOKENS_BY_FILE[IMAGE_LIBRARY[libraryIndex][0]] = buildEntryTokens(IMAGE_LIBRARY[libraryIndex]);
  }

  function scoreImageFile(file, tokens) {
    var entry = IMAGE_TOKENS_BY_FILE[file];
    if (!entry) return 0;
    var score = 0;
    for (var i = 0; i < tokens.length; i += 1) {
      var token = tokens[i];
      if (entry.tags[token]) {
        score += entry.label[token] ? 6 : 5;
        continue;
      }
      if (entry.label[token]) {
        if (token.length >= 3) score += 3;
        continue;
      }
      if (token.length >= 4) {
        for (var tag in entry.tags) {
          if (tag.length >= 4 && (tag.indexOf(token) === 0 || token.indexOf(tag) === 0)) {
            score += 2;
            break;
          }
        }
      }
    }
    return score;
  }

  function bestImageFileForTokens(tokens) {
    var bestFile = '';
    var bestScore = 0;
    for (var i = 0; i < IMAGE_LIBRARY.length; i += 1) {
      var file = IMAGE_LIBRARY[i][0];
      var score = scoreImageFile(file, tokens);
      if (score > bestScore) {
        bestScore = score;
        bestFile = file;
      }
    }
    return { file: bestFile, score: bestScore };
  }

  function resolveImageHint(hint) {
    var raw = String(hint || '').toLowerCase().trim();
    if (!raw) return '';
    var direct = libraryPath(referenceFile(raw));
    if (direct) return direct;
    var tokens = imageTokens(raw);
    for (var a = 0; a < tokens.length; a += 1) {
      if (IMAGE_AVATAR_WORDS.indexOf(tokens[a]) !== -1) {
        if (!IMAGE_AVATARS.length) break;
        var hash = 7;
        for (var h = 0; h < raw.length; h += 1) {
          hash = ((hash * 31) + raw.charCodeAt(h)) >>> 0;
        }
        return IMAGE_BASE + IMAGE_AVATARS[hash % IMAGE_AVATARS.length] + '.webp';
      }
    }
    var best = bestImageFileForTokens(tokens);
    return best.file ? IMAGE_BASE + best.file + '.webp' : '';
  }

  function refineLibraryImage(existingPath, context) {
    var file = referenceFile(existingPath);
    if (!file || !IMAGE_BY_FILE[file]) return existingPath;
    var hint = String(context || '').toLowerCase();
    if (!hint || /(^|[^a-z])(logo|icon)([^a-z]|$)/.test(hint)) return existingPath;
    var tokens = imageTokens(hint);
    if (!tokens.length) return existingPath;
    var existingScore = scoreImageFile(file, tokens);
    var best = bestImageFileForTokens(tokens);
    if (!best.file || IMAGE_BASE + best.file + '.webp' === existingPath) return existingPath;
    return best.score >= Math.max(5, existingScore + 2) ? IMAGE_BASE + best.file + '.webp' : existingPath;
  }

  function elementContext(element) {
    var parts = [];
    var attrs = ['alt', 'title', 'aria-label', 'data-name', 'data-title', 'data-image', 'data-img', 'data-image-key', 'data-category'];
    for (var a = 0; a < attrs.length; a += 1) {
      var value = element.getAttribute(attrs[a]);
      if (value) parts.push(value);
    }
    if (element.tagName !== 'IMG' && element.querySelector) {
      var ownHeading = element.querySelector('h1,h2,h3,h4,h5,h6');
      if (ownHeading && ownHeading.textContent && ownHeading.textContent.trim()) parts.push(ownHeading.textContent.trim());
    }
    var node = element.parentElement;
    for (var depth = 0; node && node.querySelectorAll && depth < 6; depth += 1) {
      var heading = node.querySelector('h1,h2,h3,h4,h5,h6,figcaption');
      if (heading && heading.textContent && heading.textContent.trim()) {
        if (node.querySelectorAll('img').length <= 2) parts.push(heading.textContent.trim());
        break;
      }
      node = node.parentElement;
    }
    return parts.join(' ');
  }

  function fixImageElement(img, duplicated) {
    if (!img || img.tagName !== 'IMG') return;
    var current = img.getAttribute('src') || '';
    if (current && /^(data:|blob:)/i.test(current)) return;
    var existing = libraryPath(referenceFile(current));
    if (existing) {
      var context = elementContext(img);
      var refined = refineLibraryImage(existing, context);
      if (refined !== existing) {
        if (img.hasAttribute('srcset')) img.removeAttribute('srcset');
        img.setAttribute('src', refined);
        return;
      }
      if (duplicated && duplicated[existing]) {
        var duplicateMatch = resolveImageHint(context);
        if (duplicateMatch && duplicateMatch !== IMAGE_FALLBACK && duplicateMatch !== existing) {
          if (img.hasAttribute('srcset')) img.removeAttribute('srcset');
          img.setAttribute('src', duplicateMatch);
          return;
        }
      }
      if (existing !== current) {
        if (img.hasAttribute('srcset')) img.removeAttribute('srcset');
        img.setAttribute('src', existing);
      }
      return;
    }
    var resolved = resolveImageHint(current + ' ' + elementContext(img)) || IMAGE_FALLBACK;
    if (resolved !== current) {
      if (img.hasAttribute('srcset')) img.removeAttribute('srcset');
      img.setAttribute('src', resolved);
    }
  }

  function fixBackgroundElement(element) {
    var style = element.getAttribute('style') || '';
    if (style.indexOf('url(') === -1) return;
    var updated = style.replace(/url\\(\\s*(['"]?)([^'")]+)\\1\\s*\\)/gi, function (match, quote, rawUrl) {
      var value = String(rawUrl || '').trim();
      if (!value || value.charAt(0) === '#' || /^data:/i.test(value)) return match;
      var existing = libraryPath(referenceFile(value));
      if (existing) return 'url("' + existing + '")';
      var resolved = resolveImageHint(value + ' ' + elementContext(element)) || IMAGE_FALLBACK;
      return 'url("' + resolved + '")';
    });
    if (updated !== style) element.setAttribute('style', updated);
  }

  var imageSweepTimer = 0;
  function sweepGeneratedImages() {
    try {
      var images = document.querySelectorAll ? document.querySelectorAll('img') : [];
      var counts = {};
      for (var c = 0; c < images.length; c += 1) {
        var currentPath = libraryPath(referenceFile(images[c].getAttribute('src') || ''));
        if (currentPath) counts[currentPath] = (counts[currentPath] || 0) + 1;
      }
      for (var i = 0; i < images.length; i += 1) fixImageElement(images[i], counts);
      var backgrounds = document.querySelectorAll ? document.querySelectorAll('[style*="url("]') : [];
      for (var j = 0; j < backgrounds.length; j += 1) fixBackgroundElement(backgrounds[j]);
    } catch (error) {}
  }
  function scheduleImageSweep() {
    if (imageSweepTimer) return;
    imageSweepTimer = window.setTimeout(function () {
      imageSweepTimer = 0;
      sweepGeneratedImages();
    }, 40);
  }
  function bootImageMatching() {
    sweepGeneratedImages();
    window.setTimeout(sweepGeneratedImages, 120);
    window.setTimeout(sweepGeneratedImages, 500);
    window.setTimeout(sweepGeneratedImages, 1500);
    if (window.MutationObserver && document.documentElement) {
      try {
        new MutationObserver(function (records) {
          for (var i = 0; i < records.length; i += 1) {
            if (records[i].addedNodes && records[i].addedNodes.length) {
              scheduleImageSweep();
              return;
            }
          }
        }).observe(document.documentElement, { childList: true, subtree: true });
      } catch (error) {}
    }
    document.addEventListener('error', function (event) {
      var target = event.target;
      if (target && target.tagName === 'IMG') fixImageElement(target);
    }, true);
    window.addEventListener('load', sweepGeneratedImages);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootImageMatching);
  else bootImageMatching();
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

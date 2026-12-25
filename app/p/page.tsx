'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { decodeAppLink, type CatalogItem, type CatalogSpec } from '@/lib/app-builder-link'


const photoBaseUrl = 'https://images.pexels.com'
const photos: Record<string, string> = {
  headphones: `${photoBaseUrl}/photos/3394650/pexels-photo-3394650.jpeg?auto=compress&cs=tinysrgb&w=600`,
  laptop: `${photoBaseUrl}/photos/18105/pexels-photo.jpg?auto=compress&cs=tinysrgb&w=600`,
  phone: `${photoBaseUrl}/photos/607812/pexels-photo-607812.jpeg?auto=compress&cs=tinysrgb&w=600`,
  watch: `${photoBaseUrl}/photos/437037/pexels-photo-437037.jpeg?auto=compress&cs=tinysrgb&w=600`,
  shoes: `${photoBaseUrl}/photos/2529148/pexels-photo-2529148.jpeg?auto=compress&cs=tinysrgb&w=600`,
  fashion: `${photoBaseUrl}/photos/1040945/pexels-photo-1040945.jpeg?auto=compress&cs=tinysrgb&w=600`,
  home: `${photoBaseUrl}/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=600`,
  food: `${photoBaseUrl}/photos/302899/pexels-photo-302899.jpeg?auto=compress&cs=tinysrgb&w=600`,
  fitness: `${photoBaseUrl}/photos/1552242/pexels-photo-1552242.jpeg?auto=compress&cs=tinysrgb&w=600`,
  books: `${photoBaseUrl}/photos/159711/books-bookstore-book-reading-159711.jpeg?auto=compress&cs=tinysrgb&w=600`,
}

function getPhoto(key?: string) {
  return (key && photos[key]) || photos.laptop
}

function readStoredAppState<T>(key: string): T | null {
  try {
    return JSON.parse(window.localStorage.getItem(key) || 'null') as T | null
  } catch {
    return null
  }
}

function writeStoredAppState(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private browsing modes and sandboxed frames block storage; the app keeps working in memory.
  }
}

export default function PublicStatelessAppPage() {
  const [spec, setSpec] = useState<CatalogSpec | null>(null)
  const [legacyHtml, setLegacyHtml] = useState<string | null>(null)
  const [generatedHtml, setGeneratedHtml] = useState<{ appName: string; html: string } | null>(null)
  const [error, setError] = useState(false)
  const [items, setItems] = useState<CatalogSpec['items']>([])
  const [cart, setCart] = useState<Array<{ id: string; qty: number }>>([])
  const [logs, setLogs] = useState<string[]>([])
  const [tab, setTab] = useState<'Home' | 'Explore'>('Home')
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState<'none' | 'cart' | 'create' | 'backend'>('none')
  const [toast, setToast] = useState('')

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '')
    if (!hash) {
      setError(true)
      return
    }

    const decoded = decodeAppLink(hash)
    if (!decoded) {
      setError(true)
      return
    }

    if (decoded.type === 'legacy-html') {
      setLegacyHtml(decoded.html)
      return
    }
    if (decoded.type === 'html') {
      setGeneratedHtml({ appName: decoded.appName, html: decoded.html })
      return
    }

    try {
      const catalog = decoded.spec
      setSpec(catalog)
      const storageKey = `ic_app_${String(catalog.appName || 'app').replace(/\W+/g, '_')}`
      const saved = readStoredAppState<{ items?: CatalogSpec['items']; cart?: Array<{ id: string; qty: number }> }>(storageKey)
      setItems(saved?.items || catalog.items || [])
      setCart(saved?.cart || [])
      setLogs([`[${new Date().toLocaleTimeString()}] GET /api/items -> 200 OK`])
    } catch {
      setError(true)
    }
  }, [])

  function sync(nextItems: CatalogItem[], nextCart: Array<{ id: string; qty: number }>, message: string) {
    if (!spec) return
    const storageKey = `ic_app_${String(spec.appName || 'app').replace(/\W+/g, '_')}`
    writeStoredAppState(storageKey, { items: nextItems, cart: nextCart })
    setLogs((previous) => [`[${new Date().toLocaleTimeString()}] ${message}`, ...previous.slice(0, 20)])
  }

  function notify(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(''), 2400)
  }

  function addCart(itemId: string) {
    const nextCart = cart.some((entry) => entry.id === itemId)
      ? cart.map((entry) => entry.id === itemId ? { ...entry, qty: entry.qty + 1 } : entry)
      : [...cart, { id: itemId, qty: 1 }]
    setCart(nextCart)
    sync(items, nextCart, 'POST /api/cart -> 200 OK')
    notify(`Added to ${spec?.actionLabel || 'Cart'}`)
  }

  function stepCart(itemId: string, delta: number) {
    const nextCart = cart.map((entry) => entry.id === itemId ? { ...entry, qty: entry.qty + delta } : entry).filter((entry) => entry.qty > 0)
    setCart(nextCart)
    sync(items, nextCart, `PATCH /api/cart/${itemId} -> 200 OK`)
  }

  function addRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const created: CatalogItem = {
      id: `item-${Date.now()}`,
      title: String(formData.get('title') || 'New Item'),
      category: String(formData.get('category') || 'General'),
      price: Number(formData.get('price')) || 49,
      rating: '4.9',
      badge: 'New',
      imageKey: String(formData.get('imageKey') || 'laptop'),
      description: String(formData.get('description') || 'Added via INFINITY CODERS AI'),
    }
    const nextItems = [created, ...items]
    setItems(nextItems)
    setModal('none')
    sync(nextItems, cart, 'POST /api/items -> 201 Created')
    notify('Saved to your app')
  }

  if (error) return <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-300">Invalid app link.</main>  
    if (legacyHtml) {
    return (
      <iframe
        srcDoc={legacyHtml}
        title="Live App"
        sandbox="allow-scripts allow-forms allow-popups allow-modals"
        className="block h-screen w-screen border-0"
      />
    )
  }

  if (generatedHtml) return <iframe srcDoc={generatedHtml.html} title={`${generatedHtml.appName} app`} sandbox="allow-scripts allow-forms allow-popups allow-modals" referrerPolicy="no-referrer" className="block h-screen w-screen border-0" />
  if (!spec) return <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">Loading INFINITY CODERS AI App…</main>

  const categories = ['All', ...Array.from(new Set(items.map((item) => item.category).filter(Boolean)))]
  const filteredItems = items.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category
    const query = search.trim().toLowerCase()
    const matchesSearch = !query || item.title.toLowerCase().includes(query) || item.description.toLowerCase().includes(query)
    return matchesCategory && matchesSearch
  })
  const cartCount = cart.reduce((total, entry) => total + entry.qty, 0)
  const cartItems = cart.map((entry) => {
    const item = items.find((candidate) => candidate.id === entry.id)
    return item ? { ...item, qty: entry.qty } : null
  }).filter((item): item is CatalogItem & { qty: number } => Boolean(item))
  const cartTotal = cartItems.reduce((total, item) => total + Number(item.price) * item.qty, 0)

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b bg-white shadow-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          <button type="button" onClick={() => { setTab('Home'); setCategory('All') }} className="flex items-center gap-2 text-xl font-extrabold">
            <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-sm text-white">IC</span><span>{spec.appName}</span>
          </button>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${spec.appName}...`} aria-label={`Search ${spec.appName}`} className="hidden max-w-md flex-1 rounded-xl border bg-slate-100 px-4 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white md:block" />
          <nav className="flex items-center gap-2" aria-label="App navigation">
            <button type="button" onClick={() => setTab('Home')} aria-current={tab === 'Home' ? 'page' : undefined} className="rounded-lg px-3 py-1.5 text-sm font-medium">Home</button>
            <button type="button" onClick={() => setTab('Explore')} aria-current={tab === 'Explore' ? 'page' : undefined} className="rounded-lg px-3 py-1.5 text-sm font-medium">Explore</button>
            <button type="button" onClick={() => setModal('create')} className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white">+ Add</button>
            <button type="button" onClick={() => setModal('backend')} className="rounded-lg border px-3 py-1.5 text-sm font-medium">API &amp; DB</button>
            <button type="button" onClick={() => setModal('cart')} className="rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white">{spec.actionLabel || 'Cart'} ({cartCount})</button>
          </nav>
        </div>
      </header>

      <div className="border-b bg-white px-4 py-2.5">
        <nav className="mx-auto flex max-w-7xl gap-2 overflow-x-auto" aria-label="Categories">
          {categories.map((itemCategory) => <button type="button" key={itemCategory} onClick={() => setCategory(itemCategory)} aria-pressed={category === itemCategory} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium ${category === itemCategory ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{itemCategory}</button>)}
        </nav>
      </div>

      {tab === 'Home' && <section className="mx-auto w-full max-w-7xl px-4 pt-6">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-700 p-6 text-white shadow-lg sm:p-10 md:flex-row">
          <div className="max-w-xl space-y-3">
            <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase">{spec.heroBadge || 'Featured'}</span>
            <h1 className="text-3xl font-extrabold sm:text-4xl">{spec.heroTitle || `Discover ${spec.appName}`}</h1>
            <p className="text-sm text-indigo-100 sm:text-base">{spec.heroSubtitle || 'Explore the latest additions to our collection.'}</p>
            <button type="button" onClick={() => setTab('Explore')} className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-indigo-700">Explore all</button>
          </div>
          <img src={getPhoto(spec.heroImageKey)} alt="Featured collection" className="h-48 w-full rounded-2xl border border-white/20 object-cover md:w-80" />
        </div>
      </section>}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-widest text-indigo-700">{tab === 'Home' ? 'Featured collection' : 'Browse collection'}</p><h2 className="mt-1 text-2xl font-bold">{tab === 'Home' ? 'Popular picks' : 'Explore all items'}</h2></div>
          <span className="text-sm text-slate-500">{filteredItems.length} items</span>
        </div>
        {filteredItems.length ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredItems.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
            <img src={getPhoto(item.imageKey)} alt={item.title} className="h-48 w-full object-cover" loading="lazy" />
            <div className="p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{item.category}</p><h3 className="mt-1 font-semibold">{item.title}</h3></div><span className="shrink-0 font-bold">${Number(item.price).toFixed(2)}</span></div>
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
              <button type="button" onClick={() => addCart(item.id)} className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white">Add to {spec.actionLabel || 'Cart'}</button>
            </div>
          </article>)}
        </div> : <p className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">No items match your search.</p>}
      </main>

      <footer className="border-t bg-white px-4 py-5 text-center text-sm text-slate-500">{spec.appName} · Built with INFINITY CODERS AI</footer>
      {toast && <div role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}

      {modal !== 'none' && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal('none') }}>
        <section role="dialog" aria-modal="true" aria-labelledby="app-dialog-title" className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
          <div className="mb-5 flex items-center justify-between gap-4"><h2 id="app-dialog-title" className="text-xl font-bold">{modal === 'cart' ? spec.actionLabel || 'Your cart' : modal === 'create' ? 'Add an item' : 'API & database activity'}</h2><button type="button" onClick={() => setModal('none')} aria-label="Close dialog" className="rounded-lg border px-3 py-1.5 text-sm">Close</button></div>
          {modal === 'cart' && <div className="space-y-4">{cartItems.length ? <ul className="space-y-3">{cartItems.map((item) => <li key={item.id} className="flex items-center justify-between gap-4 border-b pb-3"><div><strong>{item.title}</strong><p className="text-sm text-slate-500">${Number(item.price).toFixed(2)} each</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => stepCart(item.id, -1)} aria-label={`Remove one ${item.title}`} className="size-8 rounded-lg border">−</button><span>{item.qty}</span><button type="button" onClick={() => stepCart(item.id, 1)} aria-label={`Add one ${item.title}`} className="size-8 rounded-lg border">+</button></div></li>)}</ul> : <p className="text-sm text-slate-500">Your cart is empty.</p>}<p className="text-right font-bold">Total: ${cartTotal.toFixed(2)}</p></div>}
          {modal === 'create' && <form onSubmit={addRecord} className="grid gap-3"><label className="grid gap-1 text-sm">Title<input name="title" required maxLength={120} className="rounded-lg border px-3 py-2" /></label><label className="grid gap-1 text-sm">Category<input name="category" maxLength={80} className="rounded-lg border px-3 py-2" /></label><label className="grid gap-1 text-sm">Price<input name="price" type="number" min="0" step="0.01" className="rounded-lg border px-3 py-2" /></label><label className="grid gap-1 text-sm">Image category<select name="imageKey" className="rounded-lg border px-3 py-2">{Object.keys(photos).map((key) => <option key={key} value={key}>{key}</option>)}</select></label><label className="grid gap-1 text-sm">Description<textarea name="description" maxLength={500} rows={3} className="rounded-lg border px-3 py-2" /></label><button type="submit" className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white">Save item</button></form>}
          {modal === 'backend' && <div className="space-y-3"><p className="text-sm text-slate-600">This shareable demo stores its sample changes in this browser.</p><ul className="max-h-64 space-y-2 overflow-y-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-emerald-300">{logs.map((entry, index) => <li key={`${index}-${entry}`}>{entry}</li>)}</ul></div>}
        </section>
      </div>}
    </div>
  )
}

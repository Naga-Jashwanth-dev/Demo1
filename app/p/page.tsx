'use client';

import { useEffect, useState } from 'react';
import LZString from 'lz-string';

type AppItem = {
  id: string;
  title: string;
  category: string;
  price: number;
  rating?: string;
  badge?: string;
  imageKey?: string;
  description: string;
};

type AppSpec = {
  appName: string;
  heroBadge?: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageKey?: string;
  actionLabel?: string;
  items: AppItem[];
};

const PEXELS = 'https://pexels.com';
const PHOTO_MAP: Record<string, string> = {
  headphones: PEXELS + '3394650/pexels-photo-3394650.jpeg?auto=compress&cs=tinysrgb&w=600',
  laptop: PEXELS + '18105/pexels-photo.jpg?auto=compress&cs=tinysrgb&w=600',
  phone: PEXELS + '607812/pexels-photo-607812.jpeg?auto=compress&cs=tinysrgb&w=600',
  watch: PEXELS + '437037/pexels-photo-437037.jpeg?auto=compress&cs=tinysrgb&w=600',
  shoes: PEXELS + '2529148/pexels-photo-2529148.jpeg?auto=compress&cs=tinysrgb&w=600',
  fashion: PEXELS + '1040945/pexels-photo-1040945.jpeg?auto=compress&cs=tinysrgb&w=600',
  home: PEXELS + '1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=600',
  food: PEXELS + '302899/pexels-photo-302899.jpeg?auto=compress&cs=tinysrgb&w=600',
  fitness: PEXELS + '1552242/pexels-photo-1552242.jpeg?auto=compress&cs=tinysrgb&w=600',
  books: PEXELS + '159711/books-bookstore-book-reading-159711.jpeg?auto=compress&cs=tinysrgb&w=600',
};

function getPhoto(key?: string) {
  return (key && PHOTO_MAP[key]) || PHOTO_MAP.laptop;
}

export default function PublicStatelessAppPage() {
  const [spec, setSpec] = useState<AppSpec | null>(null);
  const [legacyHtml, setLegacyHtml] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const [items, setItems] = useState<AppItem[]>([]);
  const [cart, setCart] = useState<{ id: string; qty: number }[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [tab, setTab] = useState<'Home' | 'Explore'>('Home');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [backendOpen, setBackendOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<AppItem | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) {
      setError(true);
      return;
    }
    const decompressed = LZString.decompressFromEncodedURIComponent(hash);
    if (!decompressed) {
      setError(true);
      return;
    }
    if (decompressed.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(decompressed) as AppSpec;
        setSpec(parsed);
        const storageKey = `ic_app_${parsed.appName.replace(/\W+/g, '_')}`;
        const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
        setItems(saved?.items || parsed.items || []);
        setCart(saved?.cart || []);
        setLogs([`[${new Date().toLocaleTimeString()}] GET /api/items -> 200 OK`]);
      } catch {
        setError(true);
      }
    } else {
      setLegacyHtml(decompressed);
    }
  }, []);

  function syncStorage(nextItems: AppItem[], nextCart: { id: string; qty: number }[], logLine: string) {
    if (!spec) return;
    const storageKey = `ic_app_${spec.appName.replace(/\W+/g, '_')}`;
    localStorage.setItem(storageKey, JSON.stringify({ items: nextItems, cart: nextCart }));
    setLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${logLine}`, ...prev.slice(0, 20)]);
  }

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 2400);
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Invalid or empty public app link.
      </div>
    );
  }

  if (legacyHtml) {
    return (
      <iframe
        srcDoc={legacyHtml}
        title="Live App"
        sandbox="allow-scripts allow-forms allow-popups allow-modals"
        className="w-screen h-screen border-0 block"
      />
    );
  }

  if (!spec) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300 text-sm">
        Loading INFINITY CODERS AI App...
      </div>
    );
  }

  const categories = ['All', ...Array.from(new Set(items.map((i) => i.category).filter(Boolean)))];
  const filtered = items.filter((it) => {
    const matchCat = category === 'All' || it.category === category;
    const q = search.trim().toLowerCase();
    const matchQ = !q || it.title.toLowerCase().includes(q) || it.description.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const cartEntries = cart
    .map((c) => {
      const it = items.find((i) => i.id === c.id);
      return it ? { ...it, qty: c.qty } : null;
    })
    .filter(Boolean) as (AppItem & { qty: number })[];
  const totalAmount = cartEntries.reduce((s, c) => s + Number(c.price) * c.qty, 0);

  function handleAddCart(id: string) {
    const next = cart.some((c) => c.id === id)
      ? cart.map((c) => (c.id === id ? { ...c, qty: c.qty + 1 } : c))
      : [...cart, { id, qty: 1 }];
    setCart(next);
    syncStorage(items, next, 'POST /api/cart -> 200 OK');
    notify(`Added to ${spec?.actionLabel || 'Cart'}`);
  }

  function handleStepCart(id: string, delta: number) {
    const next = cart
      .map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c))
      .filter((c) => c.qty > 0);
    setCart(next);
    syncStorage(items, next, `PATCH /api/cart/${id} -> 200 OK`);
  }

  function handleCreateItem(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const created: AppItem = {
      id: `id-${Date.now()}`,
      title: String(fd.get('title') || 'New Item'),
      category: String(fd.get('category') || 'General'),
      price: Number(fd.get('price')) || 49,
      rating: '4.9',
      badge: 'New',
      imageKey: String(fd.get('imageKey') || 'laptop'),
      description: String(fd.get('description') || 'Added via INFINITY CODERS AI Backend'),
    };
    const nextItems = [created, ...items];
    setItems(nextItems);
    setCreateOpen(false);
    syncStorage(nextItems, cart, 'POST /api/items -> 201 Created');
    notify('Saved to Database!');
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setTab('Home');
              setCategory('All');
            }}
            className="flex items-center gap-2 font-extrabold text-xl text-slate-900"
          >
            <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm font-black">
              IC
            </span>
            <span>{spec.appName}</span>
          </button>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${spec.appName}...`}
            className="hidden md:block flex-1 max-w-md px-4 py-2 rounded-xl bg-slate-100 border border-slate-200 text-sm outline-none focus:bg-white focus:border-indigo-500"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('Home')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                tab === 'Home' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setTab('Explore')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                tab === 'Explore' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Explore
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-900 text-white hover:bg-slate-800"
            >
              + Add
            </button>
            <button
              type="button"
              onClick={() => setBackendOpen(true)}
              className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              API &amp; DB
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500"
            >
              {spec.actionLabel || 'Cart'} ({cartCount})
            </button>
          </div>
        </div>
      </header>

      <div className="bg-white border-b border-slate-200 px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex gap-2 overflow-x-auto">
          {categories.map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap ${
                category === cat ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {tab === 'Home' && (
        <section className="max-w-7xl mx-auto px-4 pt-6 w-full">

'use client';

import React, { useEffect, useState } from 'react';
import LZString from 'lz-string';
import { AppModals, type AppItem } from './modals';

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
  const [cart, setCart] = useState<Array<{ id: string; qty: number }>>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [tab, setTab] = useState<'Home' | 'Explore'>('Home');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'none' | 'cart' | 'create' | 'backend'>('none');
  const [selected, setSelected] = useState<AppItem | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) {
      setError(true);
      return;
    }
    const raw = LZString.decompressFromEncodedURIComponent(hash);
    if (!raw) {
      setError(true);
      return;
    }
    if (raw.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as AppSpec;
        setSpec(parsed);
        const key = `ic_app_${parsed.appName.replace(/\W+/g, '_')}`;
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        setItems(saved?.items || parsed.items || []);
        setCart(saved?.cart || []);
        setLogs([`[${new Date().toLocaleTimeString()}] GET /api/items -> 200 OK`]);
      } catch {
        setError(true);
      }
    } else {
      setLegacyHtml(raw);
    }
  }, []);

  function sync(nextItems: AppItem[], nextCart: Array<{ id: string; qty: number }>, msg: string) {
    if (!spec) return;
    const key = `ic_app_${spec.appName.replace(/\W+/g, '_')}`;
    localStorage.setItem(key, JSON.stringify({ items: nextItems, cart: nextCart }));
    setLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 20)]);
  }

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 2400);
  }

  if (error) return <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400">Invalid app link.</div>;
  if (legacyHtml) return <iframe srcDoc={legacyHtml} title="App" sandbox="allow-scripts allow-forms allow-popups allow-modals" className="w-screen h-screen border-0" />;
  if (!spec) return <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">Loading App...</div>;

  const categories = ['All', ...Array.from(new Set(items.map((i) => i.category).filter(Boolean)))];
  const filtered = items.filter((it) => {
    const okCat = category === 'All' || it.category === category;
    const q = search.trim().toLowerCase();
    const okQ = !q || it.title.toLowerCase().includes(q) || it.description.toLowerCase().includes(q);
    return okCat && okQ;
  });

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const cartList = cart
    .map((c) => {
      const it = items.find((i) => i.id === c.id);
      return it ? { ...it, qty: c.qty } : null;
    })
    .filter(Boolean) as (AppItem & { qty: number })[];
  const total = cartList.reduce((s, c) => s + Number(c.price) * c.qty, 0);

  function addCart(id: string) {
    const next = cart.some((c) => c.id === id)
      ? cart.map((c) => (c.id === id ? { ...c, qty: c.qty + 1 } : c))
      : [...cart, { id, qty: 1 }];
    setCart(next);
    sync(items, next, 'POST /api/cart -> 200 OK');
    notify(`Added to ${spec?.actionLabel || 'Cart'}`);
  }

  function stepCart(id: string, delta: number) {
    const next = cart.map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c)).filter((c) => c.qty > 0);
    setCart(next);
    sync(items, next, `PATCH /api/cart/${id} -> 200 OK`);
  }

  function checkout() {
    setCart(new Array());
    setModal('none');
    sync(items, new Array(), 'POST /api/checkout -> 201 Created');
    notify('Order confirmed!');
  }

  function addRecord(e: React.FormEvent<HTMLFormElement>) {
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
      description: String(fd.get('description') || 'Added via INFINITY CODERS AI'),
    };
    const next = [created, ...items];
    setItems(next);
    setModal('none');
    sync(next, cart, 'POST /api/items -> 201 Created');
    notify('Saved to Database!');
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 bg-white border-b shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <button type="button" onClick={() => { setTab('Home'); setCategory('All'); }} className="flex items-center gap-2 font-extrabold text-xl">
            <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm">IC</span>
            <span>{spec.appName}</span>
          </button>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${spec.appName}...`}
            className="hidden md:block flex-1 max-w-md px-4 py-2 rounded-xl bg-slate-100 border text-sm outline-none focus:bg-white focus:border-indigo-500"
          />
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setTab('Home')} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${tab === 'Home' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600'}`}>Home</button>
            <button type="button" onClick={() => setTab('Explore')} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${tab === 'Explore' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600'}`}>Explore</button>
            <button type="button" onClick={() => setModal('create')} className="px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-900 text-white">+ Add</button>
            <button type="button" onClick={() => setModal('backend')} className="px-3 py-1.5 rounded-lg text-sm font-medium border text-slate-700">API &amp; DB</button>
            <button type="button" onClick={() => setModal('cart')} className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">
              {spec.actionLabel || 'Cart'} ({cartCount})
            </button>
          </div>
        </div>
      </header>

      <div className="bg-white border-b px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex gap-2 overflow-x-auto">
          {categories.map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap ${category === cat ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {tab === 'Home' && (
        <section className="max-w-7xl mx-auto px-4 pt-6 w-full">
          <div className="rounded-3xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-700 text-white p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg">
            <div className="space-y-3 max-w-xl">
              <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-semibold uppercase">{spec.heroBadge || 'Featured'}</span>
              <h1 className="text-3xl sm:text-4xl font-extrabold">{spec.heroTitle}</h1>
              <p className="text-indigo-100 text-sm sm:text-base">{spec.heroSubtitle}</p>
              <div className="pt-2 flex gap-3">
                <button type="button" onClick={() => setTab('Explore')} className="px-5 py-2.5 rounded-xl bg-white text-indigo-700 font-bold text-sm">Explore All</button>
                <button type="button" onClick={() => setModal('create')} className="px-5 py-2.5 rounded-xl bg-indigo-500/40 border border-white/30 text-white font-semibold text-sm">+ Create Entry</button>
              </div>
            </div>
            <img src={getPhoto(spec.heroImageKey)} alt="Hero" className="w-full md:w-80 h-48 rounded-2xl object-cover border border-white/20" />
          </div>
        </section>
      )}

      <main className="max-w-7xl mx-auto px-4 py-8 flex-1 w-full">

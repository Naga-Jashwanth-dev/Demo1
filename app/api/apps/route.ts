import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import LZString from 'lz-string';
import { getChatGroqModels } from '@/lib/ai/groq';

const TAILWIND_SCRIPT = 'https://cdn.' + 'tailwindcss.com';
const LUCIDE_SCRIPT = 'https://' + 'https://unpkg.com';
const PUBLIC_BASE = 'https://' + 'infinitycoders-ai.cv/p#';

function buildFullStackAppHtml(spec: any): string {
  const safeJson = JSON.stringify(spec).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${spec.appName || 'INFINITY CODERS AI App'}</title>
  <script src="${TAILWIND_SCRIPT}"></script>
  <script src="${LUCIDE_SCRIPT}"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; }
    .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  </style>
</head>
<body class="min-h-screen flex flex-col">
  <div id="app"></div>

  <script>
    const APP_SPEC = ${safeJson};
    const STORAGE_KEY = 'ic_app_state_' + (APP_SPEC.appName || 'default').replace(/\\W+/g, '_');

    // Simulated Full-Stack Backend + LocalStorage DB
    class InfinityBackend {
      constructor() {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        this.items = saved?.items || APP_SPEC.items || [];
        this.cart = saved?.cart || [];
        this.logs = [{ time: new Date().toLocaleTimeString(), method: 'GET', path: '/api/items', status: 200 }];
      }
      save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: this.items, cart: this.cart }));
      }
      log(method, path, status = 200) {
        this.logs.unshift({ time: new Date().toLocaleTimeString(), method, path, status });
        if (this.logs.length > 25) this.logs.pop();
      }
      addItem(item) {
        const newItem = { id: 'item-' + Date.now(), rating: '4.8', badge: 'New', ...item };
        this.items.unshift(newItem);
        this.log('POST', '/api/items', 201);
        this.save();
        return newItem;
      }
      deleteItem(id) {
        this.items = this.items.filter(i => i.id !== id);
        this.log('DELETE', '/api/items/' + id, 200);
        this.save();
      }
      addToCart(id) {
        const existing = this.cart.find(c => c.id === id);
        if (existing) existing.qty += 1;
        else this.cart.push({ id, qty: 1 });
        this.log('POST', '/api/cart', 200);
        this.save();
      }
      updateQty(id, delta) {
        const entry = this.cart.find(c => c.id === id);
        if (!entry) return;
        entry.qty += delta;
        if (entry.qty <= 0) this.cart = this.cart.filter(c => c.id !== id);
        this.log('PATCH', '/api/cart/' + id, 200);
        this.save();
      }
      clearCart() {
        this.cart = [];
        this.log('POST', '/api/checkout', 201);
        this.save();
      }
    }

    const db = new InfinityBackend();
    let state = {
      tab: 'Home',
      category: 'All',
      search: '',
      cartOpen: false,
      backendOpen: false,
      createOpen: false,
      selectedItem: null,
      toast: ''
    };

    function showToast(msg) {
      state.toast = msg;
      render();
      setTimeout(() => { state.toast = ''; render(); }, 2600);
    }

    function getFilteredItems() {
      return db.items.filter(item => {
        const matchCat = state.category === 'All' || (item.category || '').toLowerCase() === state.category.toLowerCase();
        const q = state.search.trim().toLowerCase();
        const matchSearch = !q || (item.title || '').toLowerCase().includes(q) || (item.description || '').toLowerCase().includes(q);
        return matchCat && matchSearch;
      });
    }

    function render() {
      const categories = ['All', ...new Set(db.items.map(i => i.category).filter(Boolean))];
      const filtered = getFilteredItems();
      const cartCount = db.cart.reduce((sum, c) => sum + c.qty, 0);
      const cartDetails = db.cart.map(c => {
        const item = db.items.find(i => i.id === c.id);
        return item ? { ...item, qty: c.qty } : null;
      }).filter(Boolean);
      const totalAmount = cartDetails.reduce((sum, c) => sum + (Number(c.price) || 0) * c.qty, 0);

      document.getElementById('app').innerHTML = \`
        <!-- Sticky Navbar -->
        <header class="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div class="flex items-center gap-2.5 cursor-pointer" onclick="state.tab='Home'; state.category='All'; render();">
              <div class="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow">
                <i data-lucide="\${APP_SPEC.logoIcon || 'sparkles'}" class="w-5 h-5"></i>
              </div>
              <span class="font-extrabold text-xl tracking-tight text-slate-900">\${APP_SPEC.appName}</span>
            </div>

            <div class="hidden md:flex flex-1 max-w-xl relative">
              <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-3"></i>
              <input
                type="text"
                value="\${state.search.replace(/"/g, '&quot;')}"
                oninput="state.search = this.value; render();"
                placeholder="Search \${APP_SPEC.appName}..."
                class="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-100 border border-slate-200 text-sm focus:bg-white focus:border-indigo-500 outline-none"
              />
            </div>

            <nav class="flex items-center gap-2 sm:gap-3">
              <button onclick="state.tab='Home'; render();" class="px-3 py-1.5 rounded-lg text-sm font-medium \${state.tab==='Home' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}">Home</button>
              <button onclick="state.tab='Explore'; render();" class="px-3 py-1.5 rounded-lg text-sm font-medium \${state.tab==='Explore' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}">Explore</button>
              <button onclick="state.createOpen=true; render();" class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-900 text-white hover:bg-slate-800">
                <i data-lucide="plus" class="w-4 h-4"></i> Add Item
              </button>
              <button onclick="state.backendOpen=true; render();" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50">
                <i data-lucide="database" class="w-4 h-4 text-indigo-600"></i> API & DB
              </button>
              <button onclick="state.cartOpen=true; render();" class="relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500 shadow-sm">
                <i data-lucide="shopping-bag" class="w-4 h-4"></i>
                <span>\${APP_SPEC.actionLabel || 'Cart'}</span>
                <span class="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-white text-indigo-700 font-bold">\${cartCount}</span>
              </button>
            </nav>
          </div>
        </header>

        <!-- Category Bar -->
        <div class="bg-white border-b border-slate-200">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2 overflow-x-auto">
            \${categories.map(cat => \`
              <button
                onclick="state.category='\${cat}'; render();"
                class="px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition \${state.category===cat ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">
                \${cat}
              </button>
            \`).join('')}
          </div>
        </div>

        <!-- Hero Banner (Shown on Home tab) -->
        \${state.tab === 'Home' ? \`
          <section class="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
            <div class="rounded-3xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-700 text-white p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg">
              <div class="space-y-3 max-w-xl">
                <span class="inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-semibold uppercase tracking-wider">\${APP_SPEC.heroBadge || 'Featured Collection'}</span>
                <h1 class="text-3xl sm:text-4xl font-extrabold leading-tight">\${APP_SPEC.heroTitle}</h1>
                <p class="text-indigo-100 text-sm sm:text-base">\${APP_SPEC.heroSubtitle}</p>
                <div class="pt-2 flex flex-wrap gap-3">
                  <button onclick="state.tab='Explore'; render();" class="px-5 py-2.5 rounded-xl bg-white text-indigo-700 font-bold text-sm hover:bg-indigo-50 shadow">Explore All</button>
                  <button onclick="state.createOpen=true; render();" class="px-5 py-2.5 rounded-xl bg-indigo-500/40 border border-white/30 text-white font-semibold text-sm hover:bg-indigo-500/60">+ Create New Entry</button>
                </div>
              </div>
              <div class="w-full md:w-80 h-48 rounded-2xl overflow-hidden bg-white/10 border border-white/20 shadow-inner flex items-center justify-center">
                <img src="\${APP_SPEC.heroImage}" alt="Hero" onerror="this.style.display='none'" class="w-full h-full object-cover" />
              </div>
            </div>
          </section>
        \` : ''}

        <!-- Main Grid -->
        <main class="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full">
          <div class="flex items-center justify-between mb-6">
            <div>
              <h2 class="text-xl font-bold text-slate-900">\${state.category === 'All' ? 'Featured Items' : state.category}</h2>

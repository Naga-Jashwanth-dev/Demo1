'use client';

import React from 'react';

export type AppItem = {
  id: string;
  title: string;
  category: string;
  price: number;
  rating?: string;
  badge?: string;
  imageKey?: string;
  description: string;
};

type Props = {
  modal: 'none' | 'cart' | 'create' | 'backend';
  setModal: (m: 'none' | 'cart' | 'create' | 'backend') => void;
  actionLabel: string;
  cartCount: number;
  cartList: Array<AppItem & { qty: number }>;
  total: number;
  stepCart: (id: string, delta: number) => void;
  checkout: () => void;
  addRecord: (e: React.FormEvent<HTMLFormElement>) => void;
  logs: Array<string>;
  items: Array<AppItem>;
  selected: AppItem | null;
  setSelected: (it: AppItem | null) => void;
  addCart: (id: string) => void;
  getPhoto: (key?: string) => string;
};

export function AppModals(props: Props) {
  const {
    modal, setModal, actionLabel, cartCount, cartList, total,
    stepCart, checkout, addRecord, logs, items, selected, setSelected, addCart, getPhoto,
  } = props;

  return (
    <React.Fragment>
      {modal === 'cart' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="w-full max-w-md bg-white h-full p-6 flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b">
                <h3 className="font-bold text-lg">{actionLabel} ({cartCount})</h3>
                <button type="button" onClick={() => setModal('none')} className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold">✕</button>
              </div>
              <div className="py-4 space-y-3 max-h-[65vh] overflow-y-auto">
                {cartList.length === 0 ? (
                  <p className="text-sm text-slate-500">No items added yet.</p>
                ) : (
                  cartList.map((c) => (
                    <div key={c.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border">
                      <div>
                        <p className="font-semibold text-sm">{c.title}</p>
                        <p className="text-xs text-slate-500">${Number(c.price).toFixed(2)} each</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => stepCart(c.id, -1)} className="w-7 h-7 rounded bg-white border font-bold">-</button>
                        <span className="text-sm font-bold">{c.qty}</span>
                        <button type="button" onClick={() => stepCart(c.id, 1)} className="w-7 h-7 rounded bg-white border font-bold">+</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="pt-4 border-t space-y-3">
              <div className="flex justify-between font-bold text-lg">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
              <button type="button" onClick={checkout} className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold">
                Complete Checkout
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'create' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={addRecord} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-lg">Add New Record</h3>
              <button type="button" onClick={() => setModal('none')} className="font-bold">✕</button>
            </div>
            <input name="title" required placeholder="Item Title" className="w-full px-3.5 py-2 rounded-xl border text-sm" />
            <input name="category" required placeholder="Category (e.g. Electronics)" className="w-full px-3.5 py-2 rounded-xl border text-sm" />
            <input name="price" type="number" step="0.01" required placeholder="Price (e.g. 79.99)" className="w-full px-3.5 py-2 rounded-xl border text-sm" />
            <select name="imageKey" className="w-full px-3.5 py-2 rounded-xl border text-sm">
              <option value="headphones">Headphones</option>
              <option value="laptop">Laptop</option>
              <option value="phone">Phone</option>
              <option value="watch">Watch</option>
              <option value="shoes">Shoes</option>
              <option value="fashion">Fashion</option>
              <option value="home">Home</option>
              <option value="food">Food</option>
            </select>
            <textarea name="description" rows={2} placeholder="Short description" className="w-full px-3.5 py-2 rounded-xl border text-sm" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-bold">Save to Database</button>
          </form>
        </div>
      )}

      {modal === 'backend' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-slate-900 text-slate-100 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="font-bold text-indigo-400">INFINITY CODERS AI — Backend API &amp; DB</h3>
              <button type="button" onClick={() => setModal('none')} className="font-bold">✕</button>
            </div>
            <div className="bg-slate-950 p-3 rounded-xl font-mono text-xs text-emerald-400 space-y-1">
              {logs.map((l, idx) => <div key={idx}>{l}</div>)}
            </div>
            <pre className="bg-slate-950 p-3 rounded-xl font-mono text-xs text-slate-300 overflow-x-auto">
              {JSON.stringify(items, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <img src={getPhoto(selected.imageKey)} alt={selected.title} className="w-full h-56 object-cover" />
            <div className="p-6 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs font-bold text-indigo-600 uppercase">{selected.category}</span>
                  <h3 className="text-xl font-bold">{selected.title}</h3>
                </div>
                <button type="button" onClick={() => setSelected(null)} className="font-bold">✕</button>
              </div>
              <p className="text-sm text-slate-600">{selected.description}</p>
              <div className="pt-3 flex justify-between items-center">
                <span className="text-2xl font-extrabold">${Number(selected.price).toFixed(2)}</span>
                <button type="button" onClick={() => { addCart(selected.id); setSelected(null); }} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm">
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </React.Fragment>
  );
}

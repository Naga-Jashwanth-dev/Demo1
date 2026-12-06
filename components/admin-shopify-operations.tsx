'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ArrowUpRight, Boxes, ExternalLink, PackagePlus, RefreshCw, ShoppingBag, Store } from 'lucide-react'

type ShopifyLocation = { id: string; name: string }
type ShopifyVariant = {
  id: string
  title: string
  inventoryQuantity: number | null
  inventoryItem: {
    id: string
    tracked: boolean
    inventoryLevels: { nodes: Array<{ location: ShopifyLocation; quantities: Array<{ name: string; quantity: number }> }> }
  } | null
}
type ShopifyProduct = {
  id: string
  title: string
  status: string
  totalInventory: number | null
  featuredImage: { url: string; altText: string | null } | null
  variants: { nodes: ShopifyVariant[] }
}
type ShopifyOrder = {
  id: string
  name: string
  createdAt: string
  cancelledAt: string | null
  displayFinancialStatus: string | null
  displayFulfillmentStatus: string | null
  totalPriceSet: { shopMoney: { amount: string; currencyCode: string } }
}
type ShopifyResponse = { connected: false; error?: string } | { connected: true; shop: string; products: ShopifyProduct[]; orders: ShopifyOrder[] }

async function shopifyFetcher(url: string): Promise<ShopifyResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Shopify could not be reached.')
  return payload as ShopifyResponse
}

async function submitShopifyAction(input: Record<string, unknown>) {
  const response = await fetch('/api/admin/shopify', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Shopify could not complete this operation.')
  return payload
}

function formatMoney(amount: string, currencyCode: string) {
  const value = Number(amount)
  if (!Number.isFinite(value)) return `${amount} ${currencyCode}`
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode }).format(value)
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}

export function AdminShopifyOperations() {
  const [section, setSection] = useState<'products' | 'inventory' | 'orders'>('products')
  const [search, setSearch] = useState('')
  const [title, setTitle] = useState('')
  const [editingProduct, setEditingProduct] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const { data, error, isLoading, mutate } = useSWR<ShopifyResponse>('/api/admin/shopify', shopifyFetcher, { revalidateOnFocus: false })
  const products = data?.connected ? data.products : []
  const orders = data?.connected ? data.orders : []
  const normalizedSearch = search.trim().toLowerCase()
  const filteredProducts = useMemo(() => products.filter((product) => `${product.title} ${product.status}`.toLowerCase().includes(normalizedSearch)), [products, normalizedSearch])
  const filteredOrders = useMemo(() => orders.filter((order) => `${order.name} ${order.displayFinancialStatus ?? ''} ${order.displayFulfillmentStatus ?? ''}`.toLowerCase().includes(normalizedSearch)), [orders, normalizedSearch])

  async function refreshConnection() {
    setErrorMessage('')
    setNotice('')
    await mutate()
  }

  async function connectShopify() {
    setPending('connect')
    setErrorMessage('')
    try {
      const response = await fetch('/api/admin/shopify?connect=1', { credentials: 'same-origin', cache: 'no-store' })
      const payload = await response.json()
      if (!response.ok || typeof payload.authorizationUrl !== 'string') throw new Error(payload.error || 'Shopify authorization could not be started.')
      if (window.self !== window.top) window.open(payload.authorizationUrl, '_blank', 'noopener,noreferrer')
      else window.location.href = payload.authorizationUrl
    } catch (caught) {
      setErrorMessage(caught instanceof Error ? caught.message : 'Shopify authorization could not be started.')
    } finally {
      setPending(null)
    }
  }

  async function runAction(key: string, input: Record<string, unknown>, success: string) {
    setPending(key)
    setNotice('')
    setErrorMessage('')
    try {
      await submitShopifyAction(input)
      setNotice(success)
      setEditingProduct(null)
      await mutate()
    } catch (caught) {
      setErrorMessage(caught instanceof Error ? caught.message : 'Shopify could not complete this operation.')
    } finally {
      setPending(null)
    }
  }

  const connected = data?.connected === true

  return (
    <section id="admin-shopify-operations" className="admin-shopify-section" aria-labelledby="admin-shopify-title">
      <div className="admin-shopify-heading">
        <div className="admin-shopify-brandmark" aria-hidden="true"><Store /></div>
        <div className="admin-shopify-heading-copy">
          <p className="admin-kicker">COMMERCE OPERATIONS</p>
          <h2 id="admin-shopify-title">Shopify</h2>
          <p>{connected ? `Connected to ${data.shop}` : 'Manage products, stock, and incoming orders from this admin console.'}</p>
        </div>
        <div className="admin-shopify-connection">
          <span className={`admin-shopify-connection-dot ${connected ? 'is-connected' : ''}`} />
          <span>{connected ? 'Connected' : 'Not connected'}</span>
        </div>
      </div>

      {(error || errorMessage || notice) && <p className={`admin-shopify-message ${error || errorMessage ? 'is-error' : ''}`} role={error || errorMessage ? 'alert' : 'status'}>{error?.message ?? errorMessage ?? notice}</p>}

      {connected ? (
        <>
          <div className="admin-shopify-toolbar">
            <div className="admin-shopify-tabs" role="tablist" aria-label="Shopify management area">
              <button type="button" role="tab" aria-selected={section === 'products'} onClick={() => setSection('products')}><ShoppingBag aria-hidden="true" />Products <span>{products.length}</span></button>
              <button type="button" role="tab" aria-selected={section === 'inventory'} onClick={() => setSection('inventory')}><Boxes aria-hidden="true" />Inventory</button>
              <button type="button" role="tab" aria-selected={section === 'orders'} onClick={() => setSection('orders')}>Orders <span>{orders.length}</span></button>
            </div>
            <label className="admin-shopify-search"><span className="sr-only">Search Shopify records</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search this store" /></label>
          </div>

          {section === 'products' && (
            <div className="admin-shopify-content" role="tabpanel">
              <form className="admin-shopify-create" onSubmit={(event) => {
                event.preventDefault()
                if (!title.trim()) return
                void runAction('create-product', { action: 'productCreate', title }, 'Draft product created in Shopify.')
                setTitle('')
              }}>
                <label htmlFor="shopify-new-product">Add a product</label>
                <input id="shopify-new-product" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={255} placeholder="Product title" />
                <button className="admin-backup-button" type="submit" disabled={pending !== null || !title.trim()}><PackagePlus aria-hidden="true" />Create draft</button>
              </form>
              {filteredProducts.length ? (
                <div className="admin-shopify-record-list">
                  {filteredProducts.map((product) => (
                    <article className="admin-shopify-record" key={product.id}>
                      {product.featuredImage ? <img src={product.featuredImage.url} alt={product.featuredImage.altText ?? ''} loading="lazy" /> : <div className="admin-shopify-product-placeholder" aria-hidden="true"><ShoppingBag /></div>}
                      <div className="admin-shopify-record-copy">
                        <strong>{product.title}</strong>
                        <span>{product.variants.nodes.length} {product.variants.nodes.length === 1 ? 'variant' : 'variants'} · {product.totalInventory ?? '—'} in stock</span>
                      </div>
                      {editingProduct === product.id ? (
                        <form className="admin-shopify-edit" onSubmit={(event) => {
                          event.preventDefault()
                          const form = new FormData(event.currentTarget)
                          void runAction(`product:${product.id}`, { action: 'productUpdate', id: product.id, title: String(form.get('title') ?? ''), status: String(form.get('status') ?? '') }, `${product.title} updated.`)
                        }}>
                          <label className="sr-only" htmlFor={`product-title-${product.id}`}>Product title</label>
                          <input id={`product-title-${product.id}`} name="title" defaultValue={product.title} maxLength={255} required />
                          <label className="sr-only" htmlFor={`product-status-${product.id}`}>Product status</label>
                          <select id={`product-status-${product.id}`} name="status" defaultValue={product.status}>
                            <option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option>
                          </select>
                          <button className="admin-backup-button" type="submit" disabled={pending !== null}>Save</button>
                          <button className="admin-quiet-button" type="button" onClick={() => setEditingProduct(null)}>Cancel</button>
                        </form>
                      ) : (
                        <>
                          <span className={`admin-shopify-status ${product.status.toLowerCase()}`}>{product.status.toLowerCase()}</span>
                          <button className="admin-quiet-button" type="button" onClick={() => setEditingProduct(product.id)} aria-label={`Edit ${product.title}`}>Edit</button>
                        </>
                      )}
                    </article>
                  ))}
                </div>
              ) : <div className="admin-empty-state">No products match this search.</div>}
            </div>
          )}

          {section === 'inventory' && (
            <div className="admin-shopify-content" role="tabpanel">
              <p className="admin-shopify-note">Set an available quantity for a specific location. Updates use Shopify&apos;s compare-and-swap check to prevent overwriting a more recent stock change.</p>
              <div className="admin-shopify-inventory-list">
                {filteredProducts.flatMap((product) => product.variants.nodes.flatMap((variant) => {
                  const levels = variant.inventoryItem?.inventoryLevels.nodes ?? []
                  return levels.map((level) => {
                    const available = level.quantities.find((quantity) => quantity.name === 'available')?.quantity ?? 0
                    return <form className="admin-shopify-inventory-row" key={`${variant.id}:${level.location.id}`} onSubmit={(event) => {
                      event.preventDefault()
                      const form = new FormData(event.currentTarget)
                      void runAction(`inventory:${variant.id}:${level.location.id}`, {
                        action: 'inventorySet', inventoryItemId: variant.inventoryItem?.id, locationId: level.location.id,
                        quantity: Number(form.get('quantity')), changeFromQuantity: available,
                      }, `${product.title} inventory updated.`)
                    }}>
                      <div><strong>{product.title}</strong><span>{variant.title} · {level.location.name}{!variant.inventoryItem?.tracked ? ' · tracking off' : ''}</span></div>
                      <span className="admin-shopify-quantity">{available} available</span>
                      <label className="sr-only" htmlFor={`quantity-${variant.id}-${level.location.id}`}>New available quantity for {product.title}, {variant.title} at {level.location.name}</label>
                      <input id={`quantity-${variant.id}-${level.location.id}`} name="quantity" type="number" min="0" max="1000000" step="1" defaultValue={available} disabled={!variant.inventoryItem?.tracked || pending !== null} />
                      <button className="admin-backup-button is-secondary" type="submit" disabled={!variant.inventoryItem?.tracked || pending !== null}>Set</button>
                    </form>
                  })
                }))}
              </div>
            </div>
          )}

          {section === 'orders' && (
            <div className="admin-shopify-content" role="tabpanel">
              {filteredOrders.length ? (
                <div className="admin-shopify-order-list">
                  {filteredOrders.map((order) => (
                    <article className="admin-shopify-order" key={order.id}>
                      <div><strong>{order.name}</strong><span>{formatDate(order.createdAt)}</span></div>
                      <span className="admin-shopify-order-total">{formatMoney(order.totalPriceSet.shopMoney.amount, order.totalPriceSet.shopMoney.currencyCode)}</span>
                      <div className="admin-shopify-order-status"><span>{(order.displayFinancialStatus ?? 'unknown').toLowerCase()}</span><span>{(order.displayFulfillmentStatus ?? 'unfulfilled').toLowerCase()}</span></div>
                      {order.cancelledAt ? <span className="admin-shopify-status archived">Cancelled</span> : <button type="button" className="admin-delete-button" disabled={pending !== null} onClick={() => {
                        if (!window.confirm(`Cancel ${order.name}? Shopify cannot undo this. The customer will be notified, items will be restocked, and no automatic refund will be issued.`)) return
                        void runAction(`order:${order.id}`, { action: 'orderCancel', id: order.id }, `${order.name} cancellation started. No automatic refund was issued.`)
                      }}>Cancel order</button>}
                    </article>
                  ))}
                </div>
              ) : <div className="admin-empty-state">No recent orders match this search.</div>}
              <p className="admin-shopify-note">Showing the latest 50 orders. Order cancellation is irreversible and does not issue an automatic refund.</p>
            </div>
          )}
        </>
      ) : (
        <div className="admin-shopify-connect-prompt">
          <p>{isLoading ? 'Checking Shopify access…' : error ? 'Shopify data could not be loaded.' : 'Authorize the Shopify store to load live products, inventory, and orders.'}</p>
          {data?.error && <p role="alert">{data.error}</p>}
          <button className="admin-backup-button" type="button" onClick={connectShopify} disabled={pending !== null}>{pending === 'connect' ? 'Opening secure setup…' : 'Connect Shopify'}<ArrowUpRight aria-hidden="true" /></button>
          <button className="admin-quiet-button" type="button" onClick={refreshConnection} disabled={isLoading || pending !== null}><RefreshCw aria-hidden="true" />Refresh connection</button>
        </div>
      )}

      {connected && <a className="admin-shopify-store-link" href={`https://${process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN ?? ''}/admin`} target="_blank" rel="noopener noreferrer">Open Shopify Admin <ExternalLink aria-hidden="true" /></a>}
    </section>
  )
}

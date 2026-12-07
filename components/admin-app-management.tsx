'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ArrowUpRight, ExternalLink, LoaderCircle, RotateCcw, Search, ShieldCheck, SquareX, Trash2, UploadCloud, RefreshCw } from 'lucide-react'

type AdminApp = {
  id: string
  userId: string
  title: string
  prompt: string
  deploymentId: string | null
  deploymentUrl: string | null
  status: string
  createdAt: string
  updatedAt: string
  ownerName: string | null
  ownerEmail: string | null
}

type AppsResponse = { apps: AdminApp[] }
type ApiPayload = { error?: string; deleted?: boolean }

async function fetcher(url: string): Promise<AppsResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null) as AppsResponse & ApiPayload | null
  if (!response.ok) throw new Error(payload?.error || 'Generated apps could not be loaded.')
  return payload as AppsResponse
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function statusLabel(status: string) {
  if (status === 'ready') return 'Live'
  if (status === 'failed') return 'Needs attention'
  if (status === 'generating') return 'Generating'
  if (status === 'deploying') return 'Deploying'
  return status
}

export function AdminAppManagement({ embedded = false, searchQuery = '' }: { embedded?: boolean; searchQuery?: string }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const { data, error, isLoading, mutate } = useSWR<AppsResponse>('/api/admin/apps', fetcher, {
    refreshInterval: (latest) => latest?.apps.some((app) => app.status === 'generating' || app.status === 'deploying') ? 7000 : 0,
  })

  const apps = data?.apps ?? []
  const filteredApps = useMemo(() => {
    const query = (embedded ? searchQuery : search).trim().toLowerCase()
    return apps.filter((app) => {
      const matchesStatus = statusFilter === 'all' || app.status === statusFilter
      const matchesSearch = !query || `${app.title} ${app.ownerName ?? ''} ${app.ownerEmail ?? ''} ${app.prompt}`.toLowerCase().includes(query)
      return matchesStatus && matchesSearch
    })
  }, [apps, embedded, search, searchQuery, statusFilter])

  async function operate(app: AdminApp, action: 'refresh' | 'retry' | 'cancel' | 'redeploy' | 'remove-deployment' | 'delete') {
    const confirmations: Partial<Record<typeof action, string>> = {
      cancel: `Cancel the active build for “${app.title}”? This removes its v0 chat or deployment.`,
      'remove-deployment': `Remove the live Vercel deployment for “${app.title}”? The saved build record will remain.`,
      delete: `Permanently delete “${app.title}”, including its linked v0 chat and Vercel deployment?`,
    }
    if (confirmations[action] && !window.confirm(confirmations[action]!)) return

    setPendingId(app.id)
    setMessage(null)
    try {
      const isDelete = action === 'delete'
      const response = await fetch(isDelete ? `/api/admin/apps/${app.id}` : '/api/admin/apps', {
        method: isDelete ? 'DELETE' : 'PATCH',
        credentials: 'same-origin',
        headers: isDelete ? undefined : { 'Content-Type': 'application/json' },
        body: isDelete ? undefined : JSON.stringify({ appId: app.id, action }),
      })
      const payload = await response.json().catch(() => null) as ApiPayload | null
      if (!response.ok) throw new Error(payload?.error || 'The app operation failed.')
      await mutate()
      const labels = { refresh: 'Status refreshed', retry: 'Build restarted', cancel: 'Build canceled', redeploy: 'Deployment started', 'remove-deployment': 'Deployment removed', delete: 'App project deleted' }
      setMessage({ text: `${app.title}: ${labels[action]}.`, error: false })
    } catch (caught) {
      setMessage({ text: caught instanceof Error ? caught.message : 'The app operation failed.', error: true })
    } finally {
      setPendingId(null)
    }
  }

  const activeCount = apps.filter((app) => app.status === 'generating' || app.status === 'deploying').length
  const liveCount = apps.filter((app) => app.status === 'ready').length

  return (
    <section id="admin-app-operations" className={`admin-apps-card${embedded ? ' is-embedded' : ''}`} aria-labelledby="admin-apps-title">
      <div className="admin-apps-header">
        {!embedded && <div className="admin-apps-mark"><ShieldCheck aria-hidden="true" /></div>}
        <div className="admin-apps-title-group">
          <p className="admin-kicker">APP BUILDER RECORDS</p>
          <h2 id="admin-apps-title">App builders</h2>
          <p>Review generated apps, their creators, build status, and live deployments.</p>
        </div>
        <div className="admin-apps-totals" aria-label="App totals">
          <span><strong>{apps.length}</strong> projects</span>
          <span><strong>{liveCount}</strong> live</span>
          <span><strong>{activeCount}</strong> in progress</span>
        </div>
      </div>

      <div className="admin-apps-toolbar">
        {!embedded && <label className="admin-search"><Search aria-hidden="true" /><span className="sr-only">Search generated projects</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects, owners, or prompts" /></label>}
        <label className="admin-apps-filter">Status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">All statuses</option><option value="generating">Generating</option><option value="deploying">Deploying</option><option value="ready">Live</option><option value="failed">Needs attention</option>
          </select>
        </label>
        <button type="button" className="admin-quiet-button admin-apps-refresh" onClick={() => void mutate()} disabled={isLoading} aria-label="Refresh generated projects"><RefreshCw aria-hidden="true" /> Refresh</button>
      </div>

      {message && <p className={`admin-status-message ${message.error ? 'is-error' : ''}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      {error && <p className="admin-status-message is-error" role="alert">{error.message}</p>}
      {isLoading ? <div className="admin-empty-state" role="status">Loading generated projects…</div> : error ? null : filteredApps.length ? (
        <div className="admin-apps-list">
          {filteredApps.map((app) => {
            const isPending = pendingId === app.id
            const canCancel = app.status === 'generating' || app.status === 'deploying'
            return <article className="admin-app-row" key={app.id}>
              <div className="admin-app-summary">
                <div className="admin-app-primary">
                  <div className="admin-app-titleline"><h3>{app.title}</h3><span className={`admin-app-status is-${app.status}`}><i aria-hidden="true" />{statusLabel(app.status)}</span></div>
                  <p className="admin-app-owner">{app.ownerName || 'Account unavailable'} <span>{app.ownerEmail || app.userId}</span></p>
                </div>
                <div className="admin-app-created"><span>Created</span><time dateTime={app.createdAt}>{formatDate(app.createdAt)}</time></div>
                <div className="admin-app-actions">
                  {canCancel && <>
                    <button type="button" className="admin-quiet-button" onClick={() => void operate(app, 'refresh')} disabled={isPending}><RefreshCw aria-hidden="true" /> Check status</button>
                    <button type="button" className="admin-quiet-button" onClick={() => void operate(app, 'cancel')} disabled={isPending}><SquareX aria-hidden="true" /> Cancel</button>
                  </>}
                  {app.status === 'failed' && <button type="button" className="admin-quiet-button" onClick={() => void operate(app, 'retry')} disabled={isPending}><RotateCcw aria-hidden="true" /> Retry build</button>}
                  {app.status === 'ready' && <button type="button" className="admin-quiet-button" onClick={() => void operate(app, 'redeploy')} disabled={isPending}><UploadCloud aria-hidden="true" /> Redeploy</button>}
                  {app.deploymentId && <button type="button" className="admin-quiet-button" onClick={() => void operate(app, 'remove-deployment')} disabled={isPending}><ExternalLink aria-hidden="true" /> Remove deployment</button>}
                  <button type="button" className="admin-delete-button" onClick={() => void operate(app, 'delete')} disabled={isPending}><Trash2 aria-hidden="true" /> Delete</button>
                  {isPending && <LoaderCircle aria-label="Operation in progress" className="agent-spin" size={16} />}
                </div>
              </div>
              <div className="admin-app-meta">
                <details><summary>View build request</summary><p>{app.prompt}</p></details>
                {app.deploymentUrl ? <a className="admin-app-deployment" href={app.deploymentUrl} target="_blank" rel="noopener noreferrer">Open live app <ArrowUpRight aria-hidden="true" /></a> : <span className="admin-app-deployment is-muted">No live deployment</span>}
                {app.deploymentId && <span className="admin-app-deployment-id">Deployment {app.deploymentId}</span>}
              </div>
            </article>
          })}
        </div>
      ) : <div className="admin-empty-state">{apps.length ? 'No generated projects match those filters.' : 'No App Builder projects have been created yet.'}</div>}
    </section>
  )
}

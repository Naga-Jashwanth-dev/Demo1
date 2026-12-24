'use client'

import { useEffect, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Check, Clock3, Copy, ExternalLink, Globe2, LoaderCircle, WandSparkles } from 'lucide-react'
import { APP_BUILDER_PRESETS, type AppBuilderPreset } from '@/lib/app-builder-presets'
import { copyTextToClipboard } from '@/lib/copy-to-clipboard'
import type { MembershipSummary } from '@/lib/membership-types'

type GeneratedApp = {
  id: string
  title: string
  prompt: string
  deploymentUrl: string | null
  status: 'generating' | 'deploying' | 'ready' | 'failed'
  failureReason?: string | null
  createdAt: string
}

type AppListResponse = { apps: GeneratedApp[] }
type AppResponse = { app: GeneratedApp }
type ApiError = { error?: string }

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null) as T & ApiError | null
  if (!response.ok) throw new Error(payload?.error || 'Your app information could not be loaded.')
  return payload as T
}

export function AppBuilderPanel({ isSignedIn, membership, onManageMembership }: { isSignedIn: boolean; membership?: MembershipSummary | null; onManageMembership?: () => void }) {
  const [prompt, setPrompt] = useState('')
  const [title, setTitle] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [copied, setCopied] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const { data, error, isLoading, mutate } = useSWR<AppListResponse>(isSignedIn ? '/api/apps' : null, fetchJson, {
    refreshInterval: (latest) => latest?.apps.some((app) => app.status === 'generating' || app.status === 'deploying') ? 6000 : 0,
  })
    const { data: selectedData, error: selectedError } = useSWR<AppResponse>(
    isSignedIn && selectedId ? `/api/apps/${selectedId}` : null,
    fetchJson,
  )
  
  useEffect(() => {
    if (!selectedId && data?.apps[0]) setSelectedId(data.apps[0].id)
  }, [data, selectedId])

  useEffect(() => {
    if (selectedData?.app.status === 'ready' || selectedData?.app.status === 'failed') void mutate()
  }, [selectedData?.app.status, mutate])

  async function createApp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setFormError('')
    try {
      const response = await fetch('/api/apps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ prompt, title }),
      })
      const payload = await response.json().catch(() => null) as { app?: GeneratedApp; error?: string } | null
      if (!response.ok || !payload?.app) throw new Error(payload?.error || 'The app could not be started.')
      setSelectedId(payload.app.id)
      setPrompt('')
      setTitle('')
      await mutate({ apps: [payload.app, ...(data?.apps ?? [])] }, false)
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : 'The app could not be started.')
    } finally {
      setSubmitting(false)
    }
  }

  function applyPreset(preset: AppBuilderPreset) {
    setPrompt(preset.prompt)
    setFormError('')
    if (!title.trim()) setTitle(preset.title)
  }

  async function copyUrl(url: string) {
    const copiedSuccessfully = await copyTextToClipboard(url)
    if (!copiedSuccessfully) {
      setFormError('The URL could not be copied. Select and copy it manually.')
      return
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const apps = data?.apps ?? []
  const currentApp = apps.find((app) => app.id === selectedId) ?? selectedData?.app ?? null
  const isWorking = currentApp?.status === 'generating' || currentApp?.status === 'deploying'
  const hasAppBuilderQuota = !membership || (membership.plan.allowAppBuilder && membership.plan.monthlyAppLimit > membership.usage.appGenerations)
  const statusText = currentApp?.status === 'generating'
    ? 'INFINITY CODERS AI is Building your App'
      : currentApp?.status === 'deploying'
      ? 'Finishing an older deployment'
      : currentApp?.status === 'ready'
        ? 'Your share link is ready'
        : currentApp?.status === 'failed'
          ? 'This build needs another try'
          : ''

  return (
    <section className="dashboard-option-panel app-builder-panel" aria-labelledby="dashboard-option-title">
      <div className="dashboard-option-icon"><WandSparkles aria-hidden="true" size={22} /></div>
      <div className="app-builder-dashboard-bar">
        <div>
          <p className="agent-eyebrow">FROM IDEA TO LIVE APP</p>
          <h1 id="dashboard-option-title">APP BUILDER AGENT</h1>
          <p className="dashboard-option-description">Describe any kind of app — social feeds, chat, streaming, storefronts, dashboards, booking, learning, finance, games, and more. INFINITY CODERS AI builds a polished, professional UI with real photography and working interactions, then gives you a public share link on this site — every app runs inside INFINITY CODERS AI with no separate project to create.</p>
        </div>
        {isSignedIn && <button className="app-builder-history-toggle" type="button" onClick={() => setShowHistory((open) => !open)} aria-expanded={showHistory} aria-controls="app-builder-history-panel"><Clock3 aria-hidden="true" size={15} /> History</button>}
      </div>

      {!isSignedIn && <p className="app-builder-signin" role="status">Sign in to build apps and keep their history in this section. <a href="/login">Sign in or create an account</a></p>}
      <div className="app-builder-presets">
        <p className="app-builder-presets-label">Start from an app type <span>Optional — pick one, then edit the prompt</span></p>
        <div className="app-builder-preset-list" role="group" aria-label="App type presets">
          {APP_BUILDER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="app-builder-preset"
              aria-pressed={prompt === preset.prompt}
              onClick={() => applyPreset(preset)}
              disabled={submitting || !isSignedIn}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
      <form className="app-builder-form" onSubmit={createApp}>
        <label className="app-builder-label" htmlFor="app-builder-title">Project name <span>Optional</span></label>
        <input id="app-builder-title" className="app-builder-title-input" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} placeholder="e.g. Studio booking site" disabled={submitting || !isSignedIn} />
        <label className="app-builder-label" htmlFor="app-builder-prompt">What should INFINITY CODERS AI build?</label>
        <textarea id="app-builder-prompt" className="app-builder-prompt-input" value={prompt} onChange={(event) => setPrompt(event.target.value)} minLength={20} maxLength={12000} required rows={5} placeholder="Describe the audience, purpose, key features, and visual direction… e.g. “A food delivery app like Uber Eats with restaurant search, menus, cart, and order tracking”" disabled={submitting || !isSignedIn} />
        <p className="app-builder-hint">For an online store, describe a demo storefront unless you already have a live commerce provider connected.</p>
        <div className="app-builder-form-footer">
          <span>{prompt.length}/12,000 characters</span>
          <button type="submit" className="app-builder-submit" disabled={!isSignedIn || !hasAppBuilderQuota || submitting || prompt.trim().length < 20}>
            {submitting ? <LoaderCircle aria-hidden="true" className="agent-spin" size={16} /> : <WandSparkles aria-hidden="true" size={16} />}
            {submitting ? 'Starting build…' : 'Build app'}
          </button>
        </div>
      </form>

      {formError && <p className="dashboard-option-status is-error" role="alert">{formError}</p>}
      {error && <p className="dashboard-option-status is-error" role="alert">Your app library could not be loaded.</p>}
      {selectedError && <p className="dashboard-option-status is-error" role="alert">{selectedError.message}</p>}

      {isSignedIn && showHistory && <section id="app-builder-history-panel" className="app-builder-history" aria-labelledby="app-builder-history-title">
        <div className="app-builder-history-heading"><h2 id="app-builder-history-title"><Clock3 aria-hidden="true" size={15} /> App history</h2><span>{apps.length} saved</span></div>
        {isLoading ? <p className="dashboard-option-status" role="status">Loading app history…</p> : apps.length ? <ul>{apps.map((app) => (
          <li key={app.id}>
            <button type="button" onClick={() => setSelectedId(app.id)} aria-current={app.id === selectedId ? 'true' : undefined} title={`Open ${app.title}`}>
              <span>{app.title}</span><small>{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(app.createdAt))} · {app.status}</small>
            </button>
            {app.status === 'ready' && app.deploymentUrl && <a href={app.deploymentUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open public app ${app.title}`}><ExternalLink aria-hidden="true" size={14} /></a>}
          </li>
        ))}</ul> : <p className="dashboard-option-status">Apps you create will appear here.</p>}
      </section>}

      {currentApp && <div className={`app-builder-result ${currentApp.status === 'failed' ? 'is-error' : ''}`} aria-live="polite">
        <div className="app-builder-result-heading">
          <span className="app-builder-result-icon">{isWorking ? <LoaderCircle aria-hidden="true" className="agent-spin" size={17} /> : <Globe2 aria-hidden="true" size={17} />}</span>
          <div><strong>{currentApp.title}</strong><span>{statusText}</span></div>
          {isWorking && <span className="app-builder-live-indicator">Working</span>}
        </div>
        {currentApp.status === 'ready' && currentApp.deploymentUrl && <div className="app-builder-live-link">
          <a href={currentApp.deploymentUrl} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" size={15} />Open public app</a>
          <span>This public link opens on www.infinitycoders-ai.cv. Anyone with the link can view the app; its preview runs isolated from the main site.</span>
          <button type="button" onClick={() => void copyUrl(currentApp.deploymentUrl!)} aria-label={copied ? 'Public app link copied' : 'Copy public app link'}>{copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}{copied ? 'Copied' : 'Copy public link'}</button>
        </div>}
        {currentApp.status === 'failed' && <p className="app-builder-failure" role="status">{currentApp.failureReason || 'The build or deployment didn’t finish successfully. Refine the request and start a new build.'}</p>}
      </div>}

    </section>
  )
}

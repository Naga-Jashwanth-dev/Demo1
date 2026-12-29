'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Mail, RefreshCw, Search, ShieldCheck, Star } from 'lucide-react'

type FeedbackEntry = {
  id: string
  name: string | null
  email: string | null
  accountEmail: string | null
  category: string
  rating: number | null
  message: string
  page: string | null
  deliveryStatus: string
  createdAt: string
}

async function fetchFeedback(url: string): Promise<FeedbackEntry[]> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Feedback could not be loaded.')
  return (payload?.feedback ?? []) as FeedbackEntry[]
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

function deliveryLabel(status: string) {
  if (status === 'sent') return 'Emailed'
  if (status === 'failed') return 'Email failed · saved here'
  return 'Pending email'
}

export function AdminFeedbackInbox() {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/feedback', fetchFeedback, { revalidateOnFocus: false })
  const [search, setSearch] = useState('')

  const feedback = data ?? []
  const normalizedSearch = search.trim().toLowerCase()
  const filteredFeedback = normalizedSearch
    ? feedback.filter((entry) =>
        `${entry.category} ${entry.name ?? ''} ${entry.email ?? ''} ${entry.accountEmail ?? ''} ${entry.message}`
          .toLowerCase()
          .includes(normalizedSearch),
      )
    : feedback
  const pendingCount = feedback.filter((entry) => entry.deliveryStatus !== 'sent').length

  return (
    <section id="admin-feedback" className="admin-apps-card admin-feedback-card" aria-labelledby="admin-feedback-title">
      <div className="admin-apps-header">
        <div className="admin-apps-mark"><ShieldCheck aria-hidden="true" /></div>
        <div className="admin-apps-title-group">
          <p className="admin-kicker">USER FEEDBACK</p>
          <h2 id="admin-feedback-title">Feedback inbox</h2>
          <p>Every feedback response submitted from the app, saved here even when email delivery is pending.</p>
        </div>
        <div className="admin-apps-totals" aria-label="Feedback totals">
          <span><strong>{feedback.length}</strong> responses</span>
          <span><strong>{pendingCount}</strong> awaiting email</span>
        </div>
      </div>

      <div className="admin-apps-toolbar">
        <label className="admin-search">
          <Search aria-hidden="true" />
          <span className="sr-only">Search feedback</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages, people, or category" />
        </label>
        <button type="button" className="admin-quiet-button admin-apps-refresh" onClick={() => void mutate()} disabled={isLoading} aria-label="Refresh feedback responses">
          <RefreshCw aria-hidden="true" /> Refresh
        </button>
      </div>

      {error && <p className="admin-status-message is-error" role="alert">{error instanceof Error ? error.message : 'Feedback could not be loaded.'}</p>}
      {isLoading ? <div className="admin-empty-state" role="status">Loading feedback responses…</div> : error ? null : filteredFeedback.length ? (
        <div className="admin-feedback-list">
          {filteredFeedback.map((entry) => (
            <article className="admin-feedback-row" key={entry.id}>
              <div className="admin-feedback-top">
                <span className="admin-feedback-category">{entry.category}</span>
                {entry.rating ? (
                  <span className="admin-feedback-rating" aria-label={`Rated ${entry.rating} out of 5`}>
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star key={index} aria-hidden="true" fill={index < entry.rating! ? 'currentColor' : 'none'} />
                    ))}
                  </span>
                ) : null}
                <time className="admin-feedback-time" dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
              </div>
              <p className="admin-feedback-message">{entry.message}</p>
              <div className="admin-feedback-meta">
                {entry.email ? (
                  <a href={`mailto:${entry.email}?subject=${encodeURIComponent('Re: your Infinity Coders AI feedback')}`} aria-label={`Reply to ${entry.email}`}>
                    <Mail aria-hidden="true" /> {entry.name ? `${entry.name} · ${entry.email}` : entry.email}
                  </a>
                ) : entry.name ? <span>{entry.name}</span> : <span>Anonymous</span>}
                {entry.accountEmail && entry.accountEmail !== entry.email && <span>Account: {entry.accountEmail}</span>}
                {entry.page && <span>Sent from {entry.page}</span>}
                <span className={`admin-feedback-delivery is-${entry.deliveryStatus}`}>{deliveryLabel(entry.deliveryStatus)}</span>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="admin-empty-state">{feedback.length ? 'No feedback matches this search.' : 'No feedback responses have been submitted yet.'}</div>}
    </section>
  )
}

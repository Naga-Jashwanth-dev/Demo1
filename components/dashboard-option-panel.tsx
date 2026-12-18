'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { CalendarDays, Check, Copy, FileText, Library, Puzzle } from 'lucide-react'
import { ResumeBuilder } from '@/components/resume-builder'
import { AdministratorRoster } from '@/components/administrator-roster'
import { LegalPolicyLinks } from '@/components/legal-policy-page'
import { copyTextToClipboard } from '@/lib/copy-to-clipboard'
import { AppBuilderPanel } from '@/components/app-builder-panel'
import type { MembershipSummary } from '@/lib/membership-types'

type SavedResume = {
  id: string
  title: string
  updatedAt: string
  ownerUserId: string
  ownerName: string | null
  ownerEmail: string | null
}

async function fetchSavedResumes(url: string): Promise<{ resumes: SavedResume[] }> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Saved resumes could not be loaded.')
  return payload as { resumes: SavedResume[] }
}

type PortfolioHistoryItem = {
  id: string
  slug: string
  name: string
  title: string
  location: string | null
  published: boolean
  createdAt: string
  publicUrl: string | null
}

type DashboardPanelOption = 'scheduled' | 'library' | 'plugins' | 'resume-builder' | 'app-builder' | 'about'

export function DashboardOptionPanel({
  option,
  portfolios,
  isLoadingHistory,
  historyError,
  visibilityError,
  visibilityUpdatingId,
  onToggleVisibility,
  userId,
  isAdmin,
  membership,
  onOpenResumeBuilder,
  resumeId,
}: {
  option: DashboardPanelOption
  userId?: string | null
  resumeId?: string | null
  isAdmin?: boolean
  membership?: MembershipSummary | null
  onOpenResumeBuilder?: (resumeId: string) => void
  portfolios: PortfolioHistoryItem[]
  isLoadingHistory: boolean
  historyError: boolean
  visibilityError: string
  visibilityUpdatingId: string | null
  onToggleVisibility: (id: string, published: boolean) => void
}) {
  const [copiedPortfolioId, setCopiedPortfolioId] = useState<string | null>(null)
  const [copyLinkError, setCopyLinkError] = useState('')
  const { data: resumeData, error: resumeError, isLoading: isLoadingResumes } = useSWR<{ resumes: SavedResume[] }>(
    option === 'library' && userId ? '/api/resumes' : null,
    fetchSavedResumes,
    { revalidateOnFocus: true, revalidateOnMount: true },
  )
  const savedResumes = resumeData?.resumes ?? []

  async function copyPortfolioLink(portfolio: PortfolioHistoryItem) {
    if (!portfolio.publicUrl) return
    setCopyLinkError('')
    try {
      const copiedSuccessfully = await copyTextToClipboard(portfolio.publicUrl)
      if (!copiedSuccessfully) throw new Error('Clipboard unavailable')
      setCopiedPortfolioId(portfolio.id)
      window.setTimeout(() => setCopiedPortfolioId((current) => current === portfolio.id ? null : current), 1800)
    } catch {
      setCopyLinkError('The portfolio link could not be copied. Select the URL to copy it manually.')
    }
  }

  if (option === 'about') return (
    <section className="dashboard-option-panel dashboard-about-panel" aria-labelledby="dashboard-option-title">
      <p className="agent-eyebrow">INFINITY CODERS AI</p>
      <h1 id="dashboard-option-title">About</h1>
      <p className="dashboard-option-description">A practical AI workspace for turning ideas and career experience into useful work.</p>
      <div className="dashboard-about-grid">
        <article><h2>What you can do</h2><p>Chat with an AI assistant, build a resume or portfolio, create images, and turn prompts into app concepts—all from one account.</p></article>
        <article><h2>Your work stays yours</h2><p>Saved work is tied to your account. Unpublished portfolios and private records are not posted publicly. Review any portfolio before publishing; published pages can be viewed by anyone with the link.</p></article>
        <article><h2>Questions or account help?</h2><p>Reach the administrators directly. Their contact links open a message addressed to the selected administrator.</p></article>
      </div>
      <AdministratorRoster />
      <LegalPolicyLinks className="agent-legal-links" />
    </section>
  )
  if (option === 'resume-builder') return <ResumeBuilder userId={userId} isAdmin={Boolean(isAdmin)} initialResumeId={resumeId} />
  if (option === 'app-builder') return <AppBuilderPanel isSignedIn={Boolean(userId)} membership={membership} />

  if (option === 'library') {
    return (
      <section className="dashboard-option-panel" aria-labelledby="dashboard-option-title">
        <div className="dashboard-option-icon"><Library aria-hidden="true" size={22} /></div>
        <p className="agent-eyebrow">YOUR WORKSPACE</p>
        <h1 id="dashboard-option-title">Library</h1>
        <p className="dashboard-option-description">Your saved portfolios and resumes live here.</p>
        {isLoadingHistory || isLoadingResumes ? <p className="dashboard-option-status" role="status">Loading your library…</p>
          : historyError || resumeError ? <p className="dashboard-option-status is-error" role="alert">Your library could not be loaded. Refresh the page to try again.</p>
            : (
              <>
              {portfolios.length > 0 && <>
                <h2 className="dashboard-library-heading">Saved portfolios</h2>
                <ul className="dashboard-library-list">
                {portfolios.map((portfolio) => (
                  <li key={portfolio.id}>
                    <div className="dashboard-library-copy">
                      {portfolio.published
                        ? <a href={portfolio.publicUrl ?? `/${portfolio.slug}`} target="_blank" rel="noreferrer">{portfolio.name}</a>
                        : <strong>{portfolio.name}</strong>}
                      <span>{portfolio.title}{portfolio.location ? ` · ${portfolio.location}` : ''}</span>
                      {portfolio.published && portfolio.publicUrl && <a className="dashboard-library-url" href={portfolio.publicUrl} target="_blank" rel="noreferrer">{portfolio.publicUrl}</a>}
                      <small>{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(portfolio.createdAt))} · {portfolio.published ? 'Public' : 'Private'}</small>
                    </div>
                    <div className="dashboard-library-actions">
                      {portfolio.published && portfolio.publicUrl && <button
                        className="dashboard-library-copy-link"
                        type="button"
                        onClick={() => void copyPortfolioLink(portfolio)}
                        aria-label={`${copiedPortfolioId === portfolio.id ? 'Copied' : 'Copy'} URL for ${portfolio.name}`}
                      >{copiedPortfolioId === portfolio.id ? <Check aria-hidden="true" size={14} /> : <Copy aria-hidden="true" size={14} />}{copiedPortfolioId === portfolio.id ? 'Copied' : 'Copy URL'}</button>}
                      <button
                      className="dashboard-library-visibility"
                      type="button"
                      onClick={() => onToggleVisibility(portfolio.id, !portfolio.published)}
                      disabled={visibilityUpdatingId === portfolio.id}
                      aria-label={`${portfolio.published ? 'Make private' : 'Publish'} ${portfolio.name}`}
                    >{visibilityUpdatingId === portfolio.id ? 'Saving…' : portfolio.published ? 'Make private' : 'Publish'}</button>
                    </div>
                  </li>
                ))}
                </ul>
              </>}
              {savedResumes.length > 0 && <>
                <h2 className="dashboard-library-heading">Resumes</h2>
                <ul className="dashboard-library-list">
                  {savedResumes.map((resume) => (
                    <li key={resume.id}>
                      <div className="dashboard-library-copy">
                        <strong>{resume.title}</strong>
                        {isAdmin && (resume.ownerName || resume.ownerEmail) && <span>{resume.ownerName || resume.ownerEmail}</span>}
                        <small>Updated {new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(resume.updatedAt))} · Private</small>
                      </div>
                      <div className="dashboard-library-actions">
                        <FileText aria-hidden="true" size={18} />
                        <button className="dashboard-library-visibility" type="button" onClick={() => onOpenResumeBuilder?.(resume.id)}>Open resume builder</button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>}
              {portfolios.length === 0 && savedResumes.length === 0 && <p className="dashboard-option-status">Saved portfolios and resumes will appear here.</p>}
              </>
            )}
        {copyLinkError && <p className="dashboard-option-status is-error" role="alert">{copyLinkError}</p>}
        {visibilityError && <p className="dashboard-option-status is-error" role="alert">{visibilityError}</p>}
      </section>
    )
  }

  const isScheduled = option === 'scheduled'
  const Icon = isScheduled ? CalendarDays : Puzzle

  return (
    <section className="dashboard-option-panel dashboard-option-empty" aria-labelledby="dashboard-option-title">
      <div className="dashboard-option-icon"><Icon aria-hidden="true" size={22} /></div>
      <p className="agent-eyebrow">INFINITY CODERS AI</p>
      <h1 id="dashboard-option-title">{isScheduled ? 'Scheduled' : 'Plugins'}</h1>
      <p className="dashboard-option-description">
        {isScheduled
          ? 'Scheduled tasks are not available in this workspace yet. Start a chat to work with the assistant now.'
          : 'Plugins are not available in this workspace yet. Your built-in tools are ready to use in a new chat.'}
      </p>
      <span className="dashboard-option-badge">Coming soon</span>
    </section>
  )
}

'use client'

import { CalendarDays, Puzzle } from 'lucide-react'
import { LibraryPanel } from '@/components/library-panel'
import { ResumeBuilder } from '@/components/resume-builder'
import { AdministratorRoster } from '@/components/administrator-roster'
import { AdministratorsPanel } from '@/components/administrators-panel'
import { HackfinityPanel } from '@/components/hackfinity-panel'
import { LegalPolicyLinks } from '@/components/legal-policy-page'
import { AppBuilderPanel } from '@/components/app-builder-panel'
import type { MembershipSummary } from '@/lib/membership-types'

type DashboardPanelOption = 'scheduled' | 'library' | 'plugins' | 'resume-builder' | 'app-builder' | 'about' | 'hackfinity' | 'administrators'

export function DashboardOptionPanel({
  option,
  userId,
  isAdmin,
  membership,
  resumeId,
  onOpenResume,
  onOpenResumeBuilder,
  onOpenPortfolioBuilder,
  onOpenChat,
}: {
  option: DashboardPanelOption
  userId?: string | null
  resumeId?: string | null
  isAdmin?: boolean
  membership?: MembershipSummary | null
  onOpenResume?: (resumeId: string) => void
  onOpenResumeBuilder?: () => void
  onOpenPortfolioBuilder?: () => void
  onOpenChat?: () => void
}) {
  if (option === 'hackfinity') return <HackfinityPanel />
  if (option === 'administrators') return <AdministratorsPanel />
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
  if (option === 'resume-builder') return <ResumeBuilder userId={userId} isAdmin={Boolean(isAdmin)} initialResumeId={resumeId} membership={membership} />
  if (option === 'app-builder') return <AppBuilderPanel isSignedIn={Boolean(userId)} membership={membership} />

  if (option === 'library') {
    return (
      <LibraryPanel
        userId={userId}
        onOpenResume={onOpenResume}
        onOpenResumeBuilder={onOpenResumeBuilder}
        onOpenPortfolioBuilder={onOpenPortfolioBuilder}
        onOpenChat={onOpenChat}
      />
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

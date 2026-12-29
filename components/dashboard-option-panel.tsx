'use client'

import { CalendarDays, Puzzle } from 'lucide-react'
import { AboutPanel } from '@/components/about-panel'
import { LibraryPanel } from '@/components/library-panel'
import { ResumeBuilder } from '@/components/resume-builder'
import { AdministratorsPanel } from '@/components/administrators-panel'
import { HackfinityPanel } from '@/components/hackfinity-panel'
import { AppBuilderPanel } from '@/components/app-builder-panel'
import { FeedbackPanel } from '@/components/feedback-panel'
import type { MembershipSummary } from '@/lib/membership-types'

type DashboardPanelOption = 'scheduled' | 'library' | 'plugins' | 'resume-builder' | 'app-builder' | 'about' | 'hackfinity' | 'administrators' | 'feedback'

export function DashboardOptionPanel({
  option,
  userId,
  isAdmin,
  membership,
  resumeId,
  userName,
  userEmail,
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
  userName?: string
  userEmail?: string
  onOpenResume?: (resumeId: string) => void
  onOpenResumeBuilder?: () => void
  onOpenPortfolioBuilder?: () => void
  onOpenChat?: () => void
}) {
  if (option === 'feedback') return <FeedbackPanel initialName={userName} initialEmail={userEmail} />
  if (option === 'hackfinity') return <HackfinityPanel />
  if (option === 'administrators') return <AdministratorsPanel />
  if (option === 'about') return <AboutPanel />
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

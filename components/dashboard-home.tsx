'use client'

import Image from 'next/image'
import { MembershipUsageBanner, type UsageSummary } from '@/components/membership-usage-banner'
import {
  ArrowUpRight,
  BadgeCheck,
  FileText,
  Image as ImageIcon,
  Library,
  MessageSquareText,
  UserRound,
  WandSparkles,
} from 'lucide-react'
import type { DashboardOption } from '@/components/dashboard-sidebar'

const homeOptions: Array<{
  id: Exclude<DashboardOption, 'home' | 'scheduled' | 'plugins' | 'explore'>
  title: string
  description: string
  icon: typeof MessageSquareText
}> = [
  { id: 'new-chat', title: 'AI Chatbot', description: 'Ask questions, brainstorm, and get help with your work.', icon: MessageSquareText },
  { id: 'resume-builder', title: 'Resume Builder', description: 'Turn your experience into a polished resume.', icon: FileText },
  { id: 'portfolio', title: 'Portfolio Builder', description: 'Build a professional portfolio from your experience.', icon: UserRound },
  { id: 'app-builder', title: 'App Builder', description: 'Create an app from an idea with AI assistance.', icon: WandSparkles },
  { id: 'images', title: 'Images', description: 'Create and explore AI-generated images.', icon: ImageIcon },
  { id: 'library', title: 'Library', description: 'Find your saved portfolios and published pages.', icon: Library },
  { id: 'membership', title: 'Membership', description: 'Review your plan and manage workspace usage.', icon: BadgeCheck },
]

export function DashboardHome({ onSelectOption, usageByOption }: { onSelectOption: (option: DashboardOption) => void; usageByOption?: Partial<Record<DashboardOption, UsageSummary[]>> }) {
  return (
    <section className="dashboard-home" aria-labelledby="dashboard-home-title">
      <div className="dashboard-home-heading">
        <Image className="dashboard-home-mark" src="/infinity-coders-logo.png" alt="" aria-hidden="true" width={72} height={72} />
        <p className="agent-eyebrow">YOUR CREATIVE WORKSPACE</p>
        <h1 id="dashboard-home-title">INFINITY CODERS AI</h1>
        <p>Choose a workspace to get started. Your tools are all in one place.</p>
      </div>
      <div className="dashboard-home-grid" aria-label="Workspace options">
        {homeOptions.map(({ id, title, description, icon: Icon }) => (
          <div className="dashboard-home-item" key={id}>
            <button className="dashboard-home-card" type="button" onClick={() => onSelectOption(id)}>
              <span className="dashboard-home-card-icon"><Icon aria-hidden="true" size={21} strokeWidth={1.8} /></span>
              <span className="dashboard-home-card-copy">
                <strong>{title}</strong>
                <span>{description}</span>
              </span>
              <ArrowUpRight className="dashboard-home-card-arrow" aria-hidden="true" size={17} />
            </button>
            {usageByOption?.[id]?.length ? <div className="dashboard-home-usage" aria-label={`${title} plan usage`}>
              {usageByOption[id].map((usage) => <MembershipUsageBanner key={usage.label} usage={usage} onManage={() => onSelectOption('membership')} />)}
            </div> : null}
          </div>
        ))}
      </div>
    </section>
  )
}

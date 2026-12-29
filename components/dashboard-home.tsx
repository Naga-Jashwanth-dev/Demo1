'use client'

import Image from 'next/image'
import {
  ArrowUpRight,
  BadgeCheck,
  FileText,
  Image as ImageIcon,
  Library,
  MessageSquareHeart,
  MessageSquareText,
  Info,
  Rocket,
  ShieldCheck,
  UserRound,
  WandSparkles,
} from 'lucide-react'
import { LegalPolicyLinks } from '@/components/legal-policy-page'
import type { DashboardOption } from '@/components/dashboard-sidebar'
import { HACKFINITY_SITE_HOST } from '@/lib/hackfinity'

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
  { id: 'library', title: 'Library', description: 'See your saved documents, portfolios, and resumes.', icon: Library },
  { id: 'membership', title: 'Membership', description: 'Review your plan and manage workspace usage.', icon: BadgeCheck },
  { id: 'hackfinity', title: 'Hackfinity', description: `Hackathons, events, and problem statements at ${HACKFINITY_SITE_HOST}.`, icon: Rocket },
  { id: 'about', title: 'About INFINITY CODERS AI', description: 'Learn about your workspace and its features.', icon: Info },
  { id: 'administrators', title: 'Administrators', description: 'Contact the workspace administrators for account help.', icon: ShieldCheck },
  { id: 'feedback', title: 'Feedback & FAQ', description: 'Share feedback with the team and find quick answers.', icon: MessageSquareHeart },
]

export function DashboardHome({
  onSelectOption,
}: {
  onSelectOption: (option: DashboardOption) => void
}) {
  return (
    <section className="dashboard-home" aria-labelledby="dashboard-home-title">
      <div className="dashboard-home-heading">
        <Image className="dashboard-home-mark" src="/agent-logo.jpg" alt="" aria-hidden="true" width={72} height={72} loading="eager" />
        <p className="agent-eyebrow">YOUR CREATIVE WORKSPACE</p>
        <h1 id="dashboard-home-title">INFINITY <span className="dashboard-home-title-accent">CODERS AI</span></h1>
        <p>Choose a workspace to get started. Your tools are all in one place.</p>
      </div>
      <div className="dashboard-home-grid" aria-label="Workspace options">
        {homeOptions.map(({ id, title, description, icon: Icon }) => (
          <button className="dashboard-home-card" key={id} type="button" onClick={() => onSelectOption(id)}>
            <span className="dashboard-home-card-icon"><Icon aria-hidden="true" size={21} strokeWidth={1.8} /></span>
            <span className="dashboard-home-card-copy">
              <strong>{title}</strong>
              <span>{description}</span>
            </span>
            <ArrowUpRight className="dashboard-home-card-arrow" aria-hidden="true" size={17} />
          </button>
        ))}
      </div>
      <footer className="dashboard-home-footer">
        <p>A thoughtful space for your next opportunity.</p>
        <LegalPolicyLinks />
      </footer>
    </section>
  )
}

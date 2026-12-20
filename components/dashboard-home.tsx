'use client'

import Image from 'next/image'
import {
  ArrowUpRight,
  BadgeCheck,
  FileText,
  Image as ImageIcon,
  Library,
  MessageSquareText,
  Info,
  LogIn,
  LogOut,
  ShieldCheck,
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
  { id: 'library', title: 'Library', description: 'Manage workspace shortcuts and account tools.', icon: Library },
  { id: 'membership', title: 'Membership', description: 'Review your plan and manage workspace usage.', icon: BadgeCheck },
  { id: 'about', title: 'About INFINITY CODERS AI', description: 'Learn about your workspace and its features.', icon: Info },
]

export function DashboardHome({
  onSelectOption,
  isSignedIn,
  isAdmin,
  signingOut,
  onSignOut,
}: {
  onSelectOption: (option: DashboardOption) => void
  isSignedIn: boolean
  isAdmin: boolean
  signingOut: boolean
  onSignOut: () => void
}) {
  return (
    <section className="dashboard-home" aria-labelledby="dashboard-home-title">
      <div className="dashboard-home-heading">
        <Image className="dashboard-home-mark" src="/infinity-coders-logo.png" alt="" aria-hidden="true" width={72} height={72} />
        <p className="agent-eyebrow">YOUR CREATIVE WORKSPACE</p>
        <h1 id="dashboard-home-title">INFINITY CODERS AI</h1>
        <p>Choose a workspace to get started. Your tools are all in one place.</p>
      </div>
      <div className="dashboard-home-account-actions" aria-label="Account actions">
        {isSignedIn ? (
          <button className="dashboard-home-account-action" type="button" onClick={onSignOut} disabled={signingOut}>
            <LogOut aria-hidden="true" size={18} />
            <span>{signingOut ? 'Logging out…' : 'LogOut'}</span>
          </button>
        ) : (
          <a className="dashboard-home-account-action" href="/login?section=register">
            <LogIn aria-hidden="true" size={18} />
            <span>Login</span>
          </a>
        )}
        {isAdmin ? (
          <a className="dashboard-home-account-action" href="/admin">
            <ShieldCheck aria-hidden="true" size={18} />
            <span>Admin console</span>
          </a>
        ) : !isSignedIn ? (
          <a className="dashboard-home-account-action" href="/admin/login">
            <ShieldCheck aria-hidden="true" size={18} />
            <span>Administrator sign in</span>
          </a>
        ) : null}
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
    </section>
  )
}

'use client'

import { Mail, ShieldCheck } from 'lucide-react'
import { ADMINISTRATOR_CONTACTS, administratorMailtoHref } from '@/lib/auth/admin-policy'

function administratorInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

export function AdministratorsPanel() {
  return (
    <section className="dashboard-option-panel dashboard-admins-panel" aria-labelledby="dashboard-admins-title">
      <span className="dashboard-option-icon"><ShieldCheck aria-hidden="true" size={22} /></span>
      <p className="agent-eyebrow">WORKSPACE SUPPORT</p>
      <h1 id="dashboard-admins-title">Administrators</h1>
      <p className="dashboard-option-description">
        For any problems or queries about your account, membership, saved work, or this workspace, contact an administrator below. Choosing an administrator opens an email addressed to them.
      </p>
      <ul className="admin-contact-grid">
        {ADMINISTRATOR_CONTACTS.map(({ name, email }) => (
          <li className="admin-contact-card" key={email}>
            <span className="admin-contact-avatar" aria-hidden="true">{administratorInitials(name)}</span>
            <div className="admin-contact-copy">
              <strong>{name}</strong>
              <span>Workspace administrator</span>
              <a href={administratorMailtoHref(email)} aria-label={`Email ${name} at ${email}`}>
                <Mail aria-hidden="true" size={14} />
                {email}
              </a>
            </div>
          </li>
        ))}
      </ul>
      <p className="admin-contact-note">Administrator access is limited to the verified workspace administrator account and is managed from the central Admin Console.</p>
    </section>
  )
}

export function AdministratorsStrip({ onOpen }: { onOpen?: () => void }) {
  return (
    <section className="agent-admins-strip" aria-labelledby="agent-admins-strip-title">
      <div className="agent-admins-strip-heading">
        <span className="agent-admins-strip-icon"><ShieldCheck aria-hidden="true" size={16} /></span>
        <div>
          <h2 id="agent-admins-strip-title">Administrators</h2>
          <p>Need help with your account or this workspace? Contact the administrators.</p>
        </div>
      </div>
      <ul className="agent-admins-strip-list">
        {ADMINISTRATOR_CONTACTS.map(({ name, email }) => (
          <li key={email}>
            <a href={administratorMailtoHref(email)} aria-label={`Email ${name} at ${email}`} title={email}>
              <Mail aria-hidden="true" size={13} />
              <span>{name}</span>
            </a>
          </li>
        ))}
      </ul>
      {onOpen && (
        <button className="agent-admins-strip-open" type="button" onClick={onOpen}>
          View administrators
        </button>
      )}
    </section>
  )
}

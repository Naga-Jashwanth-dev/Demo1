'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { ArrowDownRight, ArrowUpRight, BadgeCheck, Ban, BriefcaseBusiness, CircleCheck, ExternalLink, FileText, Search, ShieldCheck, Users, X } from 'lucide-react'
import { ADMINISTRATOR_CONTACTS, administratorMailtoHref } from '@/lib/auth/admin-policy'
import { AdminDataBackup } from '@/components/admin-data-backup'
import { AdminMembershipManagement } from '@/components/admin-membership-management'
import { AdminResumeManagement } from '@/components/admin-resume-management'
import { AdminTemplateManagement } from '@/components/admin-template-management'
import { AdminResumeTemplateManagement } from '@/components/admin-resume-template-management'
import { AdminAppManagement } from '@/components/admin-app-management'
import { AdminFeedbackInbox } from '@/components/admin-feedback-inbox'
import { ScreenWatermark } from '@/components/screen-watermark'

type Account = {
  id: string
  name: string | null
  email: string
  phoneNumber: string | null
  role: string | null
  banned: boolean | null
  banExpires: string | null
  createdAt: string
}

type Portfolio = {
  id: string
  slug: string
  name: string
  title: string
  location: string | null
  published: boolean
  createdAt: string
  ownerUserId: string | null
  ownerName: string | null
  ownerEmail: string | null
}

type PortfolioDetail = {
  id: string
  slug: string
  name: string
  title: string
  location: string | null
  themeColor: string
  summary: string
  experience: Array<{ role: string; company: string; dates: string; description: string }>
  skills: string[]
  education: Array<{ degree: string; school: string; dates: string }>
  highlights: Array<{ title: string; evidence: string; kind?: string }>
  published: boolean
  createdAt: string
}

type ChatConversation = {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  userId: string
  ownerName: string | null
  ownerEmail: string | null
  messageCount: number
}
type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; attachmentName: string | null; createdAt: string }
type ChatDetail = { id: string; title: string; createdAt: string; updatedAt: string; ownerName: string | null; ownerEmail: string | null }
type Overview = { accounts: Account[]; portfolios: Portfolio[]; resumeCount: number }
type AppsOverview = { apps: Array<{ id: string; title: string; prompt: string; deploymentId: string | null; deploymentUrl: string | null; status: string; createdAt: string; updatedAt: string; userId: string; ownerName: string | null; ownerEmail: string | null }> }
type DetailResponse = { portfolio: PortfolioDetail }
type ChatsResponse = { conversations: ChatConversation[] }
type ChatDetailResponse = { conversation: ChatDetail; messages: ChatMessage[] }

async function readResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
      ? payload.error
      : fallbackMessage
    throw new Error(message)
  }
  if (payload === null) throw new Error(fallbackMessage)
  return payload as T
}

const fetcher = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  return readResponse<T>(response, 'Unable to load administrator data.')
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(value))
}

export function AdminDashboard({ adminName, adminEmail, adminUserId }: { adminName: string; adminEmail: string; adminUserId: string }) {
  const [tab, setTab] = useState<'portfolios' | 'accounts' | 'chats' | 'resumes' | 'apps'>('portfolios')
  const [search, setSearch] = useState('')
  const [ownerFilter, setOwnerFilter] = useState('')
  const [selectedPortfolio, setSelectedPortfolio] = useState<string | null>(null)
  const [selectedChat, setSelectedChat] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState('')
  const { data, error, isLoading, mutate } = useSWR<Overview>('/api/admin', fetcher)
  const { data: detailData, isLoading: isLoadingDetail } = useSWR<DetailResponse>(
    selectedPortfolio ? `/api/admin/portfolios/${selectedPortfolio}` : null,
    fetcher,
  )
  const { data: chatsData, error: chatsError, isLoading: isLoadingChats, mutate: mutateChats } = useSWR<ChatsResponse>('/api/admin/chats', fetcher)
  const { data: appsData } = useSWR<AppsOverview>('/api/admin/apps', fetcher)
  const { data: chatDetailData, isLoading: isLoadingChatDetail } = useSWR<ChatDetailResponse>(
    selectedChat ? `/api/admin/chats/${selectedChat}` : null,
    fetcher,
  )

  const accounts = data?.accounts ?? []
  const portfolios = data?.portfolios ?? []
  const normalizedSearch = search.trim().toLowerCase()
  const filteredAccounts = accounts.filter((account) =>
    `${account.name ?? ''} ${account.email} ${account.phoneNumber ?? ''} ${account.role ?? ''} ${account.banned ? 'suspended' : 'active'}`.toLowerCase().includes(normalizedSearch),
  )
  const filteredPortfolios = portfolios.filter((portfolio) => {
    const matchesOwner = !ownerFilter || portfolio.ownerUserId === ownerFilter
    const matchesSearch = `${portfolio.name} ${portfolio.title} ${portfolio.ownerName ?? ''} ${portfolio.ownerEmail ?? ''}`
      .toLowerCase()
      .includes(normalizedSearch)
    return matchesOwner && matchesSearch
  })
  const conversations = chatsData?.conversations ?? []
  const filteredChats = conversations.filter((conversation) =>
    `${conversation.title} ${conversation.ownerName ?? ''} ${conversation.ownerEmail ?? ''}`.toLowerCase().includes(normalizedSearch),
  )
  const publishedCount = portfolios.filter((portfolio) => portfolio.published).length
  const detail = detailData?.portfolio
  const resumeSource = detail?.highlights.find((highlight) => highlight.kind === 'resume-source')?.evidence

  async function updatePublishState(portfolio: Portfolio, published: boolean) {
    setPendingId(portfolio.id)
    setActionMessage('')
    try {
      const response = await fetch(`/api/admin/portfolios/${portfolio.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published }),
      })
      await readResponse<unknown>(response, 'Unable to update portfolio visibility.')
      await mutate()
      setActionMessage(`${portfolio.name} is now ${published ? 'published' : 'unpublished'}.`)
    } catch (caught) {
      setActionMessage(caught instanceof Error ? caught.message : 'Unable to update portfolio visibility.')
    } finally {
      setPendingId(null)
    }
  }

  async function updateAccountStatus(account: Account, banned: boolean) {
    const accountPendingId = `account:${account.id}`
    if (banned && !window.confirm(`Suspend ${account.email}? They will not be able to use this account while it is suspended.`)) return

    setPendingId(accountPendingId)
    setActionMessage('')
    try {
      const response = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: account.id, banned }),
      })
      await readResponse<unknown>(response, 'Unable to update this account.')
      await mutate()
      setActionMessage(`${account.email} is now ${banned ? 'suspended' : 'active'}.`)
    } catch (caught) {
      setActionMessage(caught instanceof Error ? caught.message : 'Unable to update this account.')
    } finally {
      setPendingId(null)
    }
  }

  async function deletePortfolio(portfolio: Portfolio) {
    const confirmed = window.confirm(`Delete ${portfolio.name}'s portfolio? This also removes its stored portrait and cannot be undone.`)
    if (!confirmed) return

    setPendingId(portfolio.id)
    setActionMessage('')
    try {
      const response = await fetch(`/api/admin/portfolios/${portfolio.id}`, { method: 'DELETE' })
      await readResponse<unknown>(response, 'Unable to delete this portfolio.')
      if (selectedPortfolio === portfolio.id) setSelectedPortfolio(null)
      await mutate()
      setActionMessage(`${portfolio.name}'s portfolio was deleted.`)
    } catch (caught) {
      setActionMessage(caught instanceof Error ? caught.message : 'Unable to delete this portfolio.')
    } finally {
      setPendingId(null)
    }
  }

  function showAccountPortfolios(account: Account) {
    setOwnerFilter(account.id)
    setSearch('')
    setTab('portfolios')
  }

  return (
    <main className="admin-shell">
      <ScreenWatermark />
      <header className="admin-topbar">
        <a className="admin-brand" href="/" aria-label="INFINITY CODERS AI workspace">INFINITY CODERS <span>AI</span></a>
        <div className="admin-topbar-account">
          <span className="admin-topbar-icon"><ShieldCheck aria-hidden="true" /></span>
          <span><strong>{adminName}</strong><small>{adminEmail}</small></span>
          <a href="/" aria-label="Return to workspace"><X aria-hidden="true" /></a>
        </div>
      </header>

      <div className="admin-content">
        <div className="admin-heading-row">
          <div>
            <p className="admin-kicker">CENTRAL ADMINISTRATION</p>
            <h1>Portfolio operations</h1>
            <p className="admin-subtitle">Manage accounts, portfolios, AI conversations, resumes, memberships, templates, and portable backups.</p>
          </div>
          <div className="admin-private-note"><ShieldCheck aria-hidden="true" /><span>Visible to administrators only</span></div>
        </div>

        <nav className="admin-operations-nav" aria-label="Admin console sections">
          <a href="#admin-portable-data">Backups</a>
          <a href="#admin-feedback">Feedback inbox</a>
          <a href="#admin-memberships">Memberships</a>
          <a href="#admin-portfolio-templates">Portfolio templates</a>
          <a href="#admin-resume-templates">Resume templates</a>
          <a href="#admin-workspace-records">Workspace records</a>
        </nav>

        <section className="admin-admins-panel" aria-labelledby="admin-admins-title">
          <div className="admin-admins-heading">
            <p className="admin-kicker">ADMINISTRATOR CONTACTS</p>
            <h2 id="admin-admins-title">Administrators</h2>
          </div>
          <ul className="admin-admins-list">
            {ADMINISTRATOR_CONTACTS.map(({ name, email }) => (
              <li key={email}>
                <ShieldCheck aria-hidden="true" />
                <span><strong><a href={administratorMailtoHref(email)} aria-label={`Email ${name} at ${email}`}>{name}</a></strong><small>{email}</small></span>
              </li>
            ))}
          </ul>
        </section>

        <section className="admin-stat-grid" aria-label="Workspace totals">
          <article className="admin-stat-card"><span className="admin-stat-icon"><Users aria-hidden="true" /></span><span className="admin-stat-label">Registered accounts</span><strong>{isLoading ? '—' : accounts.length}</strong><small>All app accounts</small></article>
          <article className="admin-stat-card"><span className="admin-stat-icon"><BriefcaseBusiness aria-hidden="true" /></span><span className="admin-stat-label">Portfolios</span><strong>{isLoading ? '—' : portfolios.length}</strong><small>Including unassigned legacy records</small></article>
          <article className="admin-stat-card"><span className="admin-stat-icon"><BadgeCheck aria-hidden="true" /></span><span className="admin-stat-label">Published</span><strong>{isLoading ? '—' : publishedCount}</strong><small>Publicly accessible with consent</small></article>
          <article className="admin-stat-card"><span className="admin-stat-icon"><Ban aria-hidden="true" /></span><span className="admin-stat-label">Suspended accounts</span><strong>{isLoading ? '—' : accounts.filter((account) => account.banned).length}</strong><small>Account access paused</small></article>
		</section>

          <AdminDataBackup onRestore={() => Promise.all([mutate(), mutateChats()])} />

          <AdminFeedbackInbox />
          <AdminMembershipManagement />
          <AdminTemplateManagement />
          <AdminResumeTemplateManagement />

		<section id="admin-workspace-records" className="admin-workspace-card" aria-labelledby="admin-records-title">
          <div className="admin-toolbar">
            <div>
              <h2 id="admin-records-title">Workspace records</h2>
              <p>Accounts and portfolios are stored centrally and linked to their creator.</p>
            </div>
            <label className="admin-search"><Search aria-hidden="true" /><span className="sr-only">Search records</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tab === 'accounts' ? 'Search people or email' : tab === 'chats' ? 'Search chats or accounts' : tab === 'resumes' ? 'Search resumes or owners' : tab === 'apps' ? 'Search app builders or owners' : 'Search portfolios or owners'} /></label>
          </div>

          <div className="admin-tabs" role="tablist" aria-label="Choose record type">
            <button type="button" role="tab" id="admin-portfolios-tab" aria-selected={tab === 'portfolios'} aria-controls="admin-records-panel" onClick={() => { setTab('portfolios'); setOwnerFilter('') }}>Portfolios <span>{portfolios.length}</span></button>
            <button type="button" role="tab" id="admin-accounts-tab" aria-selected={tab === 'accounts'} aria-controls="admin-records-panel" onClick={() => setTab('accounts')}>Registered accounts <span>{accounts.length}</span></button>
            <button type="button" role="tab" id="admin-chats-tab" aria-selected={tab === 'chats'} aria-controls="admin-records-panel" onClick={() => { setTab('chats'); setOwnerFilter('') }}>AI chats <span>{conversations.length}</span></button>
            <button type="button" role="tab" id="admin-resumes-tab" aria-selected={tab === 'resumes'} aria-controls="admin-records-panel" onClick={() => { setTab('resumes'); setOwnerFilter('') }}>Resume generators <span>{isLoading ? '—' : data?.resumeCount ?? 0}</span></button>
            <button type="button" role="tab" id="admin-apps-tab" aria-selected={tab === 'apps'} aria-controls="admin-records-panel" onClick={() => { setTab('apps'); setOwnerFilter('') }}>App builders <span>{appsData?.apps.length ?? 0}</span></button>
          </div>

          {ownerFilter && tab === 'portfolios' && (
            <div className="admin-filter-note">Showing portfolios for {accounts.find((account) => account.id === ownerFilter)?.email ?? 'this account'} <button type="button" onClick={() => setOwnerFilter('')}>Show all</button></div>
          )}
          {(error || chatsError || actionMessage) && <p className={`admin-status-message ${error || chatsError ? 'is-error' : ''}`} role={error || chatsError ? 'alert' : 'status'}>{error?.message ?? chatsError?.message ?? actionMessage}</p>}
          {isLoading ? <div className="admin-empty-state" role="status">Loading workspace records…</div> : error ? <div className="admin-empty-state">The account list could not be loaded.</div> : (
            <div className="admin-table-scroll" id="admin-records-panel" role="tabpanel" aria-labelledby={tab === 'accounts' ? 'admin-accounts-tab' : tab === 'chats' ? 'admin-chats-tab' : tab === 'resumes' ? 'admin-resumes-tab' : tab === 'apps' ? 'admin-apps-tab' : 'admin-portfolios-tab'}>
              {tab === 'apps' ? <AdminAppManagement embedded searchQuery={search} /> : tab === 'resumes' ? <AdminResumeManagement adminUserId={adminUserId} search={search} /> : tab === 'chats' ? (
                isLoadingChats ? <div className="admin-empty-state" role="status">Loading AI chat history…</div> : chatsError ? <div className="admin-empty-state">The AI chat history could not be loaded.</div> : filteredChats.length ? (
                  <table className="admin-table admin-chats-table">
                    <thead><tr><th scope="col">Conversation</th><th scope="col">Account</th><th scope="col">Messages</th><th scope="col">Last activity</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>{filteredChats.map((conversation) => (
                      <tr key={conversation.id}>
                        <td><strong>{conversation.title}</strong><span>Started {formatDate(conversation.createdAt)}</span></td>
                        <td><strong>{conversation.ownerName || 'Registered account'}</strong><span>{conversation.ownerEmail || conversation.userId}</span></td>
                        <td>{conversation.messageCount}</td>
                        <td>{formatDate(conversation.updatedAt)}</td>
                        <td><button type="button" className="admin-quiet-button" onClick={() => setSelectedChat(conversation.id)} aria-label={`Review chat from ${conversation.ownerEmail || 'this account'}`}><FileText aria-hidden="true" /> Review</button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                ) : <div className="admin-empty-state">No AI conversations match this search.</div>
              ) : tab === 'portfolios' ? (
                filteredPortfolios.length ? (
                  <table className="admin-table">
                    <thead><tr><th scope="col">Portfolio</th><th scope="col">Created by</th><th scope="col">Created</th><th scope="col">Visibility</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>{filteredPortfolios.map((portfolio) => (
                      <tr key={portfolio.id}>
                        <td><strong>{portfolio.name}</strong><span>{portfolio.title}</span></td>
                        <td>{portfolio.ownerEmail ? <><strong>{portfolio.ownerName || 'Registered account'}</strong><span>{portfolio.ownerEmail}</span></> : <span className="admin-unassigned">Legacy / unassigned</span>}</td>
                        <td>{formatDate(portfolio.createdAt)}</td>
                        <td><span className={`admin-status-pill ${portfolio.published ? 'is-published' : 'is-private'}`}><i />{portfolio.published ? 'Published' : 'Unpublished'}</span></td>
                        <td><div className="admin-row-actions">
                          <button type="button" className="admin-quiet-button" onClick={() => setSelectedPortfolio(portfolio.id)} aria-label={`Review ${portfolio.name}'s portfolio`}><FileText aria-hidden="true" /> Review</button>
                          <button type="button" className="admin-quiet-button" onClick={() => updatePublishState(portfolio, !portfolio.published)} disabled={pendingId === portfolio.id} aria-label={`${portfolio.published ? 'Unpublish' : 'Publish'} ${portfolio.name}'s portfolio`}>{portfolio.published ? <ArrowDownRight aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}{portfolio.published ? 'Unpublish' : 'Publish'}</button>
                          <button type="button" className="admin-delete-button" onClick={() => deletePortfolio(portfolio)} disabled={pendingId === portfolio.id}>Delete</button>
                        </div></td>
                      </tr>
                    ))}</tbody>
                  </table>
                ) : <div className="admin-empty-state">No portfolios match this search.</div>
              ) : (
                filteredAccounts.length ? (
                  <table className="admin-table admin-account-table">
                    <thead><tr><th scope="col">Account</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Portfolios</th><th scope="col">Registered</th><th scope="col"><span className="sr-only">Account actions</span></th></tr></thead>
                    <tbody>{filteredAccounts.map((account) => {
                      const count = portfolios.filter((portfolio) => portfolio.ownerUserId === account.id).length
                      const accountPendingId = `account:${account.id}`
                      const isCurrentAdmin = account.email.trim().toLowerCase() === adminEmail.trim().toLowerCase()
                      const isBanned = Boolean(account.banned)
                      return <tr key={account.id}>
                        <td><strong>{account.name || account.email.split('@')[0]}</strong><span>{account.email}</span>{account.phoneNumber && <span>{account.phoneNumber}</span>}</td>
                        <td><span className={`admin-role-pill ${account.role === 'admin' ? 'is-admin' : ''}`}>{account.role || 'user'}</span></td>
                        <td><span className={`admin-status-pill ${isBanned ? 'is-suspended' : 'is-active'}`}><i />{isBanned ? 'Suspended' : 'Active'}</span></td>
                        <td><button className="admin-count-link" type="button" onClick={() => showAccountPortfolios(account)}>View history · {count} {count === 1 ? 'portfolio' : 'portfolios'} <ExternalLink aria-hidden="true" /></button></td>
                        <td>{formatDate(account.createdAt)}</td>
                        <td><div className="admin-row-actions">
                          <button className="admin-quiet-button" type="button" onClick={() => updateAccountStatus(account, !isBanned)} disabled={pendingId === accountPendingId || (isCurrentAdmin && !isBanned)} aria-label={isCurrentAdmin && !isBanned ? 'Your administrator account is protected' : `${isBanned ? 'Restore' : 'Suspend'} ${account.email}`}>
                            {isBanned ? <CircleCheck aria-hidden="true" /> : <Ban aria-hidden="true" />}{isBanned ? 'Restore' : isCurrentAdmin ? 'Protected' : 'Suspend'}
                          </button>
                        </div></td>
                      </tr>
                    })}</tbody>
                  </table>
                ) : <div className="admin-empty-state">No accounts match this search.</div>
              )}
            </div>
          )}
        </section>

        {selectedChat && (
          <section className="admin-detail-panel admin-chat-detail" aria-labelledby="chat-detail-title">
            <div className="admin-detail-header"><div><p className="admin-kicker">ACCOUNT CHAT HISTORY</p><h2 id="chat-detail-title">{chatDetailData?.conversation.title ?? (isLoadingChatDetail ? 'Loading conversation…' : 'Conversation details')}</h2><p className="admin-chat-owner">{chatDetailData?.conversation.ownerEmail || 'Account unavailable'}</p></div><button type="button" className="admin-detail-close" onClick={() => setSelectedChat(null)} aria-label="Close conversation details"><X aria-hidden="true" /></button></div>
            {isLoadingChatDetail ? <p className="admin-detail-loading" role="status">Loading conversation messages…</p> : chatDetailData ? (
              <ol className="admin-chat-messages">{chatDetailData.messages.map((message) => (
                <li key={message.id} className={`admin-chat-message is-${message.role}`}>
                  <span className="admin-chat-role">{message.role === 'user' ? 'Account' : 'AI CHATBOT'} · {formatDate(message.createdAt)}</span>
                  {message.attachmentName && <span className="admin-chat-attachment">Attachment: {message.attachmentName}</span>}
                  <p>{message.content || '(empty message)'}</p>
                </li>
              ))}</ol>
            ) : <p className="admin-detail-loading">Conversation details are unavailable.</p>}
          </section>
        )}

        {selectedPortfolio && (
          <section className="admin-detail-panel" aria-labelledby="portfolio-detail-title">
            <div className="admin-detail-header"><div><p className="admin-kicker">ADMIN REVIEW</p><h2 id="portfolio-detail-title">{detail?.name ?? (isLoadingDetail ? 'Loading portfolio…' : 'Portfolio details')}</h2></div><button type="button" className="admin-detail-close" onClick={() => setSelectedPortfolio(null)} aria-label="Close portfolio details"><X aria-hidden="true" /></button></div>
            {isLoadingDetail ? <p className="admin-detail-loading" role="status">Loading portfolio details…</p> : detail ? <>
              <p className="admin-detail-title">{detail.title}{detail.location ? ` · ${detail.location}` : ''}</p>
              <p className="admin-detail-summary">{detail.summary}</p>
              <div className="admin-detail-meta"><span>{detail.experience.length} experience entries</span><span>{detail.skills.length} skills</span><span>{detail.education.length} education entries</span><span className="admin-theme-color"><i style={{ backgroundColor: detail.themeColor }} aria-hidden="true" /> Theme {detail.themeColor}</span><a href={`/${detail.slug}`} target="_blank" rel="noreferrer">Open public page <ExternalLink aria-hidden="true" /></a></div>
              <details className="admin-resume-source"><summary>View complete extracted resume text</summary><pre>{resumeSource || 'No extracted resume text is stored with this portfolio.'}</pre></details>
            </> : <p className="admin-detail-loading">Portfolio details are unavailable.</p>}
          </section>
        )}

        <footer className="admin-footer"><span>INFINITY CODERS AI</span><span>Live app data persists in connected storage. Use encrypted backups for portable copies.</span></footer>
      </div>
    </main>
  )
}

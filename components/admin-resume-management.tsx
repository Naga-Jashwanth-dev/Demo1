'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Eye, FileText, LoaderCircle, Trash2 } from 'lucide-react'
import { ResumeBuilder } from '@/components/resume-builder'
import type { ResumeContent } from '@/lib/resume-builder'

type SavedResume = {
  id: string
  ownerUserId: string
  title: string
  content: ResumeContent
  jobDescription: string | null
  atsScore: number | null
  createdAt: string
  updatedAt: string
  ownerName: string | null
  ownerEmail: string | null
}
type ResumeResponse = { resumes: SavedResume[]; accounts: Array<{ id: string; name: string; email: string }> }

async function fetchResumes(url: string): Promise<ResumeResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Resume records could not be loaded.')
  return payload as ResumeResponse
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(value))
}

export function AdminResumeManagement({ adminUserId, search }: { adminUserId: string; search: string }) {
  const { data, error, isLoading, mutate } = useSWR<ResumeResponse>('/api/resumes', fetchResumes)
  const [selected, setSelected] = useState<SavedResume | null>(null)
  const [builderOpen, setBuilderOpen] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null)
  const normalizedSearch = search.trim().toLowerCase()
  const resumes = (data?.resumes ?? []).filter((resume) => `${resume.title} ${resume.ownerName ?? ''} ${resume.ownerEmail ?? ''} ${resume.content.headline}`.toLowerCase().includes(normalizedSearch))

  async function deleteResume(resume: SavedResume) {
    if (!window.confirm(`Permanently delete “${resume.title}” for ${resume.ownerEmail ?? 'this account'}?`)) return
    setPendingId(resume.id)
    setNotice(null)
    try {
      const response = await fetch('/api/resumes', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: resume.id }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Resume could not be deleted.')
      if (selected?.id === resume.id) setSelected(null)
      await mutate()
      setNotice({ message: `“${resume.title}” was deleted.`, error: false })
    } catch (caught) {
      setNotice({ message: caught instanceof Error ? caught.message : 'Resume could not be deleted.', error: true })
    } finally {
      setPendingId(null)
    }
  }

  return (
    <div className="admin-resume-management">
      <div className="admin-toolbar">
        <div><h2 id="admin-resumes-title">Resume generators</h2><p>Review, edit, export, or remove saved resumes across member accounts.</p></div>
        <div className="admin-resume-toolbar-actions"><span className="admin-resume-count">{resumes.length} saved</span><button type="button" className="admin-quiet-button" onClick={() => setBuilderOpen((open) => !open)} aria-expanded={builderOpen}>{builderOpen ? 'Close resume editor' : 'Open resume editor'}</button></div>
      </div>
      {(error || notice) && <p className={`admin-status-message ${error || notice?.error ? 'is-error' : ''}`} role={error || notice?.error ? 'alert' : 'status'}>{error?.message ?? notice?.message}</p>}
      {isLoading ? <p className="admin-empty-state" role="status">Loading saved resumes…</p> : resumes.length ? (
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead><tr><th scope="col">Resume</th><th scope="col">Account</th><th scope="col">ATS match</th><th scope="col">Updated</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{resumes.map((resume) => (
              <tr key={resume.id}>
                <td><strong>{resume.title}</strong><span>{resume.content.headline || 'Professional resume'}</span></td>
                <td><strong>{resume.ownerName || 'Account'}</strong><span>{resume.ownerEmail || resume.ownerUserId}</span></td>
                <td>{resume.atsScore === null ? 'Not scored' : `${resume.atsScore}%`}</td>
                <td>{dateLabel(resume.updatedAt)}</td>
                <td><div className="admin-row-actions">
                  <button type="button" className="admin-quiet-button" onClick={() => setSelected((current) => current?.id === resume.id ? null : resume)} aria-expanded={selected?.id === resume.id}><Eye aria-hidden="true" />{selected?.id === resume.id ? 'Close' : 'Review'}</button>
                  <a className="admin-quiet-button" href={`/api/resumes/${resume.id}/export?format=pdf&template=modern`} target="_blank" rel="noreferrer"><FileText aria-hidden="true" />PDF</a>
                  <button type="button" className="admin-delete-button" onClick={() => void deleteResume(resume)} disabled={pendingId === resume.id}>{pendingId === resume.id ? <LoaderCircle aria-hidden="true" /> : <Trash2 aria-hidden="true" />}Delete</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="admin-empty-state">No saved resumes yet.</p>}
      {selected && <section className="admin-resume-detail" aria-labelledby="admin-resume-detail-title">
        <div className="admin-detail-header"><div><p className="admin-kicker">RESUME REVIEW</p><h3 id="admin-resume-detail-title">{selected.title}</h3><p>{selected.ownerName || 'Account'} · {selected.ownerEmail || selected.ownerUserId}</p></div><button type="button" className="admin-detail-close" onClick={() => setSelected(null)} aria-label="Close resume details">×</button></div>
        <dl className="admin-resume-detail-grid"><div><dt>Candidate</dt><dd>{selected.content.fullName || 'Not provided'}</dd></div><div><dt>Target role</dt><dd>{selected.content.headline || 'Not provided'}</dd></div><div><dt>ATS match</dt><dd>{selected.atsScore === null ? 'Not scored' : `${selected.atsScore}%`}</dd></div><div><dt>Updated</dt><dd>{dateLabel(selected.updatedAt)}</dd></div></dl>
        <p className="admin-resume-summary">{selected.content.summary || selected.content.objective || 'No summary provided.'}</p>
      </section>}
      {builderOpen && <div className="admin-resume-builder"><ResumeBuilder userId={adminUserId} isAdmin /></div>}
    </div>
  )
}

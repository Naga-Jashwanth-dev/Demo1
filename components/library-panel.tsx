'use client'

import useSWR from 'swr'
import {
  ArrowUpRight,
  Clock3,
  Download,
  FileSpreadsheet,
  FileText,
  Library,
  LoaderCircle,
  Presentation,
  UserRound,
} from 'lucide-react'
import type { LibraryDocumentFormat, LibraryResponse } from '@/lib/library'

type LibraryPanelProps = {
  userId?: string | null
  onOpenResume?: (resumeId: string) => void
  onOpenResumeBuilder?: () => void
  onOpenPortfolioBuilder?: () => void
  onOpenChat?: () => void
}

const documentIcons: Record<LibraryDocumentFormat, typeof FileText> = {
  pdf: FileText,
  txt: FileText,
  docx: FileText,
  xlsx: FileSpreadsheet,
  pptx: Presentation,
}

async function fetchLibrary(url: string): Promise<LibraryResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Your library could not be loaded.')
  return payload as LibraryResponse
}

function formatLibraryDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unknown date'
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date)
}

export function LibraryPanel({
  userId,
  onOpenResume,
  onOpenResumeBuilder,
  onOpenPortfolioBuilder,
  onOpenChat,
}: LibraryPanelProps) {
  const { data, error, isLoading, mutate } = useSWR<LibraryResponse>(userId ? '/api/library' : null, fetchLibrary, {
    revalidateOnFocus: true,
  })

  const documents = data?.documents ?? []
  const portfolioItems = data?.portfolios ?? []
  const resumeItems = data?.resumes ?? []

  return (
    <section className="dashboard-option-panel library-panel" aria-labelledby="library-title">
      <div className="dashboard-option-icon"><Library aria-hidden="true" size={22} /></div>
      <p className="agent-eyebrow">YOUR WORKSPACE</p>
      <h1 id="library-title">Library</h1>
      <p className="dashboard-option-description">Every document, portfolio, and resume created on your account is saved here.</p>

      {!userId ? (
        <div className="library-signin">
          <p>Sign in to see the documents, portfolios, and resumes saved to your account.</p>
          <a href="/login">Sign in or create an account</a>
        </div>
      ) : isLoading ? (
        <p className="library-status" role="status">
          <LoaderCircle size={15} className="agent-spin" aria-hidden="true" /> Loading your library…
        </p>
      ) : error || !data ? (
        <div className="library-error" role="alert">
          <p>Your library could not be loaded right now. Try again in a moment.</p>
          <button className="library-retry" type="button" onClick={() => void mutate()}>Try again</button>
        </div>
      ) : (
        <div className="library-sections">
          <section className="library-section" aria-labelledby="library-documents-title">
            <div className="library-section-head">
              <div>
                <h2 id="library-documents-title">Documents</h2>
                <p>PDFs, Word files, spreadsheets, slides, and text documents generated in chat.</p>
              </div>
              <div className="library-section-head-actions">
                <span className="library-count" aria-label={`${documents.length} documents`}>{documents.length}</span>
                {onOpenChat && (
                  <button className="library-link-button" type="button" onClick={onOpenChat}>Create a document</button>
                )}
              </div>
            </div>
            {documents.length ? (
              <ul className="library-list">
                {documents.map((document) => {
                  const Icon = documentIcons[document.format]
                  return (
                    <li className="library-item" key={document.id}>
                      <span className="library-item-icon" aria-hidden="true"><Icon size={18} /></span>
                      <div className="library-item-copy">
                        <strong title={document.filename}>{document.filename}</strong>
                        <span>{document.formatLabel}</span>
                        <small>
                          <Clock3 size={11} aria-hidden="true" /> {formatLibraryDate(document.createdAt)}
                        </small>
                      </div>
                      <a className="library-item-action" href={document.downloadUrl} target="_blank" rel="noreferrer">
                        <Download size={14} aria-hidden="true" /> Open
                      </a>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="library-empty">Documents you generate in chat are saved here for your account.</p>
            )}
          </section>

          <section className="library-section" aria-labelledby="library-portfolios-title">
            <div className="library-section-head">
              <div>
                <h2 id="library-portfolios-title">Portfolios</h2>
                <p>Published and private portfolios generated from your resume.</p>
              </div>
              <div className="library-section-head-actions">
                <span className="library-count" aria-label={`${portfolioItems.length} portfolios`}>{portfolioItems.length}</span>
                {onOpenPortfolioBuilder && (
                  <button className="library-link-button" type="button" onClick={onOpenPortfolioBuilder}>Portfolio Builder</button>
                )}
              </div>
            </div>
            {portfolioItems.length ? (
              <ul className="library-list">
                {portfolioItems.map((portfolio) => (
                  <li className="library-item" key={portfolio.id}>
                    <span className="library-item-icon" aria-hidden="true"><UserRound size={18} /></span>
                    <div className="library-item-copy">
                      <strong>{portfolio.name}</strong>
                      <span>{portfolio.title}{portfolio.location ? ` · ${portfolio.location}` : ''}</span>
                      <small>
                        {portfolio.templateName} template · {formatLibraryDate(portfolio.createdAt)} · {portfolio.published ? 'Public' : 'Private'}
                      </small>
                    </div>
                    {portfolio.publicUrl ? (
                      <a className="library-item-action" href={portfolio.publicUrl} target="_blank" rel="noreferrer">
                        <ArrowUpRight size={14} aria-hidden="true" /> Open
                      </a>
                    ) : (
                      <span className="library-item-state">{portfolio.published ? 'Ready to share' : 'Private'}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="library-empty">Portfolios you create in Portfolio Builder are saved here for your account.</p>
            )}
          </section>

          <section className="library-section" aria-labelledby="library-resumes-title">
            <div className="library-section-head">
              <div>
                <h2 id="library-resumes-title">Resumes</h2>
                <p>Resumes generated or edited in Resume Builder.</p>
              </div>
              <div className="library-section-head-actions">
                <span className="library-count" aria-label={`${resumeItems.length} resumes`}>{resumeItems.length}</span>
                {onOpenResumeBuilder && (
                  <button className="library-link-button" type="button" onClick={onOpenResumeBuilder}>Resume Builder</button>
                )}
              </div>
            </div>
            {resumeItems.length ? (
              <ul className="library-list">
                {resumeItems.map((resume) => (
                  <li className="library-item" key={resume.id}>
                    <span className="library-item-icon" aria-hidden="true"><FileText size={18} /></span>
                    <div className="library-item-copy">
                      <strong>{resume.title}</strong>
                      <span>{resume.atsScore === null ? 'Saved resume' : `Keyword coverage ${resume.atsScore}%`}</span>
                      <small>Updated {formatLibraryDate(resume.updatedAt)}</small>
                    </div>
                    <button
                      className="library-item-action"
                      type="button"
                      onClick={() => onOpenResume?.(resume.id)}
                      disabled={!onOpenResume}
                    >
                      Open in builder
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="library-empty">Resumes you save in Resume Builder are saved here for your account.</p>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

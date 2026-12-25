'use client'

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Check, Clock3, FileText, LoaderCircle, Lock, Plus, Save, Sparkles, Target, Trash2, X } from 'lucide-react'
import useSWR from 'swr'
import { ResumePreview } from '@/components/resume-preview'
import { calculateKeywordCoverage, emptyResumeContent, resumeContentSchema, type ResumeContent } from '@/lib/resume-builder'
import { supportedResumeExtensions } from '@/lib/resume-file-types'
import {
  buildResumeTemplateOfferings,
  defaultResumeTemplateId,
  getResumeTemplateDefinition,
  getResumeTemplatePlanLabel,
  resolveResumeTemplateId,
  type ResumeTemplateId,
  type ResumeTemplateOffering,
} from '@/lib/resume-templates'
import type { MembershipSummary } from '@/lib/membership-types'

type ResumeAccount = { id: string; name: string; email: string }
type SavedResume = {
  id: string
  ownerUserId: string
  title: string
  template?: string
  content: ResumeContent
  jobDescription: string | null
  atsScore: number | null
  createdAt: string
  updatedAt: string
  ownerName: string | null
  ownerEmail: string | null
}
type ResumeResponse = { resumes: SavedResume[]; accounts: ResumeAccount[] }
type ResumeTemplatesResponse = { templates: ResumeTemplateOffering[] }
type GeneratedResume = { title: string; template?: string; content: ResumeContent; atsScore: number | null; jobDescription: string | null }
const commaSeparatedFields = ['skills', 'programmingLanguages', 'frameworks', 'tools', 'softSkills', 'languages', 'awards', 'achievements', 'internships', 'volunteerExperience'] as const
type CommaSeparatedField = typeof commaSeparatedFields[number]
type CommaSeparatedInputs = Record<CommaSeparatedField, string>

function toCommaSeparatedInputs(content: ResumeContent): CommaSeparatedInputs {
  return Object.fromEntries(commaSeparatedFields.map((key) => [key, content[key].join(', ')])) as CommaSeparatedInputs
}

async function fetchResumes(url: string): Promise<ResumeResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error || 'Saved resumes could not be loaded.')
  return result as ResumeResponse
}

async function fetchResumeTemplates(url: string): Promise<ResumeTemplatesResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error || 'Resume templates could not be loaded.')
  return result as ResumeTemplatesResponse
}

export function ResumeBuilder({ userId, isAdmin, initialResumeId, membership }: { userId?: string | null; isAdmin: boolean; initialResumeId?: string | null; membership?: MembershipSummary | null }) {
  const planLabel = membership?.plan.displayName ?? 'Free'
  const { data, error: historyError, isLoading: isLoadingHistory, mutate } = useSWR<ResumeResponse>(userId ? '/api/resumes' : null, fetchResumes)
  const { data: templateData } = useSWR<ResumeTemplatesResponse>(userId ? '/api/resumes/templates' : null, fetchResumeTemplates)
  const [ownerUserId, setOwnerUserId] = useState(userId ?? '')
  const [selectedId, setSelectedId] = useState('')
  const [title, setTitle] = useState('Untitled resume')
  const [content, setContent] = useState<ResumeContent>(emptyResumeContent)
  const [commaSeparatedInputs, setCommaSeparatedInputs] = useState<CommaSeparatedInputs>(() => toCommaSeparatedInputs(emptyResumeContent))
  const [jobDescription, setJobDescription] = useState('')
  const [sourceNotes, setSourceNotes] = useState('')
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const resumeFileInputRef = useRef<HTMLInputElement>(null)
  const loadedResumeIdRef = useRef<string | null>(null)
  const [template, setTemplate] = useState<ResumeTemplateId>(defaultResumeTemplateId)
  const [activeStep, setActiveStep] = useState(1)
  const [showHistory, setShowHistory] = useState(false)
  const [busy, setBusy] = useState<'generate' | 'save' | 'delete' | 'pdf' | 'docx' | 'objective' | 'summary' | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const planCode = membership?.planCode ?? membership?.plan.code ?? 'FREE'
  const templateOfferings = templateData?.templates ?? buildResumeTemplateOfferings({ planCode, isAdmin })
  const templateName = (id: ResumeTemplateId) => templateOfferings.find((option) => option.id === id)?.name ?? getResumeTemplateDefinition(id).name
  function allowedTemplate(value: unknown): ResumeTemplateId {
    const resolved = resolveResumeTemplateId(value)
    if (templateOfferings.some((option) => option.id === resolved && option.available)) return resolved
    return templateOfferings.find((option) => option.available)?.id ?? defaultResumeTemplateId
  }

  function openSavedResume(savedResume: SavedResume) {
    const parsedContent = resumeContentSchema.parse(savedResume.content)
    loadedResumeIdRef.current = savedResume.id
    if (isAdmin) setOwnerUserId(savedResume.ownerUserId)
    setSelectedId(savedResume.id)
    setTitle(savedResume.title)
    setTemplate(allowedTemplate(savedResume.template))
    setContent(parsedContent)
    setCommaSeparatedInputs(toCommaSeparatedInputs(parsedContent))
    setJobDescription(savedResume.jobDescription ?? '')
    setSourceNotes('')
    setResumeFile(null)
    if (resumeFileInputRef.current) resumeFileInputRef.current.value = ''
    setError('')
    setNotice('')
  }

  useEffect(() => {
    if (isAdmin && !ownerUserId && data?.accounts.length) setOwnerUserId(data.accounts[0].id)
    if (!isAdmin && userId && ownerUserId !== userId) setOwnerUserId(userId)
  }, [data?.accounts, isAdmin, ownerUserId, userId])

  useEffect(() => {
    const savedResume = data?.resumes.find((resume) => resume.id === initialResumeId)
    if (!savedResume || loadedResumeIdRef.current === savedResume.id) return
    openSavedResume(savedResume)
  }, [data?.resumes, initialResumeId, isAdmin])

  useEffect(() => {
    if (!templateData) return
    const offerings = templateData.templates
    if (offerings.some((option) => option.id === template && option.available)) return
    const fallback = offerings.find((option) => option.available)?.id
    if (fallback && fallback !== template) setTemplate(fallback)
  }, [templateData, template])

  const liveAtsScore = calculateKeywordCoverage(jobDescription, content)

  function startNewResume(targetOwnerId = ownerUserId) {
    const account = isAdmin ? data?.accounts.find((item) => item.id === targetOwnerId) : undefined
    setSelectedId('')
    setTitle('Untitled resume')
    const newContent = { ...emptyResumeContent, fullName: account?.name ?? '', email: account?.email ?? '' }
    setContent(newContent)
    setCommaSeparatedInputs(toCommaSeparatedInputs(newContent))
    setJobDescription('')
    setSourceNotes('')
    setResumeFile(null)
    if (resumeFileInputRef.current) resumeFileInputRef.current.value = ''
    setError('')
    setNotice('')
  }

  function updateContent<K extends keyof ResumeContent>(key: K, value: ResumeContent[K]) {
    setContent((current) => ({ ...current, [key]: value }))
  }

  function updateCommaSeparatedField(key: CommaSeparatedField, value: string) {
    setCommaSeparatedInputs((current) => ({ ...current, [key]: value }))
    updateContent(key, value.split(',').map((item) => item.trim()).filter(Boolean))
  }

  async function suggestResumeField(field: 'objective' | 'summary') {
    setBusy(field)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/resumes/suggestions', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ field, content, jobDescription }),
      })
      const result = await response.json().catch(() => null) as { suggestion?: string; error?: string } | null
      if (!response.ok || !result?.suggestion) throw new Error(result?.error || 'A suggestion could not be generated.')
      updateContent(field, result.suggestion)
      setNotice(`${field === 'objective' ? 'Career objective' : 'Professional summary'} suggestion added. Review and edit it before saving.`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'A suggestion could not be generated.')
    } finally {
      setBusy(null)
    }
  }

  async function generateResume(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!resumeFile && sourceNotes.trim().length < 20) {
      setError('Add at least 20 characters of experience notes or upload an existing resume to generate a draft.')
      setNotice('')
      return
    }
    setBusy('generate')
    setError('')
    setNotice('')
    const requestedTemplate = allowedTemplate(template)
    try {
      const makeFormData = () => {
        const form = new FormData()
        if (resumeFile) form.set('resume', resumeFile)
        form.set('notes', sourceNotes)
        form.set('jobDescription', jobDescription)
        form.set('template', requestedTemplate)
        if (isAdmin && ownerUserId) form.set('ownerUserId', ownerUserId)
        return form
      }
      let response: Response | undefined
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          response = await fetch('/api/resumes/generate', { method: 'POST', credentials: 'same-origin', body: makeFormData() })
          break
        } catch (caught) {
          if (!(caught instanceof TypeError) || attempt === 1) throw caught
          await new Promise((resolve) => window.setTimeout(resolve, 800))
        }
      }
      if (!response) throw new Error('The resume service could not be reached. Your selected file is still attached; check your connection and try again.')
      const result = await response.json().catch(() => null) as GeneratedResume & { error?: string } | null
      if (!response.ok || !result?.content) throw new Error(result?.error || 'Resume generation failed. Try again.')
      const generatedTemplate = allowedTemplate(result.template ?? requestedTemplate)
      setTemplate(generatedTemplate)
      setContent(result.content)
      setCommaSeparatedInputs(toCommaSeparatedInputs(result.content))
      setTitle(result.title || 'Professional resume')
      setSelectedId('')
      setNotice(result.atsScore === null
        ? `Draft generated in the ${templateName(generatedTemplate)} template. Save this resume to keep it in your account.`
        : `Draft generated in the ${templateName(generatedTemplate)} template. Keyword coverage: ${result.atsScore}%. Save this resume to keep it in your account.`)
    } catch (caught) {
      setError(caught instanceof TypeError
        ? 'The resume service could not be reached after retrying. Your selected file is still attached; check your connection and try again.'
        : caught instanceof Error ? caught.message : 'Resume generation failed. Try again.')
    } finally {
      setBusy(null)
    }
  }

  async function saveResume(): Promise<string | null> {
    if (isAdmin && !ownerUserId) {
      setError('Choose an account before saving this resume.')
      return null
    }
    setBusy('save')
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/resumes', {
        method: selectedId ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(selectedId ? { id: selectedId } : {}),
          ...(isAdmin ? { ownerUserId } : {}),
          title,
          template,
          content,
          jobDescription: jobDescription || null,
        }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok || !result?.resume) throw new Error(result?.error || 'Resume could not be saved.')
      setSelectedId(result.resume.id)
      await mutate()
      setNotice('Resume saved securely to the account.')
      return result.resume.id
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Resume could not be saved.')
      return null
    } finally {
      setBusy(null)
    }
  }

  async function deleteResume() {
    if (!selectedId || !window.confirm('Delete this saved resume? This cannot be undone.')) return
    setBusy('delete')
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/resumes', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedId }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || 'Resume could not be deleted.')
      startNewResume()
      await mutate()
      setNotice('Resume deleted.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Resume could not be deleted.')
    } finally {
      setBusy(null)
    }
  }

  async function downloadResume(format: 'pdf' | 'docx') {
    const resumeId = await saveResume()
    if (!resumeId) return
    setBusy(format)
    setError('')
    try {
      const response = await fetch(`/api/resumes/${resumeId}/export?format=${format}&template=${template}`, { credentials: 'same-origin' })
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.error || 'The resume export could not be prepared.')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${title.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'resume'}.${format}`
      document.body.append(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The resume export could not be prepared.')
    } finally {
      setBusy(null)
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    if (file && file.size > 3 * 1024 * 1024) {
      event.target.value = ''
      setResumeFile(null)
      setError('Choose a resume smaller than 3 MB.')
      return
    }
    setError('')
    setResumeFile(file)
  }

  if (!userId) {
    return <section className="resume-builder"><h1>ATS Resume Builder</h1><p className="resume-builder-status">Sign in to create and manage resumes.</p></section>
  }

  return (
    <section className="resume-builder" aria-labelledby="resume-builder-title">
      <header className="resume-builder-header">
        <div>
          <p className="resume-builder-kicker">INFINITY CODERS AI · CAREER TOOLS</p>
          <h1 id="resume-builder-title">INFINITY CODERS – ATS Resume Builder</h1>
          <p>Build a professional, ATS-ready resume with a polished template and editable live preview. Your details stay in your account.</p>
          <ul className="resume-builder-benefits" aria-label="Resume builder features"><li><Check aria-hidden="true" /> ATS-friendly</li><li><Check aria-hidden="true" /> Professional templates</li><li><Check aria-hidden="true" /> PDF & Word downloads</li><li><Check aria-hidden="true" /> Saved in your account</li></ul>
        </div>
        <div className="resume-builder-hero-art" aria-hidden="true"><div className="resume-builder-art-sheet"><FileText /><i /><i /><i /></div><div className="resume-builder-art-spark"><Sparkles /></div></div>
        <div className="resume-builder-header-actions">
          <button className="resume-builder-button resume-builder-button-secondary" type="button" onClick={() => setShowHistory((open) => !open)} aria-expanded={showHistory} aria-controls="resume-history-panel"><Clock3 aria-hidden="true" /> History</button>
          <button className="resume-builder-button resume-builder-button-secondary" type="button" onClick={() => startNewResume()}><Plus aria-hidden="true" /> New resume</button>
        </div>
      </header>

      {showHistory && <section id="resume-history-panel" className="resume-builder-history" aria-labelledby="resume-history-title">
        <div className="resume-builder-history-heading"><h2 id="resume-history-title"><Clock3 aria-hidden="true" /> Resume history</h2><span>{data?.resumes.length ?? 0} saved</span></div>
        {historyError ? <p className="resume-builder-history-status is-error" role="alert">Resume history could not be loaded. Refresh to try again.</p>
          : isLoadingHistory ? <p className="resume-builder-history-status" role="status">Loading resume history…</p>
            : data?.resumes.length ? <ul>{data.resumes.map((savedResume) => (
              <li key={savedResume.id}>
                <button type="button" className={selectedId === savedResume.id ? 'is-selected' : ''} aria-current={selectedId === savedResume.id ? 'true' : undefined} onClick={() => openSavedResume(savedResume)}>
                  <FileText aria-hidden="true" /><span><strong>{savedResume.title}</strong><small>Updated {new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(savedResume.updatedAt))} · {templateName(resolveResumeTemplateId(savedResume.template))}{isAdmin && savedResume.ownerName ? ` · ${savedResume.ownerName}` : ''}</small></span>
                </button>
              </li>
            ))}</ul> : <p className="resume-builder-history-status">Resumes you save will appear here.</p>}
      </section>}

      {isAdmin && (
        <label className="resume-builder-field resume-builder-account">
          <span>Manage account</span>
          <select value={ownerUserId} onChange={(event) => { setOwnerUserId(event.target.value); startNewResume(event.target.value) }}>
            <option value="">Choose a user account</option>
            {(data?.accounts ?? []).map((account) => <option value={account.id} key={account.id}>{account.name} · {account.email}</option>)}
          </select>
        </label>
      )}

      <nav className="resume-builder-steps" aria-label="Resume workflow">
        {[
          ['Your details', 'resume-editor'],
          ['Template & customization', 'resume-templates'],
          ['Preview & edit', 'resume-preview'],
          ['Download', 'resume-download'],
        ].map(([label, target], index) => (
          <button className={activeStep === index + 1 ? 'is-current' : ''} type="button" key={target} aria-current={activeStep === index + 1 ? 'step' : undefined} onClick={() => { setActiveStep(index + 1); document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}><i>{index + 1}</i><strong>{label}</strong></button>
        ))}
      </nav>

      <div className="resume-builder-layout">
        <div className="resume-builder-workspace">
          <form className="resume-builder-generator" onSubmit={generateResume}>
            <div className="resume-builder-section-heading"><div><Sparkles aria-hidden="true" /><h2>Generate a first draft</h2></div><span aria-label={`Current plan: ${planLabel}`}>{planLabel}</span></div>
            <label className="resume-builder-field">
              <span>Upload an existing resume <small>(optional)</small></span>
              <input ref={resumeFileInputRef} type="file" accept={supportedResumeExtensions.map((extension) => `.${extension}`).join(',')} onChange={onFileChange} />
            </label>
            {resumeFile && <div className="resume-builder-file-note"><span>{resumeFile.name}</span><button type="button" onClick={() => { setResumeFile(null); if (resumeFileInputRef.current) resumeFileInputRef.current.value = ''; setError('') }} aria-label={`Remove uploaded document ${resumeFile.name}`} title="Remove uploaded document"><X aria-hidden="true" />Remove file</button></div>}
            <label className="resume-builder-field">
              <span>Experience notes <small>(or add a resume above; enter at least 20 characters)</small></span>
              <textarea value={sourceNotes} onChange={(event) => setSourceNotes(event.target.value)} maxLength={5000} rows={3} placeholder="Roles, projects, skills, achievements, or details you want included" />
            </label>
            <label className="resume-builder-field">
              <span>Target job description <small>(optional)</small></span>
              <textarea value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} maxLength={12000} rows={3} placeholder="Paste the role requirements to highlight relevant verified experience" />
            </label>
            <fieldset className="resume-builder-template-field resume-builder-field-wide">
              <legend>
                <span>Generate using template</span>
                <small>Pick the layout for this resume. The draft is generated in the template you choose here.</small>
              </legend>
              <div className="resume-generate-templates">
                {templateOfferings.map((option) => {
                  const optionId = `resume-generate-template-${option.id}`
                  const selected = template === option.id
                  return (
                    <label key={option.id} htmlFor={optionId} className={`resume-generate-template${selected ? ' is-selected' : ''}${option.available ? '' : ' is-locked'}`}>
                      <input
                        id={optionId}
                        type="radio"
                        name="resumeTemplate"
                        value={option.id}
                        checked={selected}
                        disabled={!option.available || busy !== null}
                        onChange={() => setTemplate(option.id)}
                      />
                      <span className={`resume-template-mini resume-template-mini-${option.id}`} aria-hidden="true"><b /><i /><i /><i /></span>
                      <span className="resume-generate-template-copy">
                        <strong>{option.name}</strong>
                        <small>
                          {option.available
                            ? option.description
                            : <><Lock aria-hidden="true" /> {option.enabled ? `Available on ${getResumeTemplatePlanLabel(option)}` : 'Not available for new resumes'}</>}
                        </small>
                      </span>
                      {selected && <Check aria-hidden="true" />}
                    </label>
                  )
                })}
              </div>
            </fieldset>
            <button className="resume-builder-button" type="submit" disabled={busy !== null}>
              {busy === 'generate' ? <LoaderCircle aria-hidden="true" className="is-spinning" /> : <Sparkles aria-hidden="true" />}
              {busy === 'generate' ? 'Generating draft…' : resumeFile ? 'Generate resume from document' : 'Generate resume'}
            </button>
          </form>

          <div className="resume-builder-editor-preview">
            <div className="resume-builder-editor" id="resume-editor">
              <div className="resume-builder-section-heading"><div><FileText aria-hidden="true" /><h2>Edit resume</h2></div></div>
              <label className="resume-builder-field"><span>Resume title</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} /></label>
              <div className="resume-builder-field-grid">
                <label className="resume-builder-field"><span>Full name</span><input autoComplete="name" value={content.fullName} onChange={(event) => updateContent('fullName', event.target.value)} maxLength={120} /></label>
                <label className="resume-builder-field"><span>Email address</span><input type="email" autoComplete="email" value={content.email} onChange={(event) => updateContent('email', event.target.value)} maxLength={200} /></label>
                <label className="resume-builder-field"><span>Phone number</span><input autoComplete="tel" value={content.phone} onChange={(event) => updateContent('phone', event.target.value)} maxLength={80} /></label>
                <label className="resume-builder-field"><span>Location</span><input autoComplete="address-level2" value={content.location} onChange={(event) => updateContent('location', event.target.value)} maxLength={160} /></label>
                <label className="resume-builder-field"><span>LinkedIn profile <small>(optional)</small></span><input type="url" value={content.linkedin} onChange={(event) => updateContent('linkedin', event.target.value)} maxLength={300} placeholder="https://linkedin.com/in/…" /></label>
                <label className="resume-builder-field"><span>GitHub profile <small>(optional)</small></span><input type="url" value={content.github} onChange={(event) => updateContent('github', event.target.value)} maxLength={300} placeholder="https://github.com/…" /></label>
                <label className="resume-builder-field resume-builder-field-wide"><span>Portfolio website <small>(optional)</small></span><input type="url" value={content.portfolio} onChange={(event) => updateContent('portfolio', event.target.value)} maxLength={300} placeholder="https://…" /></label>
              </div>
              <details className="resume-builder-accordion" open>
                <summary>Career information <span>Job title, objective and summary</span></summary>
                <div className="resume-builder-accordion-content resume-builder-field-grid">
                  <label className="resume-builder-field"><span>Target job title</span><input value={content.headline} onChange={(event) => updateContent('headline', event.target.value)} maxLength={180} /></label>
                  <label className="resume-builder-field"><span>Years of experience</span><input value={content.yearsExperience} onChange={(event) => updateContent('yearsExperience', event.target.value)} maxLength={80} /></label>
                  <label className="resume-builder-field resume-builder-field-wide"><span>Career objective</span><textarea value={content.objective} onChange={(event) => updateContent('objective', event.target.value)} maxLength={1600} rows={3} /><button className="resume-builder-button resume-builder-button-secondary resume-builder-suggest-button" type="button" onClick={() => void suggestResumeField('objective')} disabled={busy !== null}>{busy === 'objective' ? <LoaderCircle aria-hidden="true" className="is-spinning" /> : <Sparkles aria-hidden="true" />}{busy === 'objective' ? 'Writing objective…' : 'Suggest career objective'}</button></label>
                  <label className="resume-builder-field resume-builder-field-wide"><span>Professional summary</span><textarea value={content.summary} onChange={(event) => updateContent('summary', event.target.value)} maxLength={2400} rows={4} /><button className="resume-builder-button resume-builder-button-secondary resume-builder-suggest-button" type="button" onClick={() => void suggestResumeField('summary')} disabled={busy !== null}>{busy === 'summary' ? <LoaderCircle aria-hidden="true" className="is-spinning" /> : <Sparkles aria-hidden="true" />}{busy === 'summary' ? 'Writing summary…' : 'Suggest professional summary'}</button></label>
                </div>
              </details>
              <details className="resume-builder-accordion">
                <summary>Education <span>{content.education.length} entries</span></summary>
                <div className="resume-builder-accordion-content">
                  {content.education.map((item, index) => <div className="resume-builder-entry-card" key={`education-${index}`}>
                    <div className="resume-builder-field-grid">
                      <label className="resume-builder-field"><span>Degree</span><input value={item.degree} onChange={(event) => updateContent('education', content.education.map((entry, i) => i === index ? { ...entry, degree: event.target.value } : entry))} maxLength={180} /></label>
                      <label className="resume-builder-field"><span>Specialization</span><input value={item.specialization} onChange={(event) => updateContent('education', content.education.map((entry, i) => i === index ? { ...entry, specialization: event.target.value } : entry))} maxLength={180} /></label>
                      <label className="resume-builder-field"><span>College / university</span><input value={item.school} onChange={(event) => updateContent('education', content.education.map((entry, i) => i === index ? { ...entry, school: event.target.value } : entry))} maxLength={180} /></label>
                      <label className="resume-builder-field"><span>Graduation year</span><input value={item.graduationYear} onChange={(event) => updateContent('education', content.education.map((entry, i) => i === index ? { ...entry, graduationYear: event.target.value } : entry))} maxLength={20} /></label>
                      <label className="resume-builder-field"><span>CGPA / percentage</span><input value={item.score} onChange={(event) => updateContent('education', content.education.map((entry, i) => i === index ? { ...entry, score: event.target.value } : entry))} maxLength={80} /></label>
                    </div>
                    <button type="button" className="resume-builder-remove" onClick={() => updateContent('education', content.education.filter((_, i) => i !== index))}>Remove education</button>
                  </div>)}
                  <button className="resume-builder-button resume-builder-button-secondary" type="button" onClick={() => updateContent('education', [...content.education, { degree: '', school: '', dates: '', specialization: '', graduationYear: '', score: '' }])}><Plus aria-hidden="true" /> Add education</button>
                </div>
              </details>
              <details className="resume-builder-accordion">
                <summary>Work experience <span>{content.experience.length} entries</span></summary>
                <div className="resume-builder-accordion-content">
                  {content.experience.map((item, index) => <div className="resume-builder-entry-card" key={`experience-${index}`}>
                    <div className="resume-builder-field-grid">
                      <label className="resume-builder-field"><span>Company name</span><input value={item.company} onChange={(event) => updateContent('experience', content.experience.map((entry, i) => i === index ? { ...entry, company: event.target.value } : entry))} maxLength={180} /></label>
                      <label className="resume-builder-field"><span>Job title</span><input value={item.role} onChange={(event) => updateContent('experience', content.experience.map((entry, i) => i === index ? { ...entry, role: event.target.value } : entry))} maxLength={180} /></label>
                      <label className="resume-builder-field resume-builder-field-wide"><span>Employment duration</span><input value={item.dates} onChange={(event) => updateContent('experience', content.experience.map((entry, i) => i === index ? { ...entry, dates: event.target.value } : entry))} maxLength={120} placeholder="Jan 2022 – Present" /></label>
                      <label className="resume-builder-field resume-builder-field-wide"><span>Responsibilities</span><textarea value={item.description} onChange={(event) => updateContent('experience', content.experience.map((entry, i) => i === index ? { ...entry, description: event.target.value } : entry))} maxLength={2400} rows={3} /></label>
                      <label className="resume-builder-field resume-builder-field-wide"><span>Achievements</span><textarea value={item.achievements} onChange={(event) => updateContent('experience', content.experience.map((entry, i) => i === index ? { ...entry, achievements: event.target.value } : entry))} maxLength={1600} rows={2} /></label>
                    </div>
                    <button type="button" className="resume-builder-remove" onClick={() => updateContent('experience', content.experience.filter((_, i) => i !== index))}>Remove experience</button>
                  </div>)}
                  <button className="resume-builder-button resume-builder-button-secondary" type="button" onClick={() => updateContent('experience', [...content.experience, { role: '', company: '', dates: '', description: '', achievements: '' }])}><Plus aria-hidden="true" /> Add experience</button>
                </div>
              </details>
              <details className="resume-builder-accordion">
                <summary>Skills <span>Build a focused skills profile</span></summary>
                <div className="resume-builder-accordion-content resume-builder-field-grid">
                  {([['skills', 'Technical skills'], ['programmingLanguages', 'Programming languages'], ['frameworks', 'Frameworks'], ['tools', 'Tools'], ['softSkills', 'Soft skills']] as const).map(([key, label]) => <label className="resume-builder-field" key={key}><span>{label}<small>Separate with commas</small></span><textarea value={commaSeparatedInputs[key]} onChange={(event) => updateCommaSeparatedField(key, event.target.value)} maxLength={4000} rows={2} /></label>)}
                </div>
              </details>
              <details className="resume-builder-accordion">
                <summary>Projects & certifications <span>{content.projects.length + content.certifications.length} entries</span></summary>
                <div className="resume-builder-accordion-content">
                  {content.projects.map((item, index) => <div className="resume-builder-entry-card" key={`project-${index}`}><div className="resume-builder-field-grid">
                    <label className="resume-builder-field"><span>Project name</span><input value={item.name} onChange={(event) => updateContent('projects', content.projects.map((entry, i) => i === index ? { ...entry, name: event.target.value } : entry))} maxLength={180} /></label>
                    <label className="resume-builder-field"><span>Technologies used</span><input value={item.technologies} onChange={(event) => updateContent('projects', content.projects.map((entry, i) => i === index ? { ...entry, technologies: event.target.value } : entry))} maxLength={500} /></label>
                    <label className="resume-builder-field resume-builder-field-wide"><span>Project description</span><textarea value={item.description} onChange={(event) => updateContent('projects', content.projects.map((entry, i) => i === index ? { ...entry, description: event.target.value } : entry))} maxLength={1600} rows={2} /></label>
                    <label className="resume-builder-field resume-builder-field-wide"><span>Project URL</span><input type="url" value={item.url} onChange={(event) => updateContent('projects', content.projects.map((entry, i) => i === index ? { ...entry, url: event.target.value } : entry))} maxLength={300} /></label>
                  </div><button type="button" className="resume-builder-remove" onClick={() => updateContent('projects', content.projects.filter((_, i) => i !== index))}>Remove project</button></div>)}
                  <button className="resume-builder-button resume-builder-button-secondary" type="button" onClick={() => updateContent('projects', [...content.projects, { name: '', description: '', technologies: '', url: '' }])}><Plus aria-hidden="true" /> Add project</button>
                  {content.certifications.map((item, index) => <div className="resume-builder-entry-card" key={`certification-${index}`}><div className="resume-builder-field-grid">
                    <label className="resume-builder-field"><span>Certification name</span><input value={item.name} onChange={(event) => updateContent('certifications', content.certifications.map((entry, i) => i === index ? { ...entry, name: event.target.value } : entry))} maxLength={180} /></label>
                    <label className="resume-builder-field"><span>Issuing organization</span><input value={item.issuer} onChange={(event) => updateContent('certifications', content.certifications.map((entry, i) => i === index ? { ...entry, issuer: event.target.value } : entry))} maxLength={180} /></label>
                  </div><button type="button" className="resume-builder-remove" onClick={() => updateContent('certifications', content.certifications.filter((_, i) => i !== index))}>Remove certification</button></div>)}
                  <button className="resume-builder-button resume-builder-button-secondary" type="button" onClick={() => updateContent('certifications', [...content.certifications, { name: '', issuer: '' }])}><Plus aria-hidden="true" /> Add certification</button>
                </div>
              </details>
              <details className="resume-builder-accordion">
                <summary>Additional information <span>Languages, awards and more</span></summary>
                <div className="resume-builder-accordion-content resume-builder-field-grid">
                  {([['languages', 'Languages'], ['awards', 'Awards'], ['achievements', 'Achievements'], ['internships', 'Internships'], ['volunteerExperience', 'Volunteer experience']] as const).map(([key, label]) => <label className="resume-builder-field" key={key}><span>{label}<small>Separate entries with commas</small></span><textarea value={commaSeparatedInputs[key]} onChange={(event) => updateCommaSeparatedField(key, event.target.value)} maxLength={4000} rows={2} /></label>)}
                </div>
              </details>

              <div className="resume-builder-actions">
                <button className="resume-builder-button" type="button" onClick={() => void saveResume()} disabled={busy !== null}>
                  {busy === 'save' ? <LoaderCircle aria-hidden="true" className="is-spinning" /> : <Save aria-hidden="true" />}{busy === 'save' ? 'Saving…' : selectedId ? 'Save changes' : 'Save resume'}
                </button>
                {selectedId && <button className="resume-builder-button resume-builder-button-secondary" type="button" onClick={() => void deleteResume()} disabled={busy !== null}>
                  {busy === 'delete' ? <LoaderCircle aria-hidden="true" className="is-spinning" /> : <Trash2 aria-hidden="true" />}{busy === 'delete' ? 'Deleting…' : 'Delete'}
                </button>}
              </div>
            </div>

            <div className="resume-builder-preview-column">
              <div className="resume-builder-preview-toolbar" id="resume-templates">
                <div className="resume-builder-section-heading"><div><Target aria-hidden="true" /><h2>Live preview</h2></div></div>
              </div>
              {liveAtsScore !== null && (
                <div className="resume-builder-score"><Target aria-hidden="true" /><span><strong>{liveAtsScore}%</strong> keyword coverage</span><small>Based on terms from the job description; not a hiring prediction.</small></div>
              )}
              <article id="resume-preview" className={`resume-preview resume-template-${template === 'fresher' ? 'modern' : template}`} aria-label={`Resume preview — ${templateName(template)} template`}>
                <ResumePreview content={content} template={template} />
              </article>
              <div className="resume-builder-export" id="resume-download">
                <button className="resume-builder-button resume-builder-button-secondary" type="button" onClick={() => void downloadResume('pdf')} disabled={busy !== null}>
                  {busy === 'pdf' ? <LoaderCircle aria-hidden="true" className="is-spinning" /> : <FileText aria-hidden="true" />} Download PDF
                </button>
                <button className="resume-builder-button resume-builder-button-secondary" type="button" onClick={() => void downloadResume('docx')} disabled={busy !== null}>
                  {busy === 'docx' ? <LoaderCircle aria-hidden="true" className="is-spinning" /> : <FileText aria-hidden="true" />} Download DOCX
                </button>
              </div>
              {!selectedId && <p className="resume-builder-export-note">Downloads save the current draft first.</p>}
            </div>
            <aside className="resume-builder-template-panel" id="resume-templates" aria-labelledby="resume-template-title">
              <div className="resume-builder-section-heading"><div><Target aria-hidden="true" /><h2 id="resume-template-title">Templates</h2></div></div>
              <div className="resume-template-choices" role="group" aria-label="Choose resume template">
                {templateOfferings.map((option) => (
                  <button
                    type="button"
                    key={option.id}
                    className={`resume-template-choice${template === option.id ? ' is-selected' : ''}${option.available ? '' : ' is-locked'}`}
                    onClick={() => { if (option.available) setTemplate(option.id) }}
                    aria-pressed={template === option.id}
                    aria-disabled={!option.available}
                    title={option.available ? undefined : option.enabled ? `Available on ${getResumeTemplatePlanLabel(option)}` : 'Not available for new resumes'}
                  >
                    <span className={`resume-template-mini resume-template-mini-${option.id}`} aria-hidden="true"><b /><i /><i /><i /></span>
                    <span>
                      <strong>{option.name}{!option.available && <Lock aria-hidden="true" className="resume-template-lock" />}</strong>
                      <small>{option.available ? option.description : `${option.description} · ${option.enabled ? `Available on ${getResumeTemplatePlanLabel(option)}` : 'Not available for new resumes'}`}</small>
                    </span>
                    {template === option.id && <Check aria-hidden="true" />}
                  </button>
                ))}
              </div>
              <p className="resume-builder-template-note">Templates are applied when you generate the resume. Switching here re-styles the preview and downloads.</p>
            </aside>
          </div>
          {error && <p className="resume-builder-message is-error" role="alert">{error}</p>}
          {notice && <p className="resume-builder-message" role="status">{notice}</p>}
        </div>
      </div>
    </section>
  )
}

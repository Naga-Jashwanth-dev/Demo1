'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { FileText, Layers, LoaderCircle, Save } from 'lucide-react'

type ResumeTemplate = {
  id: string
  name: string
  description: string
  generationGuidance: string
  availablePlans: string[]
  enabledForNewResumes: boolean
  enabled: boolean
  available: boolean
}
type TemplateResponse = { templates: ResumeTemplate[] }
type TemplateDraft = Pick<ResumeTemplate, 'id' | 'name' | 'description' | 'generationGuidance' | 'availablePlans' | 'enabledForNewResumes'>
const planOptions = ['FREE', 'GO', 'PRO', 'PREMIUM'] as const

async function fetchTemplates(url: string): Promise<TemplateResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Resume templates could not be loaded.')
  return payload as TemplateResponse
}

function TemplateForm({ template, onSave, pending }: {
  template: ResumeTemplate
  onSave: (values: TemplateDraft) => Promise<void>
  pending: boolean
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await onSave({
      id: template.id,
      name: String(form.get('name') ?? '').trim(),
      description: String(form.get('description') ?? '').trim(),
      generationGuidance: String(form.get('generationGuidance') ?? '').trim(),
      availablePlans: planOptions.filter((plan) => form.get(`plan-${plan}`) === 'on'),
      enabledForNewResumes: form.get('enabledForNewResumes') === 'on',
    })
  }

  return <article className="admin-template-card">
    <div className="admin-template-card-heading">
      <span className="admin-stat-icon"><FileText aria-hidden="true" /></span>
      <div><p className="admin-kicker">RESUME TEMPLATE · {template.id.toUpperCase()}</p><h3>{template.name}</h3></div>
      <span className={`admin-membership-plan-state ${template.enabled ? 'is-active' : 'is-inactive'}`}>{template.enabled ? 'Available' : 'Hidden'}</span>
    </div>
    <form className="admin-template-form" onSubmit={(event) => void submit(event)}>
      <label htmlFor={`resume-${template.id}-name`}>Template name<input id={`resume-${template.id}-name`} name="name" defaultValue={template.name} placeholder="e.g. Modern Minimal" maxLength={120} required /></label>
      <label htmlFor={`resume-${template.id}-description`}>Description<textarea id={`resume-${template.id}-description`} name="description" defaultValue={template.description} placeholder="A short description shown to members." maxLength={500} rows={2} /></label>
      <label htmlFor={`resume-${template.id}-guidance`}>AI generation guidance<textarea id={`resume-${template.id}-guidance`} name="generationGuidance" defaultValue={template.generationGuidance} placeholder="Instructions the AI follows when drafting this layout." minLength={20} maxLength={2000} rows={4} required /></label>
      <fieldset className="admin-template-plans"><legend>Available to plans</legend>{planOptions.map((plan) => <label key={plan}><input name={`plan-${plan}`} type="checkbox" defaultChecked={template.availablePlans.includes(plan)} />{plan}</label>)}</fieldset>
      <label className="admin-template-new-enabled"><input name="enabledForNewResumes" type="checkbox" defaultChecked={template.enabledForNewResumes} /> Available for new resumes</label>
      <div className="admin-template-actions"><button className="admin-backup-button" type="submit" disabled={pending}>{pending ? <LoaderCircle aria-hidden="true" className="is-spinning" /> : <Save aria-hidden="true" />}{pending ? 'Saving…' : 'Save resume template'}</button></div>
    </form>
  </article>
}

export function AdminResumeTemplateManagement() {
  const { data, error, isLoading, mutate } = useSWR<TemplateResponse>('/api/admin/resume-templates', fetchTemplates)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null)
  const templates = data?.templates ?? []

  async function saveTemplate(values: TemplateDraft) {
    setPending(true)
    setNotice(null)
    try {
      const response = await fetch('/api/admin/resume-templates', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Resume template settings could not be saved.')
      await mutate()
      setNotice({ message: `${values.name} resume template settings saved.`, error: false })
    } catch (caught) {
      setNotice({ message: caught instanceof Error ? caught.message : 'Resume template settings could not be saved.', error: true })
    } finally {
      setPending(false)
    }
  }

  return <section id="admin-resume-templates" className="admin-template-section" aria-labelledby="admin-resume-templates-title">
    <div className="admin-template-section-heading"><div><p className="admin-kicker">RESUME STUDIO</p><h2 id="admin-resume-templates-title">Resume templates</h2><p>Rename each built-in layout, edit the AI guidance it generates with, and decide which membership plans can use it for new resumes.</p></div><span className="admin-template-total"><Layers aria-hidden="true" /><strong>{templates.length}</strong> total templates</span></div>
    {(error || notice) && <p className={`admin-status-message ${error || notice?.error ? 'is-error' : ''}`} role={error || notice?.error ? 'alert' : 'status'}>{error?.message ?? notice?.message}</p>}
    {isLoading ? <p className="admin-empty-state" role="status">Loading resume templates…</p> : <div className="admin-template-grid">
      {templates.map((template) => <TemplateForm key={template.id} template={template} onSave={saveTemplate} pending={pending} />)}
      {!templates.length && <p className="admin-empty-state">No resume templates have been configured.</p>}
    </div>}
  </section>
}

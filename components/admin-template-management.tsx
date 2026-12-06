'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Layers, LoaderCircle, Palette, Plus, Save, Trash2 } from 'lucide-react'

type Template = {
  slug: string
  name: string
  description: string
  layoutStyle: 'editorial' | 'minimal' | 'modern'
  availablePlans: string[]
  enabledForNewPortfolios: boolean
  createdAt: string
  updatedAt: string
}
type TemplateResponse = { templates: Template[] }
type TemplateDraft = Omit<Template, 'createdAt' | 'updatedAt'>
const planOptions = ['FREE', 'GO', 'PRO', 'PREMIUM'] as const

async function fetchTemplates(url: string): Promise<TemplateResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Portfolio templates could not be loaded.')
  return payload as TemplateResponse
}

function slugFromName(name: string) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function TemplateForm({ template, onSave, onDelete, pending }: {
  template: TemplateDraft
  onSave: (values: TemplateDraft, originalSlug?: string) => Promise<void>
  onDelete?: (template: TemplateDraft) => Promise<void>
  pending: boolean
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await onSave({
      slug: String(form.get('slug') ?? '').trim(),
      name: String(form.get('name') ?? '').trim(),
      description: String(form.get('description') ?? '').trim(),
      layoutStyle: String(form.get('layoutStyle')) as Template['layoutStyle'],
      availablePlans: planOptions.filter((plan) => form.get(`plan-${plan}`) === 'on'),
      enabledForNewPortfolios: form.get('enabledForNewPortfolios') === 'on',
    }, template.slug || undefined)
  }

  const prefix = template.slug || 'new-template'
  return <article className="admin-template-card">
    <div className="admin-template-card-heading"><span className="admin-stat-icon"><Palette aria-hidden="true" /></span><div><p className="admin-kicker">{template.slug ? 'TEMPLATE SETTINGS' : 'NEW TEMPLATE'}</p><h3>{template.slug ? template.name : 'Add a portfolio style'}</h3></div>{template.slug && <span className="admin-membership-plan-state is-active">{template.enabledForNewPortfolios ? 'Available' : 'Hidden'}</span>}</div>
    <form className="admin-template-form" onSubmit={(event) => void submit(event)}>
      <label htmlFor={`${prefix}-name`}>Template name<input id={`${prefix}-name`} name="name" defaultValue={template.name} placeholder="e.g. Product Designer" maxLength={120} required /></label>
      <label htmlFor={`${prefix}-slug`}>Template key<input id={`${prefix}-slug`} name="slug" defaultValue={template.slug || slugFromName(template.name)} placeholder="product-designer" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={100} required /></label>
      <label htmlFor={`${prefix}-description`}>Description<textarea id={`${prefix}-description`} name="description" defaultValue={template.description} placeholder="A short description shown to members." maxLength={500} rows={2} /></label>
      <label htmlFor={`${prefix}-layout`}>Layout style<select id={`${prefix}-layout`} name="layoutStyle" defaultValue={template.layoutStyle}><option value="editorial">Editorial</option><option value="minimal">Minimal</option><option value="modern">Modern</option></select></label>
      <fieldset className="admin-template-plans"><legend>Available to plans</legend>{planOptions.map((plan) => <label key={plan}><input name={`plan-${plan}`} type="checkbox" defaultChecked={template.availablePlans.includes(plan)} />{plan}</label>)}</fieldset>
      <label className="admin-template-new-enabled"><input name="enabledForNewPortfolios" type="checkbox" defaultChecked={template.enabledForNewPortfolios} /> Available for new portfolios</label>
      <div className="admin-template-actions"><button className="admin-backup-button" type="submit" disabled={pending}>{pending ? <LoaderCircle aria-hidden="true" /> : template.slug ? <Save aria-hidden="true" /> : <Plus aria-hidden="true" />}{pending ? 'Saving…' : template.slug ? 'Save template and plan access' : 'Add template'}</button>{template.slug && onDelete && <button className="admin-delete-button" type="button" disabled={pending} onClick={() => void onDelete(template)}><Trash2 aria-hidden="true" />Delete</button>}</div>
    </form>
  </article>
}

export function AdminTemplateManagement() {
  const { data, error, isLoading, mutate } = useSWR<TemplateResponse>('/api/admin/templates', fetchTemplates)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null)
  const templates = data?.templates ?? []

  async function saveTemplate(values: TemplateDraft, originalSlug?: string) {
    setPending(true)
    setNotice(null)
    try {
      const response = await fetch('/api/admin/templates', {
        method: originalSlug ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, ...(originalSlug ? { originalSlug } : {}) }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Template settings could not be saved.')
      await mutate()
      setNotice({ message: `${values.name} template settings saved.`, error: false })
    } catch (caught) {
      setNotice({ message: caught instanceof Error ? caught.message : 'Template settings could not be saved.', error: true })
    } finally {
      setPending(false)
    }
  }

  async function deleteTemplate(template: TemplateDraft) {
    if (!window.confirm(`Delete the ${template.name} portfolio template?`)) return
    setPending(true)
    setNotice(null)
    try {
      const response = await fetch('/api/admin/templates', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: template.slug }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Template could not be deleted.')
      await mutate()
      setNotice({ message: `${template.name} template deleted.`, error: false })
    } catch (caught) {
      setNotice({ message: caught instanceof Error ? caught.message : 'Template could not be deleted.', error: true })
    } finally {
      setPending(false)
    }
  }

  return <section id="admin-portfolio-templates" className="admin-template-section" aria-labelledby="admin-templates-title">
    <div className="admin-template-section-heading"><div><p className="admin-kicker">PORTFOLIO STUDIO</p><h2 id="admin-templates-title">Portfolio templates</h2><p>Create a catalog entry, choose its layout style, and decide which membership plans can use it.</p></div><span className="admin-template-total"><Layers aria-hidden="true" /><strong>{templates.length}</strong> total templates</span></div>
    {(error || notice) && <p className={`admin-status-message ${error || notice?.error ? 'is-error' : ''}`} role={error || notice?.error ? 'alert' : 'status'}>{error?.message ?? notice?.message}</p>}
    {isLoading ? <p className="admin-empty-state" role="status">Loading portfolio templates…</p> : <div className="admin-template-grid">
      <TemplateForm template={{ slug: '', name: '', description: '', layoutStyle: 'editorial', availablePlans: [...planOptions], enabledForNewPortfolios: true }} onSave={saveTemplate} pending={pending} />
      {templates.map((template) => <TemplateForm key={template.slug} template={template} onSave={saveTemplate} onDelete={deleteTemplate} pending={pending} />)}
      {!templates.length && <p className="admin-empty-state">No portfolio templates have been configured.</p>}
    </div>}
  </section>
}

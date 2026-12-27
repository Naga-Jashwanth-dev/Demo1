'use client'

import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Check, Plus } from 'lucide-react'
import {
  createPortfolioCertificateId,
  normalizePortfolioProjectLink,
  type EditableCertification,
  type EditableHighlight,
  type EditablePortfolio,
} from '@/lib/portfolio-edit'
import { getPortfolioCertificateTypeLabel } from '@/lib/portfolio-certificates'
import { getPortfolioProjectFileTypeLabel } from '@/lib/portfolio-project-files'

type PortfolioEditFormProps = {
  portfolio: EditablePortfolio
  savedNotice?: string
  onSaved: (portfolio: EditablePortfolio) => void
  onClose: () => void
  onSessionExpired: (message: string) => void
}

export function PortfolioEditForm({ portfolio, savedNotice, onSaved, onClose, onSessionExpired }: PortfolioEditFormProps) {
  const [draft, setDraft] = useState<EditablePortfolio>(portfolio)
  const [skillInput, setSkillInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function updateField<K extends keyof EditablePortfolio>(key: K, value: EditablePortfolio[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function updateListItem<K extends 'contacts' | 'experience' | 'education' | 'highlights' | 'resumeSections'>(
    key: K,
    index: number,
    patch: Partial<EditablePortfolio[K][number]>,
  ) {
    setDraft((current) => ({
      ...current,
      [key]: current[key].map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    }))
  }

  function removeListItem(key: 'contacts' | 'experience' | 'education' | 'highlights' | 'resumeSections', index: number) {
    setDraft((current) => ({
      ...current,
      [key]: current[key].filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  function updateResumeSectionEntry(sectionIndex: number, entryIndex: number, patch: { text?: string; link?: string }) {
    setDraft((current) => ({
      ...current,
      resumeSections: current.resumeSections.map((section, index) => {
        if (index !== sectionIndex) return section
        const entries = section.entries.map((entry) => entry)
        const links = section.entries.map((_, linkIndex) => section.links?.[linkIndex] ?? '')
        if (patch.text !== undefined) entries[entryIndex] = patch.text.slice(0, 1200)
        if (patch.link !== undefined) links[entryIndex] = patch.link.slice(0, 500)
        return { ...section, entries, links }
      }),
    }))
  }

  function addResumeSectionEntry(sectionIndex: number) {
    setDraft((current) => ({
      ...current,
      resumeSections: current.resumeSections.map((section, index) => {
        if (index !== sectionIndex || section.entries.length >= 100) return section
        const links = section.entries.map((_, linkIndex) => section.links?.[linkIndex] ?? '')
        return { ...section, entries: [...section.entries, ''], links: [...links, ''] }
      }),
    }))
  }

  function removeResumeSectionEntry(sectionIndex: number, entryIndex: number) {
    setDraft((current) => ({
      ...current,
      resumeSections: current.resumeSections.map((section, index) => {
        if (index !== sectionIndex) return section
        const links = section.entries.map((_, linkIndex) => section.links?.[linkIndex] ?? '')
        return {
          ...section,
          entries: section.entries.filter((_, itemIndex) => itemIndex !== entryIndex),
          links: links.filter((_, itemIndex) => itemIndex !== entryIndex),
        }
      }),
    }))
  }

  function addSkill() {
    const value = skillInput.trim()
    if (!value) return
    if (draft.skills.length >= 200) return
    setDraft((current) => current.skills.some((skill) => skill.toLowerCase() === value.toLowerCase())
      ? current
      : { ...current, skills: [...current.skills, value.slice(0, 100)] })
    setSkillInput('')
  }

  function handleSkillKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    addSkill()
  }

  function updateCertification(certificateId: string, patch: Partial<EditableCertification>) {
    setDraft((current) => ({
      ...current,
      certifications: current.certifications.map((certification) => certification.certificateId === certificateId ? { ...certification, ...patch } : certification),
    }))
  }

  function addCertification() {
    if (draft.certifications.length >= 50) return
    setDraft((current) => ({
      ...current,
      certifications: [...current.certifications, {
        certificateId: createPortfolioCertificateId(),
        title: '',
        issuer: '',
        issueDate: '',
      }],
    }))
  }

  function removeCertification(certificateId: string) {
    setDraft((current) => ({
      ...current,
      certifications: current.certifications.filter((certification) => certification.certificateId !== certificateId),
    }))
  }

  function clearCertificateFile(certificateId: string) {
    updateCertification(certificateId, { filePath: undefined, fileName: undefined, fileType: undefined, fileSize: undefined })
  }

  function updateProject(index: number, patch: Partial<EditableHighlight>) {
    setDraft((current) => ({
      ...current,
      highlights: current.highlights.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    }))
  }

  function clearProjectFile(index: number) {
    updateProject(index, { filePath: undefined, fileName: undefined, fileType: undefined, fileSize: undefined })
  }

  function handleProjectLinkChange(index: number, value: string) {
    const patch: Partial<EditableHighlight> = { link: value }
    if (value.trim()) {
      patch.filePath = undefined
      patch.fileName = undefined
      patch.fileType = undefined
      patch.fileSize = undefined
    }
    updateProject(index, patch)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setError('')

    if (!draft.name.trim() || !draft.title.trim() || !draft.summary.trim()) {
      setError('Name, professional title, and summary are required.')
      return
    }
    if (!/^#[\da-fA-F]{6}$/.test(draft.themeColor.trim())) {
      setError('Enter a valid 6-digit hex color, such as #b85e42.')
      return
    }
    const hasInvalidLink = draft.highlights.some((item) => (item.link ?? '').trim() && !normalizePortfolioProjectLink(item.link))
      || draft.resumeSections.some((section) => section.entries.some((entry, index) => {
        const link = section.links?.[index] ?? ''
        return Boolean(entry.trim() && link.trim() && !normalizePortfolioProjectLink(link))
      }))
    if (hasInvalidLink) {
      setError('Enter a valid project link starting with http:// or https://, such as https://my-project.vercel.app.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        name: draft.name.trim(),
        title: draft.title.trim(),
        location: draft.location.trim(),
        summary: draft.summary.trim(),
        themeColor: draft.themeColor.trim().toLowerCase(),
        contacts: draft.contacts
          .map((contact) => ({ label: contact.label.trim(), value: contact.value.trim() }))
          .filter((contact) => contact.label && contact.value),
        experience: draft.experience
          .map((item) => ({ role: item.role.trim(), company: item.company.trim(), dates: item.dates.trim(), description: item.description.trim() }))
          .filter((item) => item.role || item.company || item.dates || item.description),
        education: draft.education
          .map((item) => ({ degree: item.degree.trim(), school: item.school.trim(), dates: item.dates.trim() }))
          .filter((item) => item.degree || item.school || item.dates),
        skills: draft.skills.map((skill) => skill.trim()).filter(Boolean),
        highlights: draft.highlights
          .map((item) => {
            const hasFile = Boolean(item.filePath && item.fileName && item.fileType && typeof item.fileSize === 'number')
            return {
              title: item.title.trim(),
              evidence: item.evidence.trim(),
              link: hasFile ? '' : (item.link ?? '').trim(),
              ...(item.projectId ? { projectId: item.projectId } : {}),
              ...(hasFile
                ? {
                    filePath: item.filePath as string,
                    fileName: item.fileName as string,
                    fileType: item.fileType as string,
                    fileSize: item.fileSize as number,
                  }
                : {}),
            }
          })
          .filter((item) => item.title || item.evidence || 'filePath' in item),
        resumeSections: draft.resumeSections
          .map((section) => {
            const pairs = section.entries
              .map((entry, index) => ({ entry: entry.trim(), link: (section.links?.[index] ?? '').trim() }))
              .filter((pair) => pair.entry)
            return {
              title: section.title.trim(),
              entries: pairs.map((pair) => pair.entry),
              ...(pairs.some((pair) => pair.link) ? { links: pairs.map((pair) => pair.link) } : {}),
            }
          })
          .filter((section) => section.title && section.entries.length > 0),
        certifications: draft.certifications
          .filter((certification) => certification.title.trim())
          .map((certification) => ({
            certificateId: certification.certificateId,
            title: certification.title.trim(),
            issuer: (certification.issuer ?? '').trim(),
            issueDate: (certification.issueDate ?? '').trim(),
            ...(certification.filePath && certification.fileName && certification.fileType && certification.fileSize
              ? {
                  filePath: certification.filePath,
                  fileName: certification.fileName,
                  fileType: certification.fileType,
                  fileSize: certification.fileSize,
                }
              : {}),
          })),
      }

      const response = await fetch(`/api/portfolios/${portfolio.id}/edit`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json().catch(() => null) as { portfolio?: EditablePortfolio; error?: string } | null
      if (response.status === 401) {
        onSessionExpired('Your edit session expired. Enter your username and password again.')
        return
      }
      if (!response.ok || !result?.portfolio) {
        setError(result?.error || 'Your changes could not be saved. Please try again.')
        return
      }
      onSaved(result.portfolio)
    } catch {
      setError('Your changes could not reach the server. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="portfolio-edit-form-wrap" onSubmit={handleSubmit} noValidate>
      <div className="portfolio-edit-body">
        <div className="portfolio-edit-form">
          {savedNotice && <p className="portfolio-edit-notice" role="status">{savedNotice}</p>}
          {error && <p className="portfolio-edit-error" role="alert">{error}</p>}

          <section className="portfolio-edit-group" aria-labelledby="portfolio-edit-basics-title">
            <h3 className="portfolio-edit-group-title" id="portfolio-edit-basics-title">Basic details</h3>
            <div className="portfolio-edit-grid">
              <label className="portfolio-edit-field">
                <span>Full name</span>
                <input className="portfolio-edit-input" value={draft.name} maxLength={100} onChange={(event) => updateField('name', event.target.value)} autoComplete="name" />
              </label>
              <label className="portfolio-edit-field">
                <span>Professional title</span>
                <input className="portfolio-edit-input" value={draft.title} maxLength={140} onChange={(event) => updateField('title', event.target.value)} />
              </label>
              <label className="portfolio-edit-field">
                <span>Location</span>
                <input className="portfolio-edit-input" value={draft.location} maxLength={100} onChange={(event) => updateField('location', event.target.value)} />
              </label>
              <div className="portfolio-edit-field">
                <span>Theme color</span>
                <div className="portfolio-edit-color-row">
                  <input
                    type="color"
                    value={/^#[\da-fA-F]{6}$/.test(draft.themeColor) ? draft.themeColor : '#b85e42'}
                    onChange={(event) => updateField('themeColor', event.target.value)}
                    aria-label="Pick theme color"
                  />
                  <input
                    className="portfolio-edit-input"
                    value={draft.themeColor}
                    maxLength={7}
                    spellCheck={false}
                    onChange={(event) => updateField('themeColor', event.target.value)}
                    aria-label="Theme color hex value"
                  />
                </div>
              </div>
              <label className="portfolio-edit-field portfolio-edit-field-full">
                <span>Summary</span>
                <textarea className="portfolio-edit-textarea" value={draft.summary} maxLength={900} rows={4} onChange={(event) => updateField('summary', event.target.value)} />
              </label>
            </div>
          </section>

          <section className="portfolio-edit-group" aria-labelledby="portfolio-edit-certifications-title">
            <h3 className="portfolio-edit-group-title" id="portfolio-edit-certifications-title">Certifications</h3>
            <p className="portfolio-edit-group-note">
              Certifications appear on your portfolio with the issuing organization and date. Documents attached when your portfolio was generated stay linked to each certification.
            </p>
            {draft.certifications.map((certification, index) => (
              <div className="portfolio-edit-item" key={certification.certificateId}>
                <div className="portfolio-edit-item-head">
                  <strong>Certification {index + 1}</strong>
                  <button type="button" className="portfolio-edit-remove" onClick={() => removeCertification(certification.certificateId)} disabled={saving}>Remove</button>
                </div>
                <div className="portfolio-edit-grid">
                  <label className="portfolio-edit-field portfolio-edit-field-full">
                    <span>Certification name</span>
                    <input className="portfolio-edit-input" value={certification.title} maxLength={180} placeholder="e.g. AWS Certified Cloud Practitioner" onChange={(event) => updateCertification(certification.certificateId, { title: event.target.value })} />
                  </label>
                  <label className="portfolio-edit-field">
                    <span>Issuing organization (optional)</span>
                    <input className="portfolio-edit-input" value={certification.issuer} maxLength={180} onChange={(event) => updateCertification(certification.certificateId, { issuer: event.target.value })} />
                  </label>
                  <label className="portfolio-edit-field">
                    <span>Issue date (optional)</span>
                    <input className="portfolio-edit-input" value={certification.issueDate} maxLength={100} placeholder="e.g. 2025" onChange={(event) => updateCertification(certification.certificateId, { issueDate: event.target.value })} />
                  </label>
                </div>
                {certification.filePath && certification.fileName && (
                  <div className="portfolio-edit-file-row">
                    <span className="portfolio-edit-file-meta">
                      <Check size={13} aria-hidden="true" />
                      <span title={certification.fileName}>{certification.fileName}</span>
                      <small>{getPortfolioCertificateTypeLabel(certification.fileType)}</small>
                    </span>
                    <button type="button" className="portfolio-edit-remove" onClick={() => clearCertificateFile(certification.certificateId)} disabled={saving}>Remove document</button>
                  </div>
                )}
              </div>
            ))}
            <button type="button" className="portfolio-edit-add" onClick={addCertification} disabled={saving}>
              <Plus size={13} aria-hidden="true" /> Add certification
            </button>
          </section>

          <section className="portfolio-edit-group" aria-labelledby="portfolio-edit-contact-title">
            <h3 className="portfolio-edit-group-title" id="portfolio-edit-contact-title">Contact details</h3>
            {draft.contacts.map((contact, index) => (
              <div className="portfolio-edit-item" key={`contact-${index}`}>
                <div className="portfolio-edit-item-head">
                  <strong>Contact {index + 1}</strong>
                  <button type="button" className="portfolio-edit-remove" onClick={() => removeListItem('contacts', index)} disabled={saving}>Remove</button>
                </div>
                <div className="portfolio-edit-grid">
                  <label className="portfolio-edit-field">
                    <span>Label</span>
                    <input className="portfolio-edit-input" value={contact.label} maxLength={100} placeholder="Email, LinkedIn…" onChange={(event) => updateListItem('contacts', index, { label: event.target.value })} />
                  </label>
                  <label className="portfolio-edit-field">
                    <span>Value</span>
                    <input className="portfolio-edit-input" value={contact.value} maxLength={400} onChange={(event) => updateListItem('contacts', index, { value: event.target.value })} />
                  </label>
                </div>
              </div>
            ))}
            <button type="button" className="portfolio-edit-add" onClick={() => setDraft((current) => ({ ...current, contacts: [...current.contacts, { label: '', value: '' }] }))} disabled={saving || draft.contacts.length >= 40}>
              <Plus size={13} aria-hidden="true" /> Add contact detail
            </button>
          </section>

          <section className="portfolio-edit-group" aria-labelledby="portfolio-edit-experience-title">
            <h3 className="portfolio-edit-group-title" id="portfolio-edit-experience-title">Experience</h3>
            {draft.experience.map((item, index) => (
              <div className="portfolio-edit-item" key={`experience-${index}`}>
                <div className="portfolio-edit-item-head">
                  <strong>Role {index + 1}</strong>
                  <button type="button" className="portfolio-edit-remove" onClick={() => removeListItem('experience', index)} disabled={saving}>Remove</button>
                </div>
                <div className="portfolio-edit-grid">
                  <label className="portfolio-edit-field">
                    <span>Role</span>
                    <input className="portfolio-edit-input" value={item.role} maxLength={180} onChange={(event) => updateListItem('experience', index, { role: event.target.value })} />
                  </label>
                  <label className="portfolio-edit-field">
                    <span>Company</span>
                    <input className="portfolio-edit-input" value={item.company} maxLength={180} onChange={(event) => updateListItem('experience', index, { company: event.target.value })} />
                  </label>
                  <label className="portfolio-edit-field portfolio-edit-field-full">
                    <span>Dates</span>
                    <input className="portfolio-edit-input" value={item.dates} maxLength={100} placeholder="e.g. 2022 — Present" onChange={(event) => updateListItem('experience', index, { dates: event.target.value })} />
                  </label>
                  <label className="portfolio-edit-field portfolio-edit-field-full">
                    <span>Description</span>
                    <textarea className="portfolio-edit-textarea" value={item.description} maxLength={1400} rows={3} onChange={(event) => updateListItem('experience', index, { description: event.target.value.slice(0, 1400) })} />
                  </label>
                </div>
              </div>
            ))}
            <button type="button" className="portfolio-edit-add" onClick={() => setDraft((current) => ({ ...current, experience: [...current.experience, { role: '', company: '', dates: '', description: '' }] }))} disabled={saving || draft.experience.length >= 100}>
              <Plus size={13} aria-hidden="true" /> Add experience
            </button>
          </section>

          <section className="portfolio-edit-group" aria-labelledby="portfolio-edit-education-title">
            <h3 className="portfolio-edit-group-title" id="portfolio-edit-education-title">Education</h3>
            {draft.education.map((item, index) => (
              <div className="portfolio-edit-item" key={`education-${index}`}>
                <div className="portfolio-edit-item-head">
                  <strong>Education {index + 1}</strong>
                  <button type="button" className="portfolio-edit-remove" onClick={() => removeListItem('education', index)} disabled={saving}>Remove</button>
                </div>
                <div className="portfolio-edit-grid">
                  <label className="portfolio-edit-field">
                    <span>Degree</span>
                    <input className="portfolio-edit-input" value={item.degree} maxLength={180} onChange={(event) => updateListItem('education', index, { degree: event.target.value })} />
                  </label>
                  <label className="portfolio-edit-field">
                    <span>School</span>
                    <input className="portfolio-edit-input" value={item.school} maxLength={180} onChange={(event) => updateListItem('education', index, { school: event.target.value })} />
                  </label>
                  <label className="portfolio-edit-field portfolio-edit-field-full">
                    <span>Dates</span>
                    <input className="portfolio-edit-input" value={item.dates} maxLength={100} onChange={(event) => updateListItem('education', index, { dates: event.target.value })} />
                  </label>
                </div>
              </div>
            ))}
            <button type="button" className="portfolio-edit-add" onClick={() => setDraft((current) => ({ ...current, education: [...current.education, { degree: '', school: '', dates: '' }] }))} disabled={saving || draft.education.length >= 100}>
              <Plus size={13} aria-hidden="true" /> Add education
            </button>
          </section>

          <section className="portfolio-edit-group" aria-labelledby="portfolio-edit-skills-title">
            <h3 className="portfolio-edit-group-title" id="portfolio-edit-skills-title">Skills</h3>
            {draft.skills.length > 0 && (
              <div className="portfolio-edit-chips">
                {draft.skills.map((skill, index) => (
                  <span className="portfolio-edit-chip" key={`${skill}-${index}`}>
                    {skill}
                    <button type="button" onClick={() => updateField('skills', draft.skills.filter((_, skillIndex) => skillIndex !== index))} disabled={saving} aria-label={`Remove skill ${skill}`}>×</button>
                  </span>
                ))}
              </div>
            )}
            <div className="portfolio-edit-skill-row">
              <input
                className="portfolio-edit-input"
                value={skillInput}
                maxLength={100}
                placeholder="Add a skill and press Enter"
                onChange={(event) => setSkillInput(event.target.value)}
                onKeyDown={handleSkillKeyDown}
                aria-label="Add a skill"
              />
              <button type="button" className="portfolio-edit-secondary" onClick={addSkill} disabled={saving || !skillInput.trim() || draft.skills.length >= 200}>Add</button>
            </div>
          </section>

          <section className="portfolio-edit-group" aria-labelledby="portfolio-edit-highlights-title">
            <h3 className="portfolio-edit-group-title" id="portfolio-edit-highlights-title">Projects &amp; highlights</h3>
            <p className="portfolio-edit-group-note">
              Add a live website link for each project so visitors can open it. Files attached when your portfolio was generated stay downloadable until you remove them.
            </p>
            {draft.highlights.map((item, index) => {
              const hasFile = Boolean(item.filePath && item.fileName)
              const hasLink = Boolean((item.link ?? '').trim())
              return (
                <div className="portfolio-edit-item" key={`highlight-${index}`}>
                  <div className="portfolio-edit-item-head">
                    <strong>Project {index + 1}</strong>
                    <button type="button" className="portfolio-edit-remove" onClick={() => removeListItem('highlights', index)} disabled={saving}>Remove</button>
                  </div>
                  <div className="portfolio-edit-grid">
                    <label className="portfolio-edit-field portfolio-edit-field-full">
                      <span>Title</span>
                      <input className="portfolio-edit-input" value={item.title} maxLength={180} onChange={(event) => updateListItem('highlights', index, { title: event.target.value })} />
                    </label>
                    <label className="portfolio-edit-field portfolio-edit-field-full">
                      <span>Description</span>
                      <textarea className="portfolio-edit-textarea" value={item.evidence} maxLength={1400} rows={3} onChange={(event) => updateListItem('highlights', index, { evidence: event.target.value })} />
                    </label>
                    <label className="portfolio-edit-field portfolio-edit-field-full">
                      <span>Project link (optional)</span>
                      <input
                        className="portfolio-edit-input"
                        type="url"
                        inputMode="url"
                        value={item.link ?? ''}
                        maxLength={500}
                        placeholder="https://your-project-link.com"
                        spellCheck={false}
                        onChange={(event) => handleProjectLinkChange(index, event.target.value)}
                      />
                    </label>
                  </div>
                  {hasFile && (
                    <div className="portfolio-edit-file-row">
                      <span className="portfolio-edit-file-meta">
                        <Check size={13} aria-hidden="true" />
                        <span title={item.fileName}>{item.fileName}</span>
                        <small>{getPortfolioProjectFileTypeLabel(item.fileType, item.fileName)}</small>
                      </span>
                      <button type="button" className="portfolio-edit-remove" onClick={() => clearProjectFile(index)} disabled={saving}>Remove file</button>
                      <span className="portfolio-edit-hint">Remove the file to add a project link instead.</span>
                    </div>
                  )}
                  {!hasFile && !hasLink && (
                    <div className="portfolio-edit-file-row">
                      <span className="portfolio-edit-hint">Add a project link above so visitors can open this project.</span>
                    </div>
                  )}
                </div>
              )
            })}
            <button type="button" className="portfolio-edit-add" onClick={() => setDraft((current) => ({ ...current, highlights: [...current.highlights, { title: '', evidence: '', link: '' }] }))} disabled={saving || draft.highlights.length >= 100}>
              <Plus size={13} aria-hidden="true" /> Add project
            </button>
          </section>

          <section className="portfolio-edit-group" aria-labelledby="portfolio-edit-sections-title">
            <h3 className="portfolio-edit-group-title" id="portfolio-edit-sections-title">Other resume sections</h3>
            <p className="portfolio-edit-group-note">
              Each entry gets its own optional website link. Entries from sections like Projects become clickable cards on your portfolio.
            </p>
            {draft.resumeSections.map((section, index) => (
              <div className="portfolio-edit-item" key={`section-${index}`}>
                <div className="portfolio-edit-item-head">
                  <strong>Section {index + 1}</strong>
                  <button type="button" className="portfolio-edit-remove" onClick={() => removeListItem('resumeSections', index)} disabled={saving}>Remove</button>
                </div>
                <div className="portfolio-edit-grid">
                  <label className="portfolio-edit-field portfolio-edit-field-full">
                    <span>Section title</span>
                    <input className="portfolio-edit-input" value={section.title} maxLength={100} onChange={(event) => updateListItem('resumeSections', index, { title: event.target.value })} />
                  </label>
                </div>
                <div className="portfolio-edit-entries">
                  {section.entries.map((entry, entryIndex) => (
                    <div className="portfolio-edit-entry" key={`section-${index}-entry-${entryIndex}`}>
                      <div className="portfolio-edit-grid">
                        <label className="portfolio-edit-field">
                          <span>Entry {entryIndex + 1}</span>
                          <input
                            className="portfolio-edit-input"
                            value={entry}
                            maxLength={1200}
                            onChange={(event) => updateResumeSectionEntry(index, entryIndex, { text: event.target.value })}
                          />
                        </label>
                        <label className="portfolio-edit-field">
                          <span>Project link (optional)</span>
                          <input
                            className="portfolio-edit-input"
                            type="url"
                            inputMode="url"
                            value={section.links?.[entryIndex] ?? ''}
                            maxLength={500}
                            placeholder="https://your-project-link.com"
                            spellCheck={false}
                            onChange={(event) => updateResumeSectionEntry(index, entryIndex, { link: event.target.value })}
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        className="portfolio-edit-remove portfolio-edit-entry-remove"
                        onClick={() => removeResumeSectionEntry(index, entryIndex)}
                        disabled={saving || section.entries.length <= 1}
                        aria-label={`Remove entry ${entryIndex + 1} from section ${index + 1}`}
                      >
                        Remove entry
                      </button>
                    </div>
                  ))}
                  <button type="button" className="portfolio-edit-add" onClick={() => addResumeSectionEntry(index)} disabled={saving || section.entries.length >= 100}>
                    <Plus size={13} aria-hidden="true" /> Add entry
                  </button>
                </div>
              </div>
            ))}
            <button type="button" className="portfolio-edit-add" onClick={() => setDraft((current) => ({ ...current, resumeSections: [...current.resumeSections, { title: '', entries: [''], links: [''] }] }))} disabled={saving || draft.resumeSections.length >= 100}>
              <Plus size={13} aria-hidden="true" /> Add section
            </button>
          </section>
        </div>
      </div>

      <div className="portfolio-edit-foot">
        <p className="portfolio-edit-foot-note">Changes go live on your public portfolio as soon as you save.</p>
        <div className="portfolio-edit-actions">
          <button type="button" className="portfolio-edit-secondary" onClick={onClose} disabled={saving}>Close</button>
          <button type="submit" className="portfolio-edit-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  )
}

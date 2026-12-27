'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Check, Eye, Lock } from 'lucide-react'
import { getPlanRequirementLabel, type PortfolioTemplateOffering } from '@/lib/portfolio-templates'
import { PortfolioTemplateExample } from '@/components/portfolio-template-example'

type PortfolioTemplatePickerProps = {
  templates: PortfolioTemplateOffering[]
  selectedSlug: string
  onSelect: (slug: string) => void
  onUpgrade: () => void
  onRetry?: () => void
  disabled?: boolean
  isLoading?: boolean
  loadError?: boolean
  highlightRequired?: boolean
  accentPicker?: ReactNode
}

export function PortfolioTemplatePicker({
  templates,
  selectedSlug,
  onSelect,
  onUpgrade,
  onRetry,
  disabled = false,
  isLoading = false,
  loadError = false,
  highlightRequired = false,
  accentPicker,
}: PortfolioTemplatePickerProps) {
  const [previewSlug, setPreviewSlug] = useState(selectedSlug)

  useEffect(() => {
    setPreviewSlug(selectedSlug)
  }, [selectedSlug])

  const previewTemplate = templates.find((template) => template.slug === previewSlug)
    ?? templates.find((template) => template.slug === selectedSlug)
    ?? templates[0]

  return (
    <section className="builder-template-picker" aria-labelledby="builder-template-title">
      <div className="builder-template-picker-head">
        <strong id="builder-template-title">Choose a portfolio template</strong>
        <span>{highlightRequired ? 'Select a template to generate your portfolio.' : 'Pick the style for this generated portfolio.'}</span>
      </div>
      {loadError ? (
        <div className="builder-template-load-error" role="alert">
          <p className="builder-template-desc">Portfolio templates could not be loaded right now. Try again or refresh the page.</p>
          {onRetry && <button type="button" className="builder-template-retry" onClick={onRetry}>Try again</button>}
        </div>
      ) : isLoading ? (
        <p className="builder-template-desc" role="status">Loading portfolio templates…</p>
      ) : (
        <>
          <div className="builder-template-grid" role="group" aria-labelledby="builder-template-title">
            {templates.map((template) => {
              const previewClass = template.slug === 'neural-core'
                ? 'builder-template-preview-neural'
                : template.slug === 'modern'
                  ? 'builder-template-preview-modern'
                  : 'builder-template-preview-editorial'
              const selected = selectedSlug === template.slug

              if (!template.available) {
                return (
                  <div key={template.slug} className="builder-template-option is-locked">
                    <div className={`builder-template-preview ${previewClass}`} aria-hidden="true" />
                    <div className="builder-template-meta">
                      <div className="builder-template-name-row">
                        <strong>{template.name}</strong>
                        <span className="builder-template-chip builder-template-chip-plan">{template.tagline}</span>
                      </div>
                      <span className="builder-template-desc">{template.description}</span>
                    </div>
                    <div className="builder-template-lock">
                      <span>
                        <Lock size={11} aria-hidden="true" /> Available on {template.enabled ? getPlanRequirementLabel(template) : 'select plans later'}
                      </span>
                      <div className="builder-template-lock-actions">
                        <button type="button" className="is-ghost" onClick={() => setPreviewSlug(template.slug)}>
                          <Eye size={11} aria-hidden="true" /> Preview example
                        </button>
                        <button type="button" onClick={onUpgrade}>View membership plans</button>
                      </div>
                    </div>
                  </div>
                )
              }

              return (
                <button
                  key={template.slug}
                  type="button"
                  aria-pressed={selected}
                  className="builder-template-option"
                  onClick={() => onSelect(template.slug)}
                  disabled={disabled}
                >
                  <div className={`builder-template-preview ${previewClass}`} aria-hidden="true" />
                  <div className="builder-template-meta">
                    <div className="builder-template-name-row">
                      <strong>{template.name}</strong>
                      <span className="builder-template-chip builder-template-chip-plan">{template.tagline}</span>
                      {selected && (
                        <span className="builder-template-chip builder-template-chip-selected">
                          <Check size={9} aria-hidden="true" /> Selected
                        </span>
                      )}
                    </div>
                    <span className="builder-template-desc">{template.description}</span>
                  </div>
                </button>
              )
            })}
          </div>
          {accentPicker}
        </>
      )}
      {!loadError && !isLoading && previewTemplate && (
        <div
          className="builder-template-example"
          role="group"
          aria-label={`Example preview of the ${previewTemplate.name} template`}
        >
          <div className="builder-template-example-head">
            <strong>Example preview — {previewTemplate.name}</strong>
            <span>
              {previewTemplate.available
                ? 'Sample content shown. Your resume details fill this layout when you generate.'
                : 'This template is locked on your plan, but you can still preview its layout.'}
            </span>
          </div>
          <div className="builder-template-example-frame">
            <div className="builder-template-example-bar" aria-hidden="true">
              <span />
              <span />
              <span />
              <em>infinitycoders.ai/p/infinity-coders-ai</em>
            </div>
            <div className="builder-template-example-viewport" aria-hidden="true">
              <PortfolioTemplateExample slug={previewTemplate.slug} />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

'use client'

import { Check, Lock } from 'lucide-react'
import { getPlanRequirementLabel, type PortfolioTemplateOffering } from '@/lib/portfolio-templates'

type PortfolioTemplatePickerProps = {
  templates: PortfolioTemplateOffering[]
  selectedSlug: string
  onSelect: (slug: string) => void
  onUpgrade: () => void
  disabled?: boolean
  isLoading?: boolean
  loadError?: boolean
  highlightRequired?: boolean
}

export function PortfolioTemplatePicker({
  templates,
  selectedSlug,
  onSelect,
  onUpgrade,
  disabled = false,
  isLoading = false,
  loadError = false,
  highlightRequired = false,
}: PortfolioTemplatePickerProps) {
  return (
    <section className="builder-template-picker" aria-labelledby="builder-template-title">
      <div className="builder-template-picker-head">
        <strong id="builder-template-title">Choose a portfolio template</strong>
        <span>{highlightRequired ? 'Select a template to generate your portfolio.' : 'Pick the style for this generated portfolio.'}</span>
      </div>
      {loadError ? (
        <p className="builder-template-desc" role="alert">Portfolio templates could not be loaded right now. Refresh the page to try again.</p>
      ) : isLoading ? (
        <p className="builder-template-desc" role="status">Loading portfolio templates…</p>
      ) : (
        <div className="builder-template-grid" role="radiogroup" aria-labelledby="builder-template-title">
          {templates.map((template) => {
            const previewClass = template.slug === 'neural-core'
              ? 'builder-template-preview-neural'
              : 'builder-template-preview-editorial'
            const selected = selectedSlug === template.slug

            if (!template.available) {
              return (
                <div
                  key={template.slug}
                  className="builder-template-option is-locked"
                  role="radio"
                  aria-checked={false}
                  aria-disabled="true"
                >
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
                    <button type="button" onClick={onUpgrade}>View membership plans</button>
                  </div>
                </div>
              )
            }

            return (
              <button
                key={template.slug}
                type="button"
                role="radio"
                aria-checked={selected}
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
      )}
    </section>
  )
}

'use client'

import { useEffect, useRef } from 'react'
import { ArrowUp, LoaderCircle, X } from 'lucide-react'
import { PortfolioAccentPicker } from '@/components/portfolio-accent-picker'
import { PortfolioTemplatePicker } from '@/components/portfolio-template-picker'
import { getPortfolioTemplateDefaultColor, getPortfolioTemplateDefinition, type PortfolioTemplateOffering } from '@/lib/portfolio-templates'

type PortfolioTemplateDialogProps = {
  open: boolean
  templates: PortfolioTemplateOffering[]
  selectedSlug: string
  onSelect: (slug: string) => void
  onConfirm: () => void
  onClose: () => void
  onUpgrade: () => void
  onRetry: () => void
  isLoading?: boolean
  loadError?: boolean
  highlightRequired?: boolean
  themeColor: string
  colorChosenByUser: boolean
  onThemeColorChange: (color: string) => void
  onThemeColorReset: () => void
  error?: string
  disabled?: boolean
}

export function PortfolioTemplateDialog({
  open,
  templates,
  selectedSlug,
  onSelect,
  onConfirm,
  onClose,
  onUpgrade,
  onRetry,
  isLoading = false,
  loadError = false,
  highlightRequired = false,
  themeColor,
  colorChosenByUser,
  onThemeColorChange,
  onThemeColorReset,
  error = '',
  disabled = false,
}: PortfolioTemplateDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeRef.current()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
  }, [open])

  if (!open) return null

  const selectedTemplate = templates.find((template) => template.slug === selectedSlug)
  const templateDefaultColor = selectedTemplate?.defaultThemeColor ?? getPortfolioTemplateDefaultColor(selectedSlug)
  const selectedTemplateName = selectedTemplate?.name ?? getPortfolioTemplateDefinition(selectedSlug).name

  return (
    <div
      className="builder-template-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeRef.current()
      }}
    >
      <div
        ref={dialogRef}
        className="builder-template-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="builder-template-title"
        tabIndex={-1}
      >
        <button
          type="button"
          className="builder-template-close"
          onClick={() => closeRef.current()}
          aria-label="Close template chooser"
        >
          <X size={16} aria-hidden="true" />
        </button>
        <PortfolioTemplatePicker
          templates={templates}
          selectedSlug={selectedSlug}
          onSelect={onSelect}
          onUpgrade={onUpgrade}
          onRetry={onRetry}
          disabled={disabled}
          isLoading={isLoading}
          loadError={loadError}
          highlightRequired={highlightRequired}
          accentPicker={(
            <PortfolioAccentPicker
              color={themeColor}
              defaultColor={templateDefaultColor}
              templateName={selectedTemplateName}
              colorChosenByUser={colorChosenByUser}
              onChange={onThemeColorChange}
              onUseDefault={onThemeColorReset}
              disabled={disabled || isLoading}
            />
          )}
        />
        {error && <p className="builder-template-error" role="alert">{error}</p>}
        <div className="builder-template-dialog-actions">
          <button type="button" className="builder-template-cancel" onClick={() => closeRef.current()} disabled={disabled}>
            Cancel
          </button>
          <button type="button" className="builder-template-confirm" onClick={onConfirm} disabled={disabled || loadError}>
            {disabled ? <LoaderCircle size={15} className="agent-spin" aria-hidden="true" /> : <ArrowUp size={15} aria-hidden="true" />}
            Generate portfolio
          </button>
        </div>
      </div>
    </div>
  )
}

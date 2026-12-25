'use client'

import { Check, Moon, Sun } from 'lucide-react'
import { useTheme } from '@/components/theme-provider'
import type { Theme } from '@/lib/theme'

const options: { value: Theme; label: string; description: string; Icon: typeof Moon }[] = [
  { value: 'dark', label: 'Dark Mode', description: 'Charcoal canvas with soft blue accents.', Icon: Moon },
  { value: 'light', label: 'White Mode', description: 'Porcelain canvas with azure accents.', Icon: Sun },
]

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme()

  return (
    <section className="agent-appearance-settings" aria-labelledby="agent-appearance-title">
      <div className="agent-appearance-heading">
        <h2 id="agent-appearance-title">Appearance</h2>
        <p>Choose how Infinity Coders looks on this device. Dark Mode is the default.</p>
      </div>
      <div className="agent-appearance-options" role="radiogroup" aria-labelledby="agent-appearance-title">
        {options.map(({ value, label, description, Icon }) => {
          const selected = theme === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              className="agent-appearance-option"
              data-selected={selected ? 'true' : undefined}
              onClick={() => setTheme(value)}
            >
              <span className="agent-appearance-preview" data-mode={value} aria-hidden="true">
                <span className="agent-appearance-preview-bar" />
                <span className="agent-appearance-preview-row" />
                <span className="agent-appearance-preview-row" />
              </span>
              <span className="agent-appearance-copy">
                <span className="agent-appearance-title">
                  <strong>
                    <Icon size={15} aria-hidden="true" />
                    {label}
                  </strong>
                  <span className="agent-appearance-check" aria-hidden="true">
                    {selected && <Check size={13} />}
                  </span>
                </span>
                <span>{description}</span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

'use client'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DEFAULT_PORTFOLIO_COLOR, PORTFOLIO_COLOR_PRESETS, isValidPortfolioColor } from '@/lib/portfolio-color'

type PortfolioAccentPickerProps = {
  color: string
  disabled?: boolean
  onChange: (color: string) => void
}

export function PortfolioAccentPicker({ color, disabled = false, onChange }: PortfolioAccentPickerProps) {
  const normalizedColor = color.toLowerCase()
  const presetSelected = PORTFOLIO_COLOR_PRESETS.some((preset) => preset.color === normalizedColor)

  return (
    <div className="agent-theme-picker">
      <div className="agent-theme-picker-copy">
        <strong>Portfolio accent</strong>
        <span>Pick the exact color your generated portfolio uses. A color named in your prompt applies only when you have not picked one here.</span>
      </div>
      <div className="agent-theme-picker-controls">
        <ToggleGroup
          className="agent-theme-options"
          value={presetSelected ? [normalizedColor] : []}
          onValueChange={(value) => {
            const selectedColor = value[0]
            if (selectedColor) onChange(selectedColor)
          }}
          aria-label="Choose a portfolio color"
          disabled={disabled}
        >
          {PORTFOLIO_COLOR_PRESETS.map((preset) => (
            <ToggleGroupItem
              key={preset.color}
              className="agent-theme-swatch"
              value={preset.color}
              aria-label={`${preset.name} ${preset.color}`}
              title={`${preset.name} · ${preset.color}`}
            ><span style={{ backgroundColor: preset.color }} /></ToggleGroupItem>
          ))}
        </ToggleGroup>
        <label className="agent-theme-custom">
          <input
            type="color"
            aria-label="Choose a custom portfolio color"
            value={isValidPortfolioColor(color) ? color : DEFAULT_PORTFOLIO_COLOR}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
          />
          <span>Custom</span>
        </label>
        <label className="agent-theme-hex">
          <span>HEX</span>
          <input
            type="text"
            aria-label="Custom hex color"
            value={color}
            onChange={(event) => onChange(event.target.value)}
            placeholder={DEFAULT_PORTFOLIO_COLOR}
            maxLength={7}
            pattern="^#[0-9a-fA-F]{6}$"
            title="Enter a 6-digit hex color, such as #b85e42."
            disabled={disabled}
          />
        </label>
      </div>
    </div>
  )
}

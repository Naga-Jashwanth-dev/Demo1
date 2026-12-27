'use client'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { PORTFOLIO_COLOR_PRESETS, isValidPortfolioColor } from '@/lib/portfolio-color'

type PortfolioAccentPickerProps = {
  color: string
  defaultColor: string
  templateName: string
  colorChosenByUser: boolean
  disabled?: boolean
  onChange: (color: string) => void
  onUseDefault: () => void
}

export function PortfolioAccentPicker({
  color,
  defaultColor,
  templateName,
  colorChosenByUser,
  disabled = false,
  onChange,
  onUseDefault,
}: PortfolioAccentPickerProps) {
  const normalizedColor = color.toLowerCase()
  const presetSelected = PORTFOLIO_COLOR_PRESETS.some((preset) => preset.color === normalizedColor)

  return (
    <div className="agent-theme-picker">
      <div className="agent-theme-picker-copy">
        <strong>Portfolio accent</strong>
        <span>
          {colorChosenByUser
            ? `Using your selected color. Leave it, or reset to the ${templateName} template default.`
            : `No color is picked automatically. If you choose none, the ${templateName} template default (${defaultColor}) is used.`}
        </span>
      </div>
      <div className="agent-theme-picker-controls">
        <ToggleGroup
          className="agent-theme-options"
          value={colorChosenByUser && presetSelected ? [normalizedColor] : []}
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
            value={isValidPortfolioColor(color) ? color : defaultColor}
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
            value={colorChosenByUser ? color : ''}
            onChange={(event) => onChange(event.target.value)}
            placeholder={defaultColor}
            maxLength={7}
            pattern="^#[0-9a-fA-F]{6}$"
            title="Enter a 6-digit hex color, such as #b85e42."
            disabled={disabled}
          />
        </label>
        <button
          type="button"
          className="agent-theme-default"
          onClick={onUseDefault}
          disabled={disabled || !colorChosenByUser}
        >
          Template default
        </button>
      </div>
    </div>
  )
}

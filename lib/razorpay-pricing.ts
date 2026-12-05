export function toRazorpayMinorUnits(amount: number, currency: string) {
  try {
    const fractionDigits = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
    const multiplier = 10 ** fractionDigits
    const scaledAmount = amount * multiplier
    const minorUnits = Math.round(scaledAmount)
    if (!Number.isSafeInteger(minorUnits) || minorUnits <= 0 || Math.abs(scaledAmount - minorUnits) > 0.000001) return null
    return minorUnits
  } catch {
    return null
  }
}

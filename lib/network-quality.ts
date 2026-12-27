export type NetworkQuality = 'offline' | 'slow' | 'moderate' | 'fast'

type NetworkSignals = {
  online?: boolean
  saveData?: boolean
  effectiveType?: string
  downlink?: number
}

type ConnectionLike = {
  effectiveType?: string
  saveData?: boolean
  downlink?: number
  addEventListener?: (type: 'change', listener: () => void) => void
  removeEventListener?: (type: 'change', listener: () => void) => void
}

export function resolveNetworkQuality(signals: NetworkSignals): NetworkQuality {
  if (signals.online === false) return 'offline'
  if (signals.saveData) return 'slow'
  const effectiveType = signals.effectiveType?.toLowerCase()
  if (effectiveType === 'slow-2g' || effectiveType === '2g') return 'slow'
  if (effectiveType === '3g') return 'moderate'
  // Browsers that omit effectiveType still expose Mbps estimates; only very low values mean a slow link.
  if (typeof signals.downlink === 'number' && signals.downlink > 0 && signals.downlink < 0.6) return 'slow'
  return 'fast'
}

function readConnection(): ConnectionLike | undefined {
  if (typeof navigator === 'undefined') return undefined
  const candidate = navigator as Navigator & {
    connection?: ConnectionLike
    mozConnection?: ConnectionLike
    webkitConnection?: ConnectionLike
  }
  // Safari exposes neither property, Firefox shipped mozConnection first; all are optional.
  return candidate.connection ?? candidate.mozConnection ?? candidate.webkitConnection
}

export function readNetworkQuality(): NetworkQuality {
  if (typeof navigator === 'undefined') return 'fast'
  const connection = readConnection()
  return resolveNetworkQuality({
    online: navigator.onLine,
    saveData: connection?.saveData,
    effectiveType: connection?.effectiveType,
    downlink: connection?.downlink,
  })
}

export function isLimitedNetwork(quality: NetworkQuality) {
  return quality === 'slow' || quality === 'moderate'
}

export function adaptiveTimeoutMs(baseMs: number, limitedMs: number, quality: NetworkQuality = readNetworkQuality()) {
  return isLimitedNetwork(quality) ? Math.max(baseMs, limitedMs) : baseMs
}

export function subscribeNetworkQuality(listener: (quality: NetworkQuality) => void) {
  if (typeof window === 'undefined') return () => undefined
  const connection = readConnection()
  const notify = () => listener(readNetworkQuality())
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  connection?.addEventListener?.('change', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
    connection?.removeEventListener?.('change', notify)
  }
}

/**
 * Mirrors connection quality onto the root element so CSS can drop expensive
 * effects on slow links or Data Saver without every component subscribing.
 */
export function applyNetworkQualityAttributes(quality: NetworkQuality = readNetworkQuality()) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.network = quality
  const connection = readConnection()
  if (connection?.saveData) root.dataset.saveData = 'true'
  else delete root.dataset.saveData
}

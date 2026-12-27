import type { ReactNode } from 'react'

export function AppLoadingGate({ children }: { children: ReactNode }) {
  return <div className="app-loading-content app-loading-content--ready">{children}</div>
}

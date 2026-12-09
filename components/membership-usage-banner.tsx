'use client'

import { BadgeCheck } from 'lucide-react'

export type UsageSummary = {
  planCode: string
  label: string
  used: number
  limit: number
  included?: boolean
}

export function MembershipUsageBanner({ usage, onManage, showManage = true }: { usage: UsageSummary; onManage: () => void; showManage?: boolean }) {
  const included = usage.included !== false && usage.limit > 0

  return (
    <aside className="agent-membership-usage" aria-label={`${usage.planCode} ${usage.label} usage`}>
      <BadgeCheck aria-hidden="true" />
      <span><strong>{usage.planCode}</strong> · {included
        ? `${usage.used} of ${usage.limit} ${usage.label} used this month`
        : `${usage.label} are not included with this plan`}</span>
      {showManage && <button type="button" onClick={onManage}>Manage</button>}
    </aside>
  )
}

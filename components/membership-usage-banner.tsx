'use client'

import { BadgeCheck } from 'lucide-react'

export type UsageSummary = {
  planCode: string
  label: string
  used: number
  limit: number
}

export function MembershipUsageBanner({ usage, onManage }: { usage: UsageSummary; onManage: () => void }) {
  return (
    <aside className="agent-membership-usage" aria-label="Current membership usage">
      <BadgeCheck aria-hidden="true" />
      <span><strong>{usage.planCode}</strong> · {usage.limit > 0
        ? `${usage.used} of ${usage.limit} ${usage.label} used this month`
        : `${usage.label} are not included with this plan`}</span>
      <button type="button" onClick={onManage}>Manage</button>
    </aside>
  )
}

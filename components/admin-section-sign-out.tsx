'use client'

import { useEffect } from 'react'
import { createAppAuthClient } from '@/lib/auth/client'

export function AdminSectionSignOut({ authBaseUrl }: { authBaseUrl: string }) {
  useEffect(() => {
    void createAppAuthClient(authBaseUrl).signOut()
  }, [authBaseUrl])

  return (
    <p className="login-auth-error" role="alert">
      Administrator accounts sign in only from the Admin tab. You have been signed out of this section.
    </p>
  )
}

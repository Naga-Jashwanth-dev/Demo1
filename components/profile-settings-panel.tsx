'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CircleUserRound, ImagePlus } from 'lucide-react'
import { AppearanceSettings } from '@/components/appearance-settings'

type AccountProfile = {
  name: string | null
  email: string
  role: string
  createdAt: string
  phoneNumber: string | null
  gender: 'male' | 'female' | null
  profileImageUrl: string | null
  isAdmin: boolean
}

type UpdatedProfile = Pick<AccountProfile, 'phoneNumber' | 'gender' | 'profileImageUrl'>

export function ProfileSettingsPanel({
  profile,
  isLoading,
  error,
  fallbackName,
  onProfileUpdated,
}: {
  profile?: AccountProfile
  isLoading: boolean
  error?: string
  fallbackName: string
  onProfileUpdated: (profile: UpdatedProfile) => void
}) {
  const imageInputRef = useRef<HTMLInputElement>(null)
  const [image, setImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')

  useEffect(() => {
    if (!image) {
      setImagePreview('')
      return
    }
    const objectUrl = URL.createObjectURL(image)
    setImagePreview(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [image])

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaveError('')
    setSaveMessage('')
    setSaving(true)
    try {
      const response = await fetch('/api/account/profile', {
        method: 'PUT',
        credentials: 'same-origin',
        body: new FormData(event.currentTarget),
      })
      const payload = await response.json().catch(() => null) as { error?: string; profile?: UpdatedProfile } | null
      if (!response.ok || !payload?.profile) throw new Error(payload?.error || 'Account settings could not be saved.')
      onProfileUpdated(payload.profile)
      setImage(null)
      if (imageInputRef.current) imageInputRef.current.value = ''
      setSaveMessage('Your account settings have been saved.')
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : 'Account settings could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="dashboard-option-panel agent-profile-settings-page" aria-labelledby="agent-profile-page-title">
      <p className="agent-eyebrow">ACCOUNT SETTINGS</p>
      <h1 id="agent-profile-page-title">Your profile</h1>
      <p className="dashboard-option-description">Manage your account details and profile image.</p>
      {error ? <p className="agent-profile-page-state is-error" role="alert">Account details could not be loaded. Please refresh and try again.</p>
        : isLoading || !profile ? <p className="agent-profile-page-state" role="status">Loading your account details…</p>
          : <>
            <dl className="agent-profile-details">
              <div><dt>Name</dt><dd>{profile.name || fallbackName}</dd></div>
              <div><dt>Email</dt><dd>{profile.email}</dd></div>
              <div><dt>Account type</dt><dd>{profile.role}</dd></div>
              <div><dt>Member since</dt><dd>{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(profile.createdAt))}</dd></div>
            </dl>
            <form className="agent-profile-settings-form" onSubmit={saveSettings}>
              <h2>Personal settings</h2>
              <div className="agent-profile-image-field">
                <div className="agent-profile-image-preview">
                  {imagePreview || profile.profileImageUrl
                    ? <img src={imagePreview || profile.profileImageUrl || ''} alt="Profile image preview" />
                    : <CircleUserRound size={24} aria-hidden="true" />}
                </div>
                <div className="agent-profile-image-copy"><strong>Profile image</strong><span>JPG, PNG, or WebP · up to 5 MB</span></div>
                <button className="agent-profile-image-button" type="button" onClick={() => imageInputRef.current?.click()} disabled={saving}>
                  <ImagePlus size={15} aria-hidden="true" /> {imagePreview || profile.profileImageUrl ? 'Change image' : 'Choose image'}
                </button>
                <input
                  ref={imageInputRef}
                  className="agent-hidden-input"
                  type="file"
                  name="profileImage"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Upload a profile image"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
                      setImage(null)
                      setSaveError('Choose a JPG, PNG, or WebP image smaller than 5 MB.')
                      event.currentTarget.value = ''
                      return
                    }
                    setSaveError('')
                    setImage(file)
                  }}
                  disabled={saving}
                />
              </div>
              {profile.isAdmin ? <input type="hidden" name="gender" value={profile.gender ?? ''} /> : <>
                <label htmlFor="profile-phone-number">Phone number</label>
                <input id="profile-phone-number" name="phoneNumber" type="tel" autoComplete="tel" defaultValue={profile.phoneNumber ?? ''} minLength={7} maxLength={30} required />
                <label htmlFor="profile-gender">Gender</label>
                <select id="profile-gender" name="gender" defaultValue={profile.gender ?? ''}>
                  <option value="">Not specified</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </>}
              {saveError && <p className="agent-profile-page-state is-error" role="alert">{saveError}</p>}
              {saveMessage && <p className="agent-profile-page-state is-success" role="status">{saveMessage}</p>}
              <button className="agent-profile-save-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
            </form>
          </>}
      <AppearanceSettings />
    </section>
  )
}

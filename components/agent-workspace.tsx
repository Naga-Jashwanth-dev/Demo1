'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Image from 'next/image'
import { getResumeFileExtension, supportedResumeExtensions } from '@/lib/resume-file-types'
import { createAppAuthClient } from '@/lib/auth/client'
import { ChatbotAgent, type ChatbotDashboardRequest } from '@/components/chatbot-agent'
import { DashboardSidebar, type DashboardOption } from '@/components/dashboard-sidebar'
import { DashboardOptionPanel } from '@/components/dashboard-option-panel'
import { DashboardHome } from '@/components/dashboard-home'
import { MembershipUsageBanner } from '@/components/membership-usage-banner'
import { MembershipDashboard } from '@/components/membership-dashboard'
import { AdministratorRoster } from '@/components/administrator-roster'
import { LegalPolicyLinks } from '@/components/legal-policy-page'
import type { MembershipMetric, MembershipResponse } from '@/lib/membership-types'
import { isSupportedPortfolioPortraitFile, portfolioPortraitMaxBytes, portfolioPortraitSourceMaxBytes, portfolioResumeMaxBytes } from '@/lib/portfolio-upload-limits'
import { copyTextToClipboard } from '@/lib/copy-to-clipboard'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import useSWR from 'swr'
import {
  ArrowUp,
  BadgeCheck,
  Check,
  Download,
  CircleUserRound,
  FileText,
  Globe2,
  House,
  ImagePlus,
  Link2,
  LoaderCircle,
  LogOut,
  PanelLeft,
  Plus,
  X,
} from 'lucide-react'

type PortfolioHistoryItem = {
  id: string
  slug: string
  name: string
  title: string
  location: string | null
  published: boolean
  createdAt: string
  publicUrl: string | null
}

type PortfolioHistoryResponse = { portfolios: PortfolioHistoryItem[] }
type AccountProfileResponse = { profile: { name: string | null; email: string; role: string; createdAt: string; phoneNumber: string | null; gender: 'male' | 'female' | null; profileImageUrl: string | null; isAdmin: boolean } }
type WorkspaceHistoryEntry = {
  selectedDashboardOption: DashboardOption
  dashboardPanel: 'scheduled' | 'library' | 'plugins' | 'resume-builder' | 'app-builder' | 'membership' | null
  activeAgent: 'portfolio' | 'chatbot'
}

const workspaceHistoryKey = '__infinityWorkspaceView'

async function fetchAccountProfile(url: string): Promise<AccountProfileResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Account details could not be loaded.')
  return payload as AccountProfileResponse
}

async function fetchMembership(url: string): Promise<MembershipResponse> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Membership details could not be loaded.')
  return payload as MembershipResponse
}

type Portfolio = {
  id: string
  slug: string
  publicUrl: string | null
  published: boolean
  name: string
  title: string
  themeColor: string
  location: string
  summary: string
  experience: Array<{ role: string; company: string; dates: string; description: string }>
  skills: string[]
  education: Array<{ degree: string; school: string; dates: string }>
  highlights: Array<{ title: string; evidence: string }>
}

const resumeFileAccept = supportedResumeExtensions.map((extension) => `.${extension}`).join(',')

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number) {
  if (typeof canvas.toBlob === 'function') {
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('This photo could not be optimized. Try another JPG, PNG, or WebP image.')), 'image/jpeg', quality)
    })
  }

  const dataUrl = canvas.toDataURL('image/jpeg', quality)
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  return Promise.resolve(new Blob([bytes], { type: 'image/jpeg' }))
}

async function optimizePortfolioPortrait(file: File) {
  const objectUrl = URL.createObjectURL(file)
  const image = new window.Image()
  image.crossOrigin = 'anonymous'

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('This photo could not be opened. Choose a JPG, PNG, or WebP image.'))
      image.src = objectUrl
    })

    if (!image.naturalWidth || !image.naturalHeight) throw new Error('This photo could not be opened. Choose a different image.')

    let scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight))
    let quality = 0.88

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d', { alpha: false })
      if (!context) throw new Error('This photo could not be optimized in your browser. Choose a smaller image.')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      const blob = await canvasToJpegBlob(canvas, quality)
      if (blob.size <= portfolioPortraitMaxBytes) {
        const baseName = file.name.replace(/\.[^.]*$/, '') || 'portfolio-portrait'
        return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg', lastModified: Date.now() })
      }

      scale *= 0.82
      quality = Math.max(0.58, quality - 0.06)
    }

    throw new Error('This photo is too large to optimize. Choose a smaller image and try again.')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

const prompts = [
  'Turn my experience into a portfolio',
  'Help me tell my career story',
  'Showcase my strongest projects',
]

const defaultPortfolioColor = '#b85e42'
const portfolioColorPattern = /^#[\da-fA-F]{6}$/
const portfolioColorPromptPattern = /\b(?:colou?r|red|orange|yellow|green|blue|purple|pink|brown|black|white|gray|grey|cyan|magenta|teal|turquoise|navy|indigo|violet|maroon|olive|lime|aqua|silver|gold|beige|coral|crimson|lavender|mint|sage|plum|forest|ocean|terracotta)\b|#[\da-fA-F]{6}/i
const portfolioColorPresets = [
  { name: 'Terracotta', color: '#b85e42' },
  { name: 'Ocean', color: '#2f6f78' },
  { name: 'Forest', color: '#4d7554' },
  { name: 'Indigo', color: '#5b62a8' },
  { name: 'Plum', color: '#8a5378' },
]

function getUsageForAgent(membership: NonNullable<MembershipResponse['membership']>, option: DashboardOption) {
  const metric: MembershipMetric = option === 'images'
    ? 'image_generations'
    : option === 'resume-builder'
      ? 'resume_generations'
      : option === 'app-builder'
        ? 'app_generations'
        : option === 'portfolio' || option === 'explore' || option === 'library' || option === 'home'
          ? 'portfolio_generations'
          : 'chat_messages'
  const entries = {
    chat_messages: { label: 'AI chat messages', used: membership.usage.chatMessages, limit: membership.plan.monthlyChatLimit, included: membership.plan.allowAiChat },
    portfolio_generations: { label: 'portfolio builds', used: membership.usage.portfolioGenerations, limit: membership.plan.monthlyPortfolioLimit, included: membership.plan.allowPortfolioBuilder },
    document_generations: { label: 'document analyses', used: membership.usage.documentGenerations, limit: membership.plan.monthlyDocumentLimit, included: membership.plan.allowDocumentAnalysis },
    image_generations: { label: 'AI images', used: membership.usage.imageGenerations, limit: membership.plan.monthlyImageLimit, included: membership.plan.allowImageGeneration },
    resume_generations: { label: 'resume builds', used: membership.usage.resumeGenerations, limit: membership.plan.monthlyResumeLimit, included: true },
    app_generations: { label: 'app builds', used: membership.usage.appGenerations, limit: membership.plan.monthlyAppLimit, included: membership.plan.allowAppBuilder },
  }
  const metrics: MembershipMetric[] = option === 'new-chat'
    ? ['chat_messages']
    : option === 'images'
      ? ['image_generations']
      : [metric]
  return metrics.map((usageMetric) => ({ ...entries[usageMetric], planCode: membership.planCode }))
}

function PortfolioGenerationScreen({ elapsedSeconds }: { elapsedSeconds: number }) {
  const elapsedTime = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`

  return (
    <main className="agent-generation-screen" aria-busy="true">
      <header className="agent-generation-header">
        <Image src="/infinity-coders-logo.png" alt="" aria-hidden="true" width={36} height={36} />
        <span>INFINITY CODERS</span>
      </header>
      <div className="agent-generation-content">
        <section className="agent-generation-card" aria-labelledby="agent-generation-title">
          <div className="agent-generation-orbit" aria-hidden="true"><LoaderCircle size={34} /></div>
          <p className="agent-generation-eyebrow">YOUR NEXT OPPORTUNITY IS TAKING SHAPE</p>
          <h1 id="agent-generation-title">Creating your portfolio</h1>
          <p className="agent-generation-description">We&apos;re turning your experience into a polished, shareable page. This can take a little while.</p>
          <div className="agent-generation-progress" aria-hidden="true"><span /></div>
          <p className="agent-generation-status" role="status">Creating your portfolio and shareable URL…</p>
          <p className="agent-generation-elapsed">Time elapsed <span>{elapsedTime}</span></p>
        </section>
        <p className="agent-generation-note">Keep this tab open. We&apos;ll take you to your portfolio as soon as it&apos;s ready.</p>
      </div>
    </main>
  )
}

export function AgentWorkspace({ authBaseUrl }: { authBaseUrl?: string }) {
  const { data: candidate, isLoading: isCheckingSession, mutate: updateSession } = useSWR(
    authBaseUrl ? ['candidate-session', authBaseUrl] : null,
    async ([, baseUrl]) => {
      const auth = createAppAuthClient(baseUrl)
      const result = await auth.getSession()
      if (result.error) throw new Error(result.error.message)
      return result.data?.user ?? null
    },
    { revalidateOnFocus: true },
  )
  const { data: accountProfileData, error: accountProfileError, mutate: refreshAccountProfile } = useSWR<AccountProfileResponse>(
    candidate?.id ? '/api/account/profile' : null,
    fetchAccountProfile,
  )
  const { data: membershipData, error: membershipError, isLoading: isLoadingMembership, mutate: refreshMembership } = useSWR<MembershipResponse>(
    candidate?.id ? '/api/membership' : null,
    fetchMembership,
    { revalidateOnFocus: true, refreshInterval: 30_000 },
  )
  const {
    data: portfolioHistoryData,
    error: portfolioHistoryError,
    isLoading: isLoadingHistory,
    mutate: refreshPortfolioHistory,
  } = useSWR<PortfolioHistoryResponse>(candidate?.id ? '/api/portfolios' : null, async (url: string) => {
    const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
    const payload = await response.json()
    if (!response.ok) throw new Error(payload.error || 'Unable to load your portfolio history.')
    return payload as PortfolioHistoryResponse
  }, { revalidateOnFocus: true })
  const [resume, setResume] = useState<File | null>(null)
  const [portrait, setPortrait] = useState<File | null>(null)
  const [uploadedPortrait, setUploadedPortrait] = useState<{ file: File; path: string } | null>(null)
  const [note, setNote] = useState('')
  const [themeColor, setThemeColor] = useState(defaultPortfolioColor)
  const [loading, setLoading] = useState(false)
  const [generationSeconds, setGenerationSeconds] = useState(0)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null)
  const [visibilityUpdatingId, setVisibilityUpdatingId] = useState<string | null>(null)
  const [visibilityError, setVisibilityError] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [downloadingPortfolio, setDownloadingPortfolio] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copyLinkError, setCopyLinkError] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [selectedDashboardOption, setSelectedDashboardOption] = useState<DashboardOption>('home')
  const [dashboardPanel, setDashboardPanel] = useState<'scheduled' | 'library' | 'plugins' | 'resume-builder' | 'app-builder' | 'membership' | null>(null)
  const [membershipCheckoutNotice, setMembershipCheckoutNotice] = useState<'success' | null>(null)
  const [chatbotDashboardRequest, setChatbotDashboardRequest] = useState<ChatbotDashboardRequest>({ action: 'new-chat', token: 0 })
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [profileDialogOpen, setProfileDialogOpen] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)
  const [profileSaveError, setProfileSaveError] = useState('')
  const [profileSaveMessage, setProfileSaveMessage] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileImage, setProfileImage] = useState<File | null>(null)
  const [profileImagePreview, setProfileImagePreview] = useState('')
  const [activeAgent, setActiveAgent] = useState<'portfolio' | 'chatbot'>('portfolio')
  const [portraitPreview, setPortraitPreview] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const resumeRef = useRef<HTMLInputElement>(null)
  const portraitRef = useRef<HTMLInputElement>(null)
  const profileImageRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const url = new URL(window.location.href)
    const checkoutResult = url.searchParams.get('membership_checkout')
    if (checkoutResult !== 'success') return

    setDashboardPanel('membership')
    setMembershipCheckoutNotice('success')
    url.searchParams.delete('membership_checkout')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  }, [])

  useEffect(() => {
    const initialView: WorkspaceHistoryEntry = {
      selectedDashboardOption,
      dashboardPanel,
      activeAgent,
    }
    window.history.replaceState({
      ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}),
      [workspaceHistoryKey]: initialView,
    }, '')

    function restoreWorkspaceView(event: PopStateEvent) {
      const state = event.state as { [workspaceHistoryKey]?: WorkspaceHistoryEntry } | null
      const view = state?.[workspaceHistoryKey]
      if (!view) {
        setSelectedDashboardOption('home')
        setDashboardPanel(null)
        setActiveAgent('portfolio')
        return
      }
      setSelectedDashboardOption(view.selectedDashboardOption)
      setDashboardPanel(view.dashboardPanel)
      setActiveAgent(view.activeAgent)
      setMobileMenu(false)
    }

    window.addEventListener('popstate', restoreWorkspaceView)
    return () => window.removeEventListener('popstate', restoreWorkspaceView)
  }, [])

  useEffect(() => {
    if (candidate) setActiveAgent('portfolio')
  }, [candidate])

  useEffect(() => {
    if (!profileMenuOpen) return

    function dismissProfileMenu(event: PointerEvent) {
      if (event.target instanceof Node && !profileMenuRef.current?.contains(event.target)) setProfileMenuOpen(false)
    }
    function dismissProfileMenuOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setProfileMenuOpen(false)
    }

    document.addEventListener('pointerdown', dismissProfileMenu)
    document.addEventListener('keydown', dismissProfileMenuOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissProfileMenu)
      document.removeEventListener('keydown', dismissProfileMenuOnEscape)
    }
  }, [profileMenuOpen])

  useEffect(() => {
    if (!portrait) {
      setPortraitPreview('')
      return
    }
    const url = URL.createObjectURL(portrait)
    setPortraitPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [portrait])

  useEffect(() => {
    if (!profileImage) {
      setProfileImagePreview('')
      return
    }
    const url = URL.createObjectURL(profileImage)
    setProfileImagePreview(url)
    return () => URL.revokeObjectURL(url)
  }, [profileImage])

  useEffect(() => {
    if (!loading) {
      setGenerationSeconds(0)
      return
    }
    const startedAt = Date.now()
    const timer = window.setInterval(() => {
      setGenerationSeconds(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [loading])

  async function createPortfolio(event?: FormEvent) {
    event?.preventDefault()
    setError('')
    if (!candidate) return setError('Sign in or create an account before saving a portfolio.')
    if (!resume) return setError('Add a resume document so I can build from your real experience.')
    if (!portrait) return setError('Add a profile photo for your portfolio.')
    if (!isSupportedPortfolioPortraitFile(portrait)) {
      return setError(`Choose a JPG, PNG, or WebP portrait up to ${portfolioPortraitSourceMaxBytes / (1024 * 1024)} MB.`)
    }
    const requestedPreset = portfolioColorPresets.find((preset) => new RegExp(`\\b${preset.name}\\b`, 'i').test(note))
    const requestedHex = note.match(/#[\da-fA-F]{6}/)?.[0]
    const requestedColorWords = [
      { pattern: /\b(?:blue|teal|cyan|ocean)\b/i, color: '#2f6f78' },
      { pattern: /\b(?:green|forest|sage)\b/i, color: '#4d7554' },
      { pattern: /\b(?:purple|plum|pink|magenta)\b/i, color: '#8a5378' },
      { pattern: /\b(?:indigo|navy)\b/i, color: '#5b62a8' },
      { pattern: /\b(?:red|orange|gold|yellow|terracotta)\b/i, color: '#b85e42' },
    ]
    const requestedColor = requestedColorWords.find(({ pattern }) => pattern.test(note))?.color
    const finalThemeColor = requestedPreset?.color || requestedHex || requestedColor || themeColor
    if (!portfolioColorPattern.test(finalThemeColor)) return setError('Enter a valid 6-digit hex color, such as #b85e42.')
    setThemeColor(finalThemeColor)
    setLoading(true)
    const form = new FormData()
    form.set('resume', resume)
    form.set('note', note)
    form.set('themeColor', finalThemeColor)
    try {
      let portraitPath = uploadedPortrait?.file === portrait ? uploadedPortrait.path : ''
      if (!portraitPath) {
        const portraitForm = new FormData()
        const portraitToUpload = portrait.size > portfolioPortraitMaxBytes ? await optimizePortfolioPortrait(portrait) : portrait
        portraitForm.set('portrait', portraitToUpload)
        const portraitResponse = await fetch('/api/portfolios/photo', {
          method: 'POST',
          credentials: 'same-origin',
          body: portraitForm,
        })
        const portraitResult = await portraitResponse.json().catch(() => null) as { portraitPath?: string; error?: string } | null
        if (!portraitResponse.ok || !portraitResult?.portraitPath) {
          throw new Error(portraitResult?.error || 'The portrait could not be uploaded. Please try again.')
        }
        portraitPath = portraitResult.portraitPath
        setUploadedPortrait({ file: portrait, path: portraitPath })
      }
      form.set('portraitPath', portraitPath)
      const response = await fetch('/api/portfolios', { method: 'POST', credentials: 'same-origin', body: form })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || 'Portfolio generation failed. Please try again.')
      if (!result?.portfolio) throw new Error('The portfolio service returned an incomplete response. Please try again.')
      setPortfolio({ ...result.portfolio, publicUrl: result.portfolio.publicUrl ?? null })
      void refreshPortfolioHistory().catch(() => undefined)
    } catch (caught) {
      if (caught instanceof TypeError && /fetch|network|load failed/i.test(caught.message)) {
        setError('Could not reach the portfolio service. Check your connection and try again; your files are still attached.')
      } else {
        setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.')
      }
    } finally {
      setLoading(false)
      void refreshMembership().catch(() => undefined)
    }
  }

  async function copyLink() {
    if (!portfolio?.published || !portfolio.publicUrl) return
    setCopyLinkError('')
    const copiedSuccessfully = await copyTextToClipboard(portfolio.publicUrl)
    if (!copiedSuccessfully) {
      setCopyLinkError('The portfolio link could not be copied. Select the URL to copy it manually.')
      return
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  async function downloadPortfolioDocument() {
    if (!portfolio) return
    setDownloadError('')
    setDownloadingPortfolio(true)
    try {
      const response = await fetch(`/api/portfolios/${portfolio.id}/download`, { credentials: 'same-origin' })
      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        throw new Error(payload?.error || 'The editable PowerPoint could not be downloaded.')
      }
      const file = await response.blob()
      const downloadUrl = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = `${portfolio.slug}-portfolio.pptx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
    } catch (caught) {
      setDownloadError(caught instanceof Error ? caught.message : 'The editable PowerPoint could not be downloaded.')
    } finally {
      setDownloadingPortfolio(false)
    }
  }

  async function updatePortfolioVisibility(id: string, published: boolean) {
    setVisibilityError('')
    setVisibilityUpdatingId(id)
    try {
      const response = await fetch(`/api/portfolios/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ published }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Portfolio privacy could not be updated.')

      setPortfolio((current) => current?.id === id ? {
        ...current,
        published,
        publicUrl: payload.portfolio.publicUrl ?? null,
      } : current)
      await refreshPortfolioHistory()
    } catch (caught) {
      setVisibilityError(caught instanceof Error ? caught.message : 'Portfolio privacy could not be updated.')
    } finally {
      setVisibilityUpdatingId(null)
    }
  }

  async function signOut() {
    if (!authBaseUrl) return
    setSigningOut(true)
    setSignOutError('')
    try {
      const auth = createAppAuthClient(authBaseUrl)
      const result = await auth.signOut()
      if (result.error) throw new Error(result.error.message)
      await updateSession(null, { revalidate: false })
    } catch (caught) {
      setSignOutError(caught instanceof Error ? caught.message : 'Unable to sign out. Please try again.')
    } finally {
      setSigningOut(false)
    }
  }

  async function saveAccountSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileSaveError('')
    setProfileSaveMessage('')
    setProfileSaving(true)
    const formData = new FormData(event.currentTarget)
    try {
      const response = await fetch('/api/account/profile', {
        method: 'PUT',
        credentials: 'same-origin',
        body: formData,
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Account settings could not be saved.')
      if (payload?.profile) {
        await refreshAccountProfile((current) => current ? {
          ...current,
          profile: { ...current.profile, ...payload.profile },
        } : current, { revalidate: false })
      }
      setProfileImage(null)
      if (profileImageRef.current) profileImageRef.current.value = ''
      setProfileSaveMessage('Your account settings have been saved.')
    } catch (caught) {
      setProfileSaveError(caught instanceof Error ? caught.message : 'Account settings could not be saved.')
    } finally {
      setProfileSaving(false)
    }
  }

  function pushWorkspaceView(view: WorkspaceHistoryEntry) {
    window.history.pushState({
      ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}),
      [workspaceHistoryKey]: view,
    }, '')
  }

  function reset() {
    setPortfolio(null)
    setResume(null)
    setPortrait(null)
    setUploadedPortrait(null)
    setNote('')
    setThemeColor(defaultPortfolioColor)
    setError('')
    setVisibilityError('')
    setDownloadError('')
  }

  function selectDashboardOption(option: DashboardOption) {
    if (option === 'library') void refreshPortfolioHistory().catch(() => undefined)
    if (option === 'membership' && !candidate) {
      window.location.assign('/login')
      return
    }

    const nextView: WorkspaceHistoryEntry = option === 'home'
      ? { selectedDashboardOption: 'home', dashboardPanel: null, activeAgent: 'portfolio' }
      : option === 'new-chat' || option === 'images'
        ? { selectedDashboardOption: option, dashboardPanel: null, activeAgent: 'chatbot' }
        : option === 'membership'
          ? { selectedDashboardOption: option, dashboardPanel: 'membership', activeAgent: 'portfolio' }
          : option === 'scheduled' || option === 'library' || option === 'plugins' || option === 'resume-builder' || option === 'app-builder'
            ? { selectedDashboardOption: option, dashboardPanel: option, activeAgent: 'portfolio' }
            : { selectedDashboardOption: option, dashboardPanel: null, activeAgent: 'portfolio' }
    pushWorkspaceView(nextView)
    setSelectedDashboardOption(option)
    setMobileMenu(false)

    if (option === 'home') {
      setDashboardPanel(null)
      setActiveAgent('portfolio')
      setPortfolio(null)
      return
    }

    if (option === 'new-chat' || option === 'images') {
      setDashboardPanel(null)
      setActiveAgent('chatbot')
      setChatbotDashboardRequest((current) => ({ action: option, token: current.token + 1 }))
      return
    }

    if (option === 'membership') {
      if (!candidate) {
        window.location.assign('/login')
        return
      }
      setDashboardPanel('membership')
      return
    }

    if (option === 'scheduled' || option === 'library' || option === 'plugins' || option === 'resume-builder' || option === 'app-builder') {
      setDashboardPanel(option)
      setActiveAgent('portfolio')
      return
    }

    setDashboardPanel(null)
    setActiveAgent('portfolio')
    reset()
  }

  function openPinnedConversation(conversationId: string) {
    pushWorkspaceView({ selectedDashboardOption: 'new-chat', dashboardPanel: null, activeAgent: 'chatbot' })
    setSelectedDashboardOption('new-chat')
    setDashboardPanel(null)
    setMobileMenu(false)
    setActiveAgent('chatbot')
    setChatbotDashboardRequest((current) => ({ action: 'conversation', conversationId, token: current.token + 1 }))
  }

  const candidateRole = (candidate as { role?: string } | null | undefined)?.role
  const candidateName = candidateRole === 'admin'
    ? 'INFINITY CODERS'
    : candidate?.name?.trim() || candidate?.email?.split('@')[0] || 'Candidate'
  const candidateInitials = candidateName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
  const usageSummaries = membershipData?.membership
    ? getUsageForAgent(membershipData.membership, selectedDashboardOption)
    : null
  const usageSummary = usageSummaries?.[0] ?? null
  if (loading) return <PortfolioGenerationScreen elapsedSeconds={generationSeconds} />

  return (
    <main className="agent-shell">
      <DashboardSidebar
        isOpen={mobileMenu}
        isSignedIn={Boolean(candidate)}
        isAdmin={accountProfileData?.profile.isAdmin}
        selectedOption={selectedDashboardOption}
        userName={candidate ? candidateName : isCheckingSession ? 'Checking account…' : 'Candidate workspace'}
        userEmail={candidate?.email || 'Private until you publish'}
        profileImageUrl={accountProfileData?.profile.profileImageUrl}
        membership={membershipData?.membership}
        onClose={() => setMobileMenu(false)}
        onSelectOption={selectDashboardOption}
        onOpenPinnedConversation={openPinnedConversation}
      />

      <section className={`agent-main${activeAgent === 'chatbot' && !dashboardPanel ? ' agent-main-chatbot' : ''}`}>
        <header className="agent-topbar">
          <button
            className={`agent-icon-button agent-menu-button ${mobileMenu ? 'agent-menu-button-open' : ''}`}
            type="button"
            aria-label={mobileMenu ? 'Close sidebar' : 'Open sidebar'}
            aria-controls="candidate-sidebar"
            aria-expanded={mobileMenu}
            onClick={() => setMobileMenu((isOpen) => !isOpen)}
          ><PanelLeft size={19} /></button>
          <button
            className="agent-home-button"
            type="button"
            aria-label="Go to home dashboard"
            title="Home"
            onClick={() => selectDashboardOption('home')}
          ><House size={18} aria-hidden="true" /></button>
          <div className="agent-model-select">INFINITY CODERS</div>
          <div className="agent-topbar-right"><span className="agent-status-dot" /> <span>AI workspace</span></div>
          <div className="agent-topbar-account-actions">
            {candidate && accountProfileData?.profile.isAdmin === false && (
              <button className="agent-membership-shortcut" type="button" onClick={() => selectDashboardOption('membership')} aria-label={`Manage ${membershipData?.membership?.planCode ?? 'FREE'} membership`}>
                <BadgeCheck aria-hidden="true" /><span>{membershipData?.membership?.planCode ?? 'Membership'}</span>
              </button>
            )}
            {candidate ? (
              <>
                <div className="agent-account-identity" aria-label={`Signed in as ${candidateName}`}>
                  <strong>{candidateName}</strong>
                  {candidate.email && <span>{candidate.email}</span>}
                </div>
                <div className="agent-profile-menu-wrap" ref={profileMenuRef}>
                  <button
                    className="agent-profile-menu-button"
                    type="button"
                    aria-label="Open profile options"
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => setProfileMenuOpen((isOpen) => !isOpen)}
                  >{accountProfileData?.profile.profileImageUrl
                    ? <img src={accountProfileData.profile.profileImageUrl} alt="" />
                    : <CircleUserRound size={17} aria-hidden="true" />}</button>
                  {profileMenuOpen && (
                    <div className="agent-profile-menu" role="menu" aria-label="Profile options">
                      <strong>{candidateName}</strong>
                      <span>{candidate.email}</span>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => { setProfileMenuOpen(false); setProfileImage(null); setProfileSaveError(''); setProfileSaveMessage(''); setProfileDialogOpen(true) }}
                      >Profile settings</button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false)
                          selectDashboardOption('home')
                          setMobileMenu(true)
                        }}
                      >Dashboard</button>
                    </div>
                  )}
                </div>
              </>
            ) : !isCheckingSession ? (
              <>
                <a className="agent-sign-in-link" href="/login">Sign in</a>
                <a className="agent-register-link" href="/login?section=register">Register</a>
              </>
            ) : null}
            {candidateRole === 'admin' && <a className="agent-admin-link" href="/admin">Admin console</a>}
            {candidate && (
              <button className="agent-sign-out-button" type="button" onClick={signOut} disabled={signingOut}>
                <LogOut size={14} aria-hidden="true" />
                <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
              </button>
            )}
          </div>
          {signOutError && <span className="agent-sign-out-error" role="alert">{signOutError}</span>}
        </header>

        {dashboardPanel === 'membership' ? (
          accountProfileData?.profile.isAdmin === false ? (
            <MembershipDashboard
              data={membershipData}
              isLoading={isLoadingMembership}
              error={membershipError?.message}
              checkoutNotice={membershipCheckoutNotice}
              onMembershipRefresh={refreshMembership}
            />
          ) : null
        ) : dashboardPanel ? (
          <DashboardOptionPanel
            option={dashboardPanel}
            userId={candidate?.id}
            isAdmin={accountProfileData?.profile.isAdmin ?? false}
            membership={membershipData?.membership}
            onManageMembership={() => selectDashboardOption('membership')}
            onOpenResumeBuilder={() => selectDashboardOption('resume-builder')}
            usageSummary={membershipData?.membership ? getUsageForAgent(membershipData.membership, 'resume-builder')[0] : null}
            portfolios={portfolioHistoryData?.portfolios ?? []}
            isLoadingHistory={isLoadingHistory}
            historyError={Boolean(portfolioHistoryError)}
            visibilityError={visibilityError}
            visibilityUpdatingId={visibilityUpdatingId}
            onToggleVisibility={(id, published) => void updatePortfolioVisibility(id, published)}
          />
        ) : selectedDashboardOption === 'home' ? (
          <DashboardHome onSelectOption={selectDashboardOption} />
        ) : activeAgent === 'chatbot' ? (
          <ChatbotAgent
            isSignedIn={Boolean(candidate)}
            isAdmin={accountProfileData?.profile.isAdmin}
            membership={membershipData?.membership}
            onManageMembership={() => selectDashboardOption('membership')}
            onMembershipRefresh={() => void refreshMembership().catch(() => undefined)}
            usageSummaries={selectedDashboardOption === 'new-chat' || selectedDashboardOption === 'images' ? usageSummaries : null}
            dashboardRequest={chatbotDashboardRequest}
          />
        ) : portfolio ? (
          <div className="agent-success-wrap">
            <div className="agent-success-icon"><Check size={21} /></div>
            <p className="agent-eyebrow">{portfolio.published && portfolio.publicUrl ? 'PORTFOLIO PUBLISHED' : portfolio.published ? 'PORTFOLIO SAVED' : 'SAVED PRIVATELY'}</p>
            <h1>{portfolio.published && portfolio.publicUrl ? 'Your story, ready to share.' : portfolio.published ? 'Your portfolio is saved.' : 'Your portfolio is private.'}</h1>
            <p className="agent-success-copy">Your portfolio and extracted resume text are saved to your account. {portfolio.published && portfolio.publicUrl ? 'Anyone with the link can view your portfolio; you can make it private anytime.' : portfolio.published ? 'No public deployment URL is available in this session. Open the deployed app on its public domain to share this portfolio.' : 'Your portfolio is currently private and only you can view it.'}</p>
            {portfolio.published && portfolio.publicUrl && <div className="agent-link-card">
              <div className="agent-link-icon"><Globe2 size={18} /></div>
              <div className="agent-link-copy"><span>YOUR PUBLIC PORTFOLIO</span><a href={portfolio.publicUrl} target="_blank" rel="noreferrer">{portfolio.publicUrl}</a></div>
              <button className="agent-copy-button" type="button" onClick={copyLink}>{copied ? <Check size={16} /> : <Link2 size={16} />}{copied ? 'Copied' : 'Copy link'}</button>
            </div>}
            {copyLinkError && <p className="agent-error" role="alert">{copyLinkError}</p>}
            {portfolio.published && !portfolio.publicUrl && <div className="agent-link-card" role="status">
              <div className="agent-link-icon"><Globe2 size={18} /></div>
              <div className="agent-link-copy"><span>PUBLIC LINK UNAVAILABLE</span><p>Localhost links only work on this device. Deploy the app and open it on its HTTPS public URL to get a shareable portfolio link.</p></div>
            </div>}
            <div className="agent-preview-card">
              {portraitPreview && <img src={portraitPreview} alt="Your portrait" className="agent-preview-photo" />}
              <div className="agent-preview-content"><span className="agent-preview-label">PORTFOLIO PREVIEW</span><h2>{portfolio.name}</h2><p>{portfolio.title}{portfolio.location ? ` · ${portfolio.location}` : ''}</p><div className="agent-skill-row">{portfolio.skills.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}</div></div>
            </div>
            <div className="agent-published-note"><Globe2 size={15} /> Contact details appear on the public portfolio only when listed in your resume. The original resume file is not retained, and its extracted source text stays private.</div>
            {visibilityError && <p className="agent-error" role="alert">{visibilityError}</p>}
            {downloadError && <p className="agent-error" role="alert">{downloadError}</p>}
            <div className="agent-visibility-actions">
              <button className="agent-visibility-action" type="button" onClick={() => void downloadPortfolioDocument()} disabled={downloadingPortfolio}>
                <Download size={15} /> {downloadingPortfolio ? 'Preparing PowerPoint…' : 'Download editable PowerPoint'}
              </button>
              <button className="agent-visibility-action" type="button" onClick={() => void updatePortfolioVisibility(portfolio.id, !portfolio.published)} disabled={visibilityUpdatingId === portfolio.id}>
                {visibilityUpdatingId === portfolio.id ? 'Saving…' : portfolio.published ? 'Make portfolio private' : 'Publish to anyone with the link'}
              </button>
              <button className="agent-start-over" type="button" onClick={reset}>Create another portfolio</button>
            </div>
          </div>
        ) : (
          <div className="agent-content">
            <div className="agent-greeting">
              <Image className="agent-greeting-mark" src="/infinity-coders-logo.png" alt="" aria-hidden="true" width={86} height={86} />
              <p className="agent-eyebrow">YOUR CAREER, CLEARLY TOLD</p>
              <h1>INFINITY CODERS AI</h1>
              <p className="agent-intro">Let&apos;s build your next opportunity. I&apos;m your portfolio partner. Upload your resume and a photo, add any direction you like, and I&apos;ll turn your experience into a polished, shareable portfolio.</p>
            </div>

            {candidate && <AdministratorRoster />}
            {!candidate && !isCheckingSession && <div className="agent-auth-required"><span>Create your account first</span><p>Sign in or register to save your portfolio in your account. The administrator can then manage it from the central dashboard.</p><a href="/login">Sign in or create an account</a></div>}
            <div className="agent-prompt-chips" aria-label="Suggested portfolio directions">{prompts.map((prompt) => <button key={prompt} type="button" onClick={() => { setNote(prompt); inputRef.current?.focus() }}>{prompt}<ArrowUp size={13} className="agent-prompt-arrow" /></button>)}</div>
            {selectedDashboardOption === 'portfolio' && usageSummary && <MembershipUsageBanner usage={usageSummary} onManage={() => selectDashboardOption('membership')} />}

            <form className="agent-composer" onSubmit={createPortfolio}>
              <textarea ref={inputRef} value={note} onChange={(event) => setNote(event.target.value)} placeholder="What would you like your portfolio to highlight? (optional)" aria-label="Portfolio instructions" rows={2} disabled={loading || !candidate} />
              {portfolioColorPromptPattern.test(note) && <div className="agent-theme-picker">
                <div className="agent-theme-picker-copy">
                  <strong>Portfolio accent</strong>
                  <span>Color requests in your prompt are applied automatically. You can also choose an accent here.</span>
                </div>
                <div className="agent-theme-picker-controls">
                  <ToggleGroup
                    className="agent-theme-options"
                    value={portfolioColorPresets.some((preset) => preset.color === themeColor.toLowerCase()) ? [themeColor.toLowerCase()] : []}
                    onValueChange={(value) => {
                      const selectedColor = value[0]
                      if (selectedColor) {
                        setThemeColor(selectedColor)
                        setError('')
                      }
                    }}
                    aria-label="Choose a portfolio color"
                    disabled={!candidate || loading}
                  >
                    {portfolioColorPresets.map((preset) => (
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
                      value={portfolioColorPattern.test(themeColor) ? themeColor : defaultPortfolioColor}
                      onChange={(event) => { setThemeColor(event.target.value); setError('') }}
                      disabled={!candidate || loading}
                    />
                    <span>Custom</span>
                  </label>
                  <label className="agent-theme-hex">
                    <span>HEX</span>
                    <input
                      type="text"
                      aria-label="Custom hex color"
                      value={themeColor}
                      onChange={(event) => { setThemeColor(event.target.value); setError('') }}
                      placeholder="#b85e42"
                      maxLength={7}
                      pattern="^#[0-9a-fA-F]{6}$"
                      title="Enter a 6-digit hex color, such as #b85e42."
                      required
                      disabled={!candidate || loading}
                    />
                  </label>
                </div>
              </div>}
              {(resume || portrait) && <div className="agent-attachments">{resume && <div className="agent-file-pill"><FileText size={15} /><span>{resume.name}</span><button type="button" aria-label="Remove resume" onClick={() => { setResume(null); if (resumeRef.current) resumeRef.current.value = '' }}><X size={14} /></button></div>}{portrait && <div className="agent-file-pill"><ImagePlus size={15} /><span>{portrait.name}</span><button type="button" aria-label="Remove portrait" onClick={() => { setPortrait(null); setUploadedPortrait(null); if (portraitRef.current) portraitRef.current.value = '' }}><X size={14} /></button></div>}</div>}
              <div className="agent-composer-toolbar">
                <div className="agent-upload-actions">
                  <button className="agent-attach-button" type="button" onClick={() => resumeRef.current?.click()} disabled={!candidate}><Plus size={16} /> Add resume</button>
                  <button className="agent-attach-button" type="button" onClick={() => portraitRef.current?.click()} disabled={!candidate} title={`JPG, PNG, or WebP up to ${portfolioPortraitSourceMaxBytes / (1024 * 1024)} MB; larger photos are optimized before upload`}><ImagePlus size={15} /> Add photo</button>
                </div>
                <button className="agent-send-button" type="submit" disabled={loading || !candidate}>{loading ? <LoaderCircle size={17} className="agent-spin" /> : <ArrowUp size={17} />}<span className="sr-only">Generate portfolio</span></button>
              </div>
              <input ref={resumeRef} className="agent-hidden-input" type="file" accept={resumeFileAccept} onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                if (!getResumeFileExtension(file.name)) {
                  setResume(null)
                  setError('Choose a supported document format, such as PDF, DOCX, ODT, RTF, or TXT.')
                  event.currentTarget.value = ''
                  return
                }
                if (file.size === 0 || file.size > portfolioResumeMaxBytes) {
                  setResume(null)
                  setError('Choose a non-empty resume document under 3 MB.')
                  event.currentTarget.value = ''
                  return
                }
                setError('')
                setResume(file)
              }} aria-label="Upload a resume document" disabled={!candidate} />
                          <input ref={portraitRef} className="agent-hidden-input" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" aria-label={`Upload a portrait image (JPG, PNG, or WebP, up to ${portfolioPortraitSourceMaxBytes / (1024 * 1024)} MB)`} onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                if (!isSupportedPortfolioPortraitFile(file)) {
                  setPortrait(null)
                  setUploadedPortrait(null)
                  setError(`Choose a JPG, PNG, or WebP portrait up to ${portfolioPortraitSourceMaxBytes / (1024 * 1024)} MB.`)
                  event.currentTarget.value = ''
                  return
                }
                setError('')
                setUploadedPortrait(null)
                setPortrait(file)
              }} disabled={!candidate} />
            </form>
            {error && <p className="agent-error" role="alert">{error}</p>}
            <div className="agent-privacy"><span><FileText size={14} /> Your original resume file is not retained</span><span><ImagePlus size={14} /> Resume up to 3 MB · portrait up to {portfolioPortraitSourceMaxBytes / (1024 * 1024)} MB, optimized for upload</span><span><Globe2 size={14} /> New portfolios are public; make them private anytime</span></div>
            {loading && <div className="agent-processing"><LoaderCircle size={16} className="agent-spin" /> Creating your portfolio and shareable URL…</div>}
            <div className="agent-disclaimer">INFINITY CODERS AI creates candidate-owned portfolios. It doesn&apos;t rank candidates or make hiring decisions.</div>
            <LegalPolicyLinks className="agent-legal-links" />
          </div>
        )}
      </section>
      {profileDialogOpen && (
        <div className="agent-profile-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setProfileDialogOpen(false) }}>
          <section
            className="agent-profile-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="agent-profile-dialog-title"
            onKeyDown={(event) => { if (event.key === 'Escape') setProfileDialogOpen(false) }}
          >
            <div className="agent-profile-dialog-heading">
              <div>
                <p className="agent-eyebrow">ACCOUNT SETTINGS</p>
                <h2 id="agent-profile-dialog-title">Your profile</h2>
              </div>
              <button className="agent-profile-dialog-close" type="button" aria-label="Close profile settings" autoFocus onClick={() => setProfileDialogOpen(false)}><X size={18} /></button>
            </div>
            {accountProfileError ? <p className="agent-profile-dialog-error" role="alert">Account details could not be loaded. Please close and try again.</p>
              : !accountProfileData ? <p className="agent-profile-dialog-loading" role="status">Loading your account details…</p>
                : <>
                  <dl className="agent-profile-details">
                    <div><dt>Name</dt><dd>{accountProfileData.profile.name || candidateName}</dd></div>
                    <div><dt>Email</dt><dd>{accountProfileData.profile.email}</dd></div>
                    <div><dt>Account type</dt><dd>{accountProfileData.profile.role}</dd></div>
                    <div><dt>Member since</dt><dd>{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(accountProfileData.profile.createdAt))}</dd></div>
                  </dl>
                  <form className="agent-profile-settings-form" onSubmit={saveAccountSettings}>
                    <h3>Personal settings</h3>
                    <div className="agent-profile-image-field">
                      <div className="agent-profile-image-preview">
                        {profileImagePreview || accountProfileData.profile.profileImageUrl
                          ? <img src={profileImagePreview || accountProfileData.profile.profileImageUrl || ''} alt="Profile image preview" />
                          : <CircleUserRound size={24} aria-hidden="true" />}
                      </div>
                      <div className="agent-profile-image-copy">
                        <strong>Profile image</strong>
                        <span>JPG, PNG, or WebP · up to 5 MB</span>
                      </div>
                      <button className="agent-profile-image-button" type="button" onClick={() => profileImageRef.current?.click()} disabled={profileSaving}>
                        {profileImagePreview || accountProfileData.profile.profileImageUrl ? 'Change image' : 'Choose image'}
                      </button>
                      <input
                        ref={profileImageRef}
                        className="agent-hidden-input"
                        type="file"
                        name="profileImage"
                        accept="image/jpeg,image/png,image/webp"
                        aria-label="Upload a profile image"
                        onChange={(event) => {
                          const file = event.target.files?.[0]
                          if (!file) return
                          if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
                            setProfileImage(null)
                            setProfileSaveError('Choose a JPG, PNG, or WebP image smaller than 5 MB.')
                            event.currentTarget.value = ''
                            return
                          }
                          setProfileSaveError('')
                          setProfileImage(file)
                        }}
                        disabled={profileSaving}
                      />
                    </div>
                    {accountProfileData.profile.isAdmin ? (
                      <input type="hidden" name="gender" value={accountProfileData.profile.gender ?? ''} />
                    ) : (
                      <>
                        <label htmlFor="profile-phone-number">Phone number</label>
                        <input id="profile-phone-number" name="phoneNumber" type="tel" autoComplete="tel" defaultValue={accountProfileData.profile.phoneNumber ?? ''} minLength={7} maxLength={30} required />
                        <label htmlFor="profile-gender">Gender</label>
                        <select id="profile-gender" name="gender" defaultValue={accountProfileData.profile.gender ?? ''}>
                          <option value="">Not specified</option>
                          <option value="female">Female</option>
                          <option value="male">Male</option>
                        </select>
                      </>
                    )}
                    {profileSaveError && <p className="agent-profile-dialog-error" role="alert">{profileSaveError}</p>}
                    {profileSaveMessage && <p className="agent-profile-dialog-success" role="status">{profileSaveMessage}</p>}
                    <button className="agent-profile-save-button" type="submit" disabled={profileSaving}>{profileSaving ? 'Saving…' : 'Save settings'}</button>
                  </form>
                </>}
          </section>
        </div>
      )}
    </main>
  )
}

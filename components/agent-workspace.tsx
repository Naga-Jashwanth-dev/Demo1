'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { getResumeFileExtension, supportedResumeExtensions } from '@/lib/resume-file-types'
import { ADMIN_EMAIL } from '@/lib/auth/admin-policy'
import { createAppAuthClient } from '@/lib/auth/client'
import type { ChatbotDashboardRequest } from '@/components/chatbot-agent'
import { DashboardSidebar, type DashboardOption } from '@/components/dashboard-sidebar'
import { DashboardHome } from '@/components/dashboard-home'
import { ScreenWatermark } from '@/components/screen-watermark'
import { LegalPolicyLinks } from '@/components/legal-policy-page'
import { PortfolioTemplateDialog } from '@/components/portfolio-template-dialog'
import { getPortfolioTemplateDefaultColor, getPortfolioTemplateDefinition, type PortfolioTemplateOffering } from '@/lib/portfolio-templates'
import {
  DEFAULT_PORTFOLIO_COLOR,
  isValidPortfolioColor,
  resolvePortfolioThemeColor,
} from '@/lib/portfolio-color'

const panelLoading = () => <div className="agent-panel-loading" role="status">Loading…</div>
const ChatbotAgent = dynamic(() => import('@/components/chatbot-agent').then((mod) => mod.ChatbotAgent), { loading: panelLoading })
const DashboardOptionPanel = dynamic(() => import('@/components/dashboard-option-panel').then((mod) => mod.DashboardOptionPanel), { loading: panelLoading })
const MembershipDashboard = dynamic(() => import('@/components/membership-dashboard').then((mod) => mod.MembershipDashboard), { loading: panelLoading })
const ProfileSettingsPanel = dynamic(() => import('@/components/profile-settings-panel').then((mod) => mod.ProfileSettingsPanel), { loading: panelLoading })
import type { MembershipResponse } from '@/lib/membership-types'
import { isSupportedPortfolioPortraitFile, portfolioPortraitMaxBytes, portfolioPortraitSourceMaxBytes, portfolioResumeMaxBytes } from '@/lib/portfolio-upload-limits'
import { copyTextToClipboard } from '@/lib/copy-to-clipboard'
import { adaptiveTimeoutMs } from '@/lib/network-quality'
import { createTimeoutSignal, isTransientNetworkError, waitForOnline } from '@/lib/network-resilience'
import useSWR from 'swr'
import {
  ArrowUp,
  BadgeCheck,
  Clock3,
  Check,
  Download,
  FileText,
  Globe2,
  House,
  ImagePlus,
  Link2,
  LoaderCircle,
  LogIn,
  LogOut,
  MessageSquareHeart,
  PanelLeft,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react'

type PortfolioHistoryItem = {
  id: string
  slug: string
  name: string
  title: string
  templateSlug?: string
  location: string | null
  published: boolean
  createdAt: string
  publicUrl: string | null
}

type PortfolioHistoryResponse = { portfolios: PortfolioHistoryItem[] }
type PortfolioTemplatesResponse = { templates: PortfolioTemplateOffering[]; signedIn?: boolean }
type AccountProfileResponse = { profile: { name: string | null; email: string; role: string; createdAt: string; phoneNumber: string | null; gender: 'male' | 'female' | null; profileImageUrl: string | null; isAdmin: boolean } }
type WorkspaceHistoryEntry = {
  selectedDashboardOption: DashboardOption
  dashboardPanel: 'scheduled' | 'library' | 'plugins' | 'resume-builder' | 'app-builder' | 'membership' | 'about' | 'hackfinity' | 'administrators' | 'feedback' | 'profile-settings' | null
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

function isRequestTimeoutOrOfflineError(caught: unknown) {
  if (caught instanceof Error && (caught.name === 'TimeoutError' || caught.name === 'AbortError' || caught.name === 'NetworkTimeoutError')) return true
  return isTransientNetworkError(caught)
}

async function readPortfolioError(response: Response, fallback: string) {
  const raw = await response.text().catch(() => '')
  let payload: { error?: string } | null = null
  try {
    payload = raw ? JSON.parse(raw) as { error?: string } : null
  } catch {
    payload = null
  }
  if (response.status === 413) return 'Your files are too large to upload. Choose a smaller resume (under 3 MB) and try again.'
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    return payload?.error || 'Portfolio generation is temporarily unavailable or took too long. Please try again in a moment.'
  }
  return payload?.error || fallback
}

type Portfolio = {
  id: string
  slug: string
  publicUrl: string | null
  published: boolean
  name: string
  title: string
  templateSlug?: string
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

    let scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight))
    let quality = 0.82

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

type PendingPortraitUpload = {
  file: File
  controller: AbortController
  promise: Promise<string>
}

async function uploadPortraitFile(file: File, signal?: AbortSignal) {
  const portraitForm = new FormData()
  portraitForm.set('portrait', await optimizePortfolioPortrait(file))
  const requestTimeout = createTimeoutSignal(adaptiveTimeoutMs(60_000, 90_000), signal)
  let portraitResponse: Response
  let portraitRaw: string
  let portraitResult: { portraitPath?: string; error?: string } | null = null
  try {
    portraitResponse = await fetch('/api/portfolios/photo', {
      method: 'POST',
      credentials: 'same-origin',
      body: portraitForm,
      signal: requestTimeout.signal,
    })
    portraitRaw = await portraitResponse.text().catch(() => '')
  } finally {
    requestTimeout.cleanup()
  }
  try {
    portraitResult = portraitRaw ? JSON.parse(portraitRaw) as { portraitPath?: string; error?: string } : null
  } catch {
    portraitResult = null
  }
  if (!portraitResponse.ok || !portraitResult?.portraitPath) {
    throw new Error(portraitResult?.error
      || (portraitResponse.status >= 500
        ? 'The portrait upload is temporarily unavailable. Please try again in a moment.'
        : 'The portrait could not be uploaded. Please try again.'))
  }
  return portraitResult.portraitPath
}

const portfolioRetryDelaysMs = [1_200, 2_800]

function createPortfolioRequestId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch {
    // Older browsers and insecure contexts may not expose randomUUID.
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function waitForRetry(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

function isRetryablePortfolioStatus(status: number) {
  return status >= 500 && status <= 504
}

async function requestPortfolioCreation(form: FormData) {
  let lastError: unknown = new Error('Portfolio generation failed. Please try again.')
  for (let attempt = 0; attempt <= portfolioRetryDelaysMs.length; attempt += 1) {
    if (attempt > 0) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) await waitForOnline(10_000)
      await waitForRetry(portfolioRetryDelaysMs[attempt - 1])
    }
    const requestTimeout = createTimeoutSignal(adaptiveTimeoutMs(150_000, 240_000))
    try {
      const response = await fetch('/api/portfolios', {
        method: 'POST',
        credentials: 'same-origin',
        body: form,
        signal: requestTimeout.signal,
      })
      if (response.ok) {
        const result = await response.json().catch(() => null)
        if (result?.portfolio) return result as { portfolio: Portfolio }
        lastError = new Error('The portfolio service returned an incomplete response. Please try again.')
        if (attempt < portfolioRetryDelaysMs.length) continue
        throw lastError
      }
      lastError = new Error(await readPortfolioError(response, 'Portfolio generation failed. Please try again.'))
      if (isRetryablePortfolioStatus(response.status) && attempt < portfolioRetryDelaysMs.length) continue
      throw lastError
    } catch (caught) {
      if (caught === lastError) throw caught
      if (attempt >= portfolioRetryDelaysMs.length || !isRequestTimeoutOrOfflineError(caught)) throw caught
      lastError = caught
    } finally {
      requestTimeout.cleanup()
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Portfolio generation failed. Please try again.')
}

const prompts = [
  'Turn my experience into a portfolio',
  'Help me tell my career story',
  'Showcase my strongest projects',
]

function PortfolioGenerationScreen({ elapsedSeconds }: { elapsedSeconds: number }) {
  const elapsedTime = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`

  return (
    <main className="agent-generation-screen" aria-busy="true">
      <header className="agent-generation-header">
        <Image src="/agent-logo.jpg" alt="" aria-hidden="true" width={36} height={36} />
        <span>INFINITY CODERS</span>
      </header>
      <div className="agent-generation-content">
        <section className="agent-generation-card" aria-labelledby="agent-generation-title">
          <div className="agent-generation-orbit" aria-hidden="true"><LoaderCircle size={34} /></div>
          <p className="agent-generation-eyebrow">YOUR NEXT OPPORTUNITY IS TAKING SHAPE</p>
          <h1 id="agent-generation-title">Creating your portfolio</h1>
          <p className="agent-generation-description">We&apos;re turning your experience into a polished, shareable page. This usually takes just a few seconds.</p>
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
    { revalidateOnFocus: true, refreshInterval: 300_000 },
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
  const { data: templateData, error: templateError, isLoading: isLoadingTemplates, mutate: refreshTemplates } = useSWR<PortfolioTemplatesResponse>(
    candidate?.id ? '/api/portfolios/templates' : null,
    async (url: string) => {
      const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'Portfolio templates could not be loaded.')
      return payload as PortfolioTemplatesResponse
    },
    { revalidateOnFocus: true },
  )
  const portfolioTemplates = templateData?.templates ?? []
  const [resume, setResume] = useState<File | null>(null)
  const [portrait, setPortrait] = useState<File | null>(null)
  const [uploadedPortrait, setUploadedPortrait] = useState<{ file: File; path: string } | null>(null)
  const [note, setNote] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState('')
  const [templateRequired, setTemplateRequired] = useState(false)
  const [templateChooserOpen, setTemplateChooserOpen] = useState(false)
  const [templateChooserError, setTemplateChooserError] = useState('')
  const [themeColor, setThemeColor] = useState(DEFAULT_PORTFOLIO_COLOR)
  const [colorChosenByUser, setColorChosenByUser] = useState(false)
  const [loading, setLoading] = useState(false)
  const [generationSeconds, setGenerationSeconds] = useState(0)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null)
  const [showPortfolioHistory, setShowPortfolioHistory] = useState(false)
  const [visibilityUpdatingId, setVisibilityUpdatingId] = useState<string | null>(null)
  const [visibilityError, setVisibilityError] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [downloadingPortfolio, setDownloadingPortfolio] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copyLinkError, setCopyLinkError] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [selectedDashboardOption, setSelectedDashboardOption] = useState<DashboardOption>('home')
  const [dashboardPanel, setDashboardPanel] = useState<'scheduled' | 'library' | 'plugins' | 'resume-builder' | 'app-builder' | 'membership' | 'about' | 'hackfinity' | 'administrators' | 'feedback' | 'profile-settings' | null>(null)
  const [resumeToOpenId, setResumeToOpenId] = useState<string | null>(null)
  const [membershipCheckoutNotice, setMembershipCheckoutNotice] = useState<'success' | null>(null)
  const [membershipInitialTab, setMembershipInitialTab] = useState<'usage' | 'plans'>('plans')
  const [chatbotDashboardRequest, setChatbotDashboardRequest] = useState<ChatbotDashboardRequest>({ action: 'new-chat', token: 0 })
  const [chatbotConversationId, setChatbotConversationId] = useState<string | null>(null)
  const [activeAgent, setActiveAgent] = useState<'portfolio' | 'chatbot'>('portfolio')
  const [portraitPreview, setPortraitPreview] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const resumeRef = useRef<HTMLInputElement>(null)
  const portraitRef = useRef<HTMLInputElement>(null)
  const portraitUploadRef = useRef<PendingPortraitUpload | null>(null)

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
    const url = new URL(window.location.href)
    if (url.searchParams.get('panel') !== 'app-builder') return

    const view: WorkspaceHistoryEntry = { selectedDashboardOption: 'app-builder', dashboardPanel: 'app-builder', activeAgent: 'portfolio' }
    url.searchParams.delete('panel')
    window.history.replaceState({
      ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}),
      [workspaceHistoryKey]: view,
    }, '', `${url.pathname}${url.search}${url.hash}`)
    setSelectedDashboardOption('app-builder')
    setDashboardPanel('app-builder')
    setActiveAgent('portfolio')
  }, [])

  const previousCandidateIdRef = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    const nextCandidateId = candidate?.id ?? null
    const previousCandidateId = previousCandidateIdRef.current
    previousCandidateIdRef.current = nextCandidateId
    if (!nextCandidateId) return
    // SWR hands back a fresh session object on every revalidation, so only a real sign-in or a different
    // account should move the user back to the portfolio builder.
    if (previousCandidateId === null || (previousCandidateId !== undefined && previousCandidateId !== nextCandidateId)) {
      setActiveAgent('portfolio')
    }
  }, [candidate?.id])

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

  useEffect(() => {
    if (candidate?.id) return
    portraitUploadRef.current?.controller.abort()
    portraitUploadRef.current = null
  }, [candidate?.id])

  useEffect(() => {
    return () => portraitUploadRef.current?.controller.abort()
  }, [])

  function startPortraitUpload(file: File) {
    portraitUploadRef.current?.controller.abort()
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 60_000)
    const promise = uploadPortraitFile(file, controller.signal)
    const stopTimer = () => window.clearTimeout(timeoutId)
    promise.then(stopTimer, stopTimer)
    portraitUploadRef.current = { file, controller, promise }
    return promise
  }

  function openTemplateChooser(event?: FormEvent) {
    event?.preventDefault()
    setError('')
    if (!candidate) return setError('Sign in or create an account before saving a portfolio.')
    if (!resume) return setError('Add a resume document so I can build from your real experience.')
    if (!portrait) return setError('Add a profile photo for your portfolio.')
    if (!isSupportedPortfolioPortraitFile(portrait)) {
      return setError(`Choose a JPG, PNG, or WebP portrait up to ${portfolioPortraitSourceMaxBytes / (1024 * 1024)} MB.`)
    }
    setTemplateRequired(false)
    setTemplateChooserError('')
    setTemplateChooserOpen(true)
  }

  async function createPortfolio() {
    setError('')
    if (!candidate) return setError('Sign in or create an account before saving a portfolio.')
    if (!selectedTemplate) {
      setTemplateRequired(true)
      return setTemplateChooserError(templateError
        ? 'Portfolio templates could not be loaded. Try again in a moment.'
        : 'Choose a template above to generate your portfolio.')
    }
    if (!resume) return setError('Add a resume document so I can build from your real experience.')
    if (!portrait) return setError('Add a profile photo for your portfolio.')
    if (!isSupportedPortfolioPortraitFile(portrait)) {
      return setError(`Choose a JPG, PNG, or WebP portrait up to ${portfolioPortraitSourceMaxBytes / (1024 * 1024)} MB.`)
    }
    const finalThemeColor = resolvePortfolioThemeColor(themeColor, colorChosenByUser, templateDefaultColor)
    if (colorChosenByUser && !isValidPortfolioColor(finalThemeColor)) {
      return setTemplateChooserError('Enter a valid 6-digit hex color, such as #b85e42.')
    }
    setTemplateChooserOpen(false)
    setTemplateChooserError('')
    if (colorChosenByUser) setThemeColor(finalThemeColor)
    setLoading(true)
    const form = new FormData()
    form.set('resume', resume)
    form.set('note', note)
    form.set('templateSlug', selectedTemplate)
    form.set('themeColor', colorChosenByUser ? finalThemeColor : '')
    try {
      let portraitPath = uploadedPortrait?.file === portrait ? uploadedPortrait.path : ''
      if (!portraitPath) {
        const pendingUpload = portraitUploadRef.current?.file === portrait ? portraitUploadRef.current : null
        try {
          portraitPath = await (pendingUpload ? pendingUpload.promise : startPortraitUpload(portrait))
        } catch (uploadError) {
          if (!pendingUpload) throw uploadError
          portraitPath = await startPortraitUpload(portrait)
        }
        setUploadedPortrait({ file: portrait, path: portraitPath })
      }
      form.set('portraitPath', portraitPath)
      form.set('requestId', createPortfolioRequestId())
      const result = await requestPortfolioCreation(form)
      setPortfolio({ ...result.portfolio, publicUrl: result.portfolio.publicUrl ?? null })
      void refreshPortfolioHistory().catch(() => undefined)
    } catch (caught) {
      if (isRequestTimeoutOrOfflineError(caught)) {
        setError('Portfolio generation took too long or the connection dropped. Check your internet connection and try again; your files are still attached.')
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
    const requestTimeout = createTimeoutSignal(adaptiveTimeoutMs(60_000, 100_000))
    try {
      const response = await fetch(`/api/portfolios/${portfolio.id}/download`, { credentials: 'same-origin', signal: requestTimeout.signal })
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
      setDownloadError(isRequestTimeoutOrOfflineError(caught)
        ? 'The download was interrupted. Check your connection and try again.'
        : caught instanceof Error ? caught.message : 'The editable PowerPoint could not be downloaded.')
    } finally {
      requestTimeout.cleanup()
      setDownloadingPortfolio(false)
    }
  }

  async function updatePortfolioVisibility(id: string, published: boolean) {
    setVisibilityError('')
    setVisibilityUpdatingId(id)
    const requestTimeout = createTimeoutSignal(adaptiveTimeoutMs(20_000, 40_000))
    try {
      const response = await fetch(`/api/portfolios/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ published }),
        signal: requestTimeout.signal,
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
      setVisibilityError(isRequestTimeoutOrOfflineError(caught)
        ? 'Could not reach the portfolio service. Check your connection and try again.'
        : caught instanceof Error ? caught.message : 'Portfolio privacy could not be updated.')
    } finally {
      requestTimeout.cleanup()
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
      const homeView: WorkspaceHistoryEntry = { selectedDashboardOption: 'home', dashboardPanel: null, activeAgent: 'portfolio' }
      window.history.replaceState({
        ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}),
        [workspaceHistoryKey]: homeView,
      }, '')
      setSelectedDashboardOption('home')
      setDashboardPanel(null)
      setActiveAgent('portfolio')
      setMobileMenu(false)
      setResumeToOpenId(null)
      setShowPortfolioHistory(false)
      reset()
    } catch (caught) {
      setSignOutError(caught instanceof Error ? caught.message : 'Unable to sign out. Please try again.')
    } finally {
      setSigningOut(false)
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
    setSelectedTemplate('')
    setTemplateRequired(false)
    setTemplateChooserOpen(false)
    setTemplateChooserError('')
    setThemeColor(DEFAULT_PORTFOLIO_COLOR)
    setColorChosenByUser(false)
    setError('')
    setVisibilityError('')
    setDownloadError('')
  }

  function selectDashboardOption(option: DashboardOption, membershipTab: 'usage' | 'plans' = 'plans') {
    setTemplateChooserOpen(false)
    setTemplateChooserError('')
    if (option !== 'resume-builder') setResumeToOpenId(null)
    if (option === 'membership') setMembershipInitialTab(membershipTab)
    if ((option === 'membership' || option === 'profile-settings') && !candidate) {
      window.location.assign('/login')
      return
    }

    const nextView: WorkspaceHistoryEntry = option === 'home'
      ? { selectedDashboardOption: 'home', dashboardPanel: null, activeAgent: 'portfolio' }
      : option === 'new-chat' || option === 'images'
        ? { selectedDashboardOption: option, dashboardPanel: null, activeAgent: 'chatbot' }
      : option === 'membership'
        ? { selectedDashboardOption: option, dashboardPanel: 'membership', activeAgent: 'portfolio' }
        : option === 'about' || option === 'hackfinity' || option === 'administrators' || option === 'feedback'
          ? { selectedDashboardOption: option, dashboardPanel: option, activeAgent: 'portfolio' }
          : option === 'profile-settings'
            ? { selectedDashboardOption: option, dashboardPanel: 'profile-settings', activeAgent: 'portfolio' }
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
      setChatbotDashboardRequest((current) => option === 'new-chat' && chatbotConversationId
        ? { action: 'conversation', conversationId: chatbotConversationId, token: current.token + 1 }
        : { action: option, token: current.token + 1 })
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

    if (option === 'scheduled' || option === 'library' || option === 'plugins' || option === 'resume-builder' || option === 'app-builder' || option === 'about' || option === 'hackfinity' || option === 'administrators' || option === 'feedback' || option === 'profile-settings') {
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
    setChatbotConversationId(conversationId)
    setChatbotDashboardRequest((current) => ({ action: 'conversation', conversationId, token: current.token + 1 }))
  }

  const candidateRole = (candidate as { role?: string } | null | undefined)?.role
  const accountProfile = accountProfileData?.profile
  const isAdminAccount = Boolean(accountProfile && accountProfile.isAdmin && accountProfile.email.trim().toLowerCase() === ADMIN_EMAIL)
  const candidateName = candidateRole === 'admin'
    ? 'INFINITY CODERS'
    : candidate?.name?.trim() || candidate?.email?.split('@')[0] || 'Candidate'
  const candidateInitials = candidateName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
  const selectedTemplateOffering = portfolioTemplates.find((template) => template.slug === selectedTemplate)
  const templateDefaultColor = selectedTemplateOffering?.defaultThemeColor ?? getPortfolioTemplateDefaultColor(selectedTemplate)
  const activeThemeColor = colorChosenByUser ? themeColor : templateDefaultColor
  if (loading) return <PortfolioGenerationScreen elapsedSeconds={generationSeconds} />

  return (
    <main className="agent-shell">
      <ScreenWatermark />
      <DashboardSidebar
        isOpen={mobileMenu}
        isSignedIn={Boolean(candidate)}
        isAdmin={isAdminAccount}
        selectedOption={selectedDashboardOption}
        userName={candidate ? candidateName : isCheckingSession ? 'Checking account…' : 'Candidate workspace'}
        userEmail={candidate?.email || 'Private until you publish'}
        profileImageUrl={accountProfileData?.profile.profileImageUrl}
        membership={membershipData?.membership}
        onClose={() => setMobileMenu(false)}
        onSelectOption={selectDashboardOption}
        onOpenPinnedConversation={openPinnedConversation}
        onOpenProfileSettings={() => selectDashboardOption('profile-settings')}
      />

      <section className={`agent-main${activeAgent === 'chatbot' && !dashboardPanel ? ' agent-main-chatbot' : ''}`}>
        <header className="agent-topbar">
          <button
            className={`agent-icon-button agent-menu-button ${mobileMenu ? 'agent-menu-button-open' : ''}`}
            type="button"
            aria-label={mobileMenu ? 'Close dashboard navigation' : 'Open dashboard navigation'}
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
          <div className="agent-model-select">
            <span className="agent-model-select-full">INFINITY CODERS AI</span>
            <span className="agent-model-select-short">INFINITY</span>
          </div>
          <div className="agent-topbar-right"><span className="agent-status-dot" /> <span>AI workspace</span></div>
          <div className="agent-topbar-account-actions">
            <button
              className="agent-feedback-shortcut"
              type="button"
              onClick={() => selectDashboardOption('feedback')}
              aria-label="Open feedback form and FAQs"
              title="Feedback & FAQ"
            >
              <MessageSquareHeart aria-hidden="true" size={14} />
              <span>Feedback</span>
            </button>
            {candidate && accountProfileData?.profile.isAdmin === false && (
              <button className="agent-membership-shortcut" type="button" onClick={() => selectDashboardOption('membership', 'plans')} aria-label={`View ${membershipData?.membership?.plan.displayName ?? 'Free'} membership plan`} title={`${membershipData?.membership?.plan.displayName ?? 'Free'} membership`}>
                <BadgeCheck aria-hidden="true" /><span>{membershipData?.membership?.plan.displayName ?? 'Free'}</span>
              </button>
            )}
            {!candidate && !isCheckingSession && <a className="agent-sign-in-link" href="/login?section=register"><LogIn aria-hidden="true" size={15} /><span>Login</span></a>}
            {candidate && isAdminAccount && (
              <Link className="agent-admin-link" href="/admin" aria-label="Open Admin Console" title="Open Admin Console">
                <ShieldCheck aria-hidden="true" size={14} />
                <span>Admin Console</span>
              </Link>
            )}
            {candidate && (
              <button className="agent-sign-out-button" type="button" onClick={signOut} disabled={signingOut} aria-label={signingOut ? 'Signing out' : 'Sign out'}>
                <LogOut size={14} aria-hidden="true" />
                <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
              </button>
            )}
          </div>
          {signOutError && <span className="agent-sign-out-error" role="alert">{signOutError}</span>}
        </header>

        {dashboardPanel === 'profile-settings' ? (
          <ProfileSettingsPanel
            profile={accountProfileData?.profile}
            isLoading={!accountProfileData && !accountProfileError}
            error={accountProfileError?.message}
            fallbackName={candidateName}
            onProfileUpdated={(profile) => {
              void refreshAccountProfile((current) => current ? {
                ...current,
                profile: { ...current.profile, ...profile },
              } : current, { revalidate: false })
            }}
          />
        ) : dashboardPanel === 'membership' ? (
          accountProfileData?.profile.isAdmin === false ? (
            <MembershipDashboard
              data={membershipData}
              initialTab={membershipInitialTab}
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
            isAdmin={isAdminAccount}
            resumeId={resumeToOpenId}
            membership={membershipData?.membership}
            userName={candidate ? candidateName : ''}
            userEmail={candidate?.email || ''}
            onOpenResume={(resumeId) => {
              setResumeToOpenId(resumeId)
              selectDashboardOption('resume-builder')
            }}
            onOpenResumeBuilder={() => {
              setResumeToOpenId(null)
              selectDashboardOption('resume-builder')
            }}
            onOpenPortfolioBuilder={() => selectDashboardOption('portfolio')}
            onOpenChat={() => selectDashboardOption('new-chat')}
          />
        ) : selectedDashboardOption === 'home' ? (
          <DashboardHome onSelectOption={selectDashboardOption} />
        ) : activeAgent === 'chatbot' ? (
          <ChatbotAgent
            isSignedIn={Boolean(candidate)}
            isAdmin={isAdminAccount}
            membership={membershipData?.membership}
            onMembershipRefresh={() => void refreshMembership().catch(() => undefined)}
            onConversationChange={setChatbotConversationId}
            dashboardRequest={chatbotDashboardRequest}
          />
        ) : portfolio ? (
          <div className="agent-success-wrap">
            <div className="agent-success-icon"><Check size={21} /></div>
            <p className="agent-eyebrow">{portfolio.published && portfolio.publicUrl ? 'PORTFOLIO PUBLISHED' : portfolio.published ? 'PORTFOLIO SAVED' : 'PORTFOLIO SAVED · NOT PUBLISHED'}</p>
            <h1>{portfolio.published && portfolio.publicUrl ? 'Your story, ready to share.' : portfolio.published ? 'Your portfolio is saved.' : 'Your portfolio is ready to publish.'}</h1>
            <p className="agent-success-copy">Your portfolio and extracted resume text are saved to your account. {portfolio.published && portfolio.publicUrl ? 'Anyone with the link can view your portfolio; you can make it private anytime.' : portfolio.published ? 'No public deployment URL is available in this session. Open the deployed app on its public domain to share this portfolio.' : 'It stays private until you publish it. Publish when you are ready to share your link.'}</p>
            {portfolio.publicUrl && <div className="agent-link-card">
              <div className="agent-link-icon"><Globe2 size={18} /></div>
              {portfolio.published
                ? <div className="agent-link-copy"><span>YOUR PUBLIC PORTFOLIO</span><a href={portfolio.publicUrl} target="_blank" rel="noreferrer">{portfolio.publicUrl}</a></div>
                : <div className="agent-link-copy"><span>YOUR PORTFOLIO LINK · PRIVATE UNTIL PUBLISHED</span><p className="agent-link-url">{portfolio.publicUrl}</p></div>}
              {portfolio.published && <button className="agent-copy-button" type="button" onClick={copyLink}>{copied ? <Check size={16} /> : <Link2 size={16} />}{copied ? 'Copied' : 'Copy link'}</button>}
            </div>}
            {copyLinkError && <p className="agent-error" role="alert">{copyLinkError}</p>}
            {portfolio.published && !portfolio.publicUrl && <div className="agent-link-card" role="status">
              <div className="agent-link-icon"><Globe2 size={18} /></div>
              <div className="agent-link-copy"><span>PUBLIC LINK UNAVAILABLE</span><p>Localhost links only work on this device. Deploy the app and open it on its HTTPS public URL to get a shareable portfolio link.</p></div>
            </div>}
            <div className="agent-preview-card">
              {portraitPreview && <img src={portraitPreview} alt="Your portrait" className="agent-preview-photo" />}
              <div className="agent-preview-content"><span className="agent-preview-label">{getPortfolioTemplateDefinition(portfolio.templateSlug).name.toUpperCase()} TEMPLATE · PORTFOLIO PREVIEW</span><h2>{portfolio.name}</h2><p>{portfolio.title}{portfolio.location ? ` · ${portfolio.location}` : ''}</p><div className="agent-skill-row">{portfolio.skills.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}</div></div>
            </div>
            <div className="agent-published-note"><Globe2 size={15} /> Contact details appear on the public portfolio only when listed in your resume. The original resume file is not retained, and its extracted source text stays private.</div>
            {visibilityError && <p className="agent-error" role="alert">{visibilityError}</p>}
            {downloadError && <p className="agent-error" role="alert">{downloadError}</p>}
            <div className="agent-visibility-actions">
              <button className="agent-visibility-action" type="button" onClick={() => void downloadPortfolioDocument()} disabled={downloadingPortfolio}>
                <Download size={15} /> {downloadingPortfolio ? 'Preparing PowerPoint…' : 'Download editable PowerPoint'}
              </button>
              <button className="agent-visibility-action" type="button" onClick={() => void updatePortfolioVisibility(portfolio.id, !portfolio.published)} disabled={visibilityUpdatingId === portfolio.id}>
                {visibilityUpdatingId === portfolio.id ? 'Saving…' : portfolio.published ? 'Make portfolio private' : 'Publish portfolio'}
              </button>
              <button className="agent-start-over" type="button" onClick={reset}>Create another portfolio</button>
            </div>
          </div>
        ) : (
          <div className="agent-content">
            <div className="agent-greeting">
              <Image className="agent-greeting-mark" src="/agent-logo.jpg" alt="" aria-hidden="true" width={86} height={86} />
              <p className="agent-eyebrow">YOUR CAREER, CLEARLY TOLD</p>
              <h1>INFINITY CODERS AI</h1>
              <p className="agent-intro">Let&apos;s build your next opportunity. I&apos;m your portfolio partner. Upload your resume and a photo, add any direction you like, and I&apos;ll turn your experience into a polished, shareable portfolio.</p>
            </div>

            <div className="portfolio-builder-dashboard-bar">
              <h2>Portfolio dashboard</h2>
              <button className="agent-history-toggle" type="button" onClick={() => setShowPortfolioHistory((open) => !open)} aria-expanded={showPortfolioHistory} aria-controls="portfolio-history-panel">
                <Clock3 aria-hidden="true" size={15} /> History
              </button>
            </div>
            {showPortfolioHistory && <section id="portfolio-history-panel" className="portfolio-builder-history" aria-labelledby="portfolio-history-title">
              <div className="portfolio-builder-history-heading">
                <h2 id="portfolio-history-title">Portfolio history</h2>
                <span>{portfolioHistoryData?.portfolios.length ?? 0} saved</span>
              </div>
              {isLoadingHistory ? <p className="agent-history-status" role="status">Loading portfolio history…</p>
                : portfolioHistoryError ? <p className="agent-history-status is-error" role="alert">Portfolio history could not be loaded.</p>
                  : portfolioHistoryData?.portfolios.length ? <ul>
                    {portfolioHistoryData.portfolios.map((item) => (
                      <li key={item.id}>
                        <div><strong>{item.name}</strong><span>{item.title}{item.location ? ` · ${item.location}` : ''}</span><small>{getPortfolioTemplateDefinition(item.templateSlug).name} template · {new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(item.createdAt))} · {item.published ? 'Public' : 'Private'}</small></div>
                        <div className="portfolio-builder-history-actions">
                          {item.publicUrl && <a href={item.publicUrl} target="_blank" rel="noreferrer">Open</a>}
                          <button type="button" onClick={() => void updatePortfolioVisibility(item.id, !item.published)} disabled={visibilityUpdatingId === item.id}>{visibilityUpdatingId === item.id ? 'Saving…' : item.published ? 'Make private' : 'Publish'}</button>
                        </div>
                      </li>
                    ))}
                  </ul> : <p className="agent-history-status">Portfolios you create will appear here.</p>}
              {visibilityError && <p className="agent-history-status is-error" role="alert">{visibilityError}</p>}
            </section>}

              {!candidate && !isCheckingSession && <div className="agent-auth-required"><span>Create your account first</span><p>Sign in or register to save your portfolio in your account. The administrator can then manage it from the central dashboard.</p><a href="/login">Sign in or create an account</a></div>}
            <div className="agent-prompt-chips" aria-label="Suggested portfolio directions">{prompts.map((prompt) => <button key={prompt} type="button" onClick={() => { setNote(prompt); inputRef.current?.focus() }}>{prompt}<ArrowUp size={13} className="agent-prompt-arrow" /></button>)}</div>

            <form className="agent-composer" onSubmit={openTemplateChooser}>
              <textarea ref={inputRef} value={note} onChange={(event) => setNote(event.target.value)} placeholder="What would you like your portfolio to highlight? (optional)" aria-label="Portfolio instructions" rows={2} disabled={loading || !candidate} />
              {(resume || portrait) && <div className="agent-attachments">{resume && <div className="agent-file-pill"><FileText size={15} /><span>{resume.name}</span><button type="button" aria-label="Remove resume" onClick={() => { setResume(null); if (resumeRef.current) resumeRef.current.value = '' }}><X size={14} /></button></div>}{portrait && <div className="agent-file-pill"><ImagePlus size={15} /><span>{portrait.name}</span><button type="button" aria-label="Remove portrait" onClick={() => { portraitUploadRef.current?.controller.abort(); portraitUploadRef.current = null; setPortrait(null); setUploadedPortrait(null); if (portraitRef.current) portraitRef.current.value = '' }}><X size={14} /></button></div>}</div>}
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
                  portraitUploadRef.current?.controller.abort()
                  portraitUploadRef.current = null
                  setPortrait(null)
                  setUploadedPortrait(null)
                  setError(`Choose a JPG, PNG, or WebP portrait up to ${portfolioPortraitSourceMaxBytes / (1024 * 1024)} MB.`)
                  event.currentTarget.value = ''
                  return
                }
                setError('')
                setUploadedPortrait(null)
                setPortrait(file)
                void startPortraitUpload(file).catch(() => undefined)
              }} disabled={!candidate} />
            </form>
            <PortfolioTemplateDialog
              open={templateChooserOpen && Boolean(candidate)}
              templates={portfolioTemplates}
              selectedSlug={selectedTemplate}
              onSelect={(slug) => {
                setSelectedTemplate(slug)
                setTemplateRequired(false)
                setTemplateChooserError('')
                setError('')
              }}
              onConfirm={() => void createPortfolio()}
              onClose={() => {
                if (loading) return
                setTemplateChooserOpen(false)
                setTemplateChooserError('')
              }}
              onUpgrade={() => {
                setTemplateChooserOpen(false)
                setTemplateChooserError('')
                selectDashboardOption('membership', 'plans')
              }}
              onRetry={() => { void refreshTemplates().catch(() => undefined) }}
              isLoading={isLoadingTemplates}
              loadError={Boolean(templateError)}
              highlightRequired={templateRequired}
              themeColor={activeThemeColor}
              colorChosenByUser={colorChosenByUser}
              onThemeColorChange={(color) => {
                setThemeColor(color)
                setColorChosenByUser(true)
                setTemplateChooserError('')
                setError('')
              }}
              onThemeColorReset={() => {
                setThemeColor(DEFAULT_PORTFOLIO_COLOR)
                setColorChosenByUser(false)
                setTemplateChooserError('')
                setError('')
              }}
              error={templateChooserError}
              disabled={loading}
            />
            {error && <p className="agent-error" role="alert">{error}</p>}
            <div className="agent-privacy"><span><FileText size={14} /> Your original resume file is not retained</span><span><ImagePlus size={14} /> Resume up to 3 MB · portrait up to {portfolioPortraitSourceMaxBytes / (1024 * 1024)} MB, optimized for upload</span><span><Globe2 size={14} /> New portfolios stay private until you publish them</span></div>
            {loading && <div className="agent-processing"><LoaderCircle size={16} className="agent-spin" /> Creating your portfolio and shareable URL…</div>}
            <div className="agent-disclaimer">INFINITY CODERS AI creates candidate-owned portfolios. It doesn&apos;t rank candidates or make hiring decisions.</div>
            <LegalPolicyLinks className="agent-legal-links" />
          </div>
        )}
      </section>
    </main>
  )
}

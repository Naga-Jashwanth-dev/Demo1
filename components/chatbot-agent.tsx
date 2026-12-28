'use client'

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUp, Camera, Check, Copy, Download, FileText, Files, Image as ImageIcon, LoaderCircle, Mic, Paperclip, Pencil, Plus, RotateCcw, Share, Volume2, X } from 'lucide-react'
import useSWR from 'swr'
import { ChatbotMarkdown } from '@/components/chatbot-markdown'
import { parsePendingActionsMarker, type PendingChatAction } from '@/lib/chat-action-approval'
import { readAgentResponse } from '@/lib/chat-response'
import { getDocumentGenerationFormat } from '@/lib/chat-document-intent'
import { isImageGenerationPrompt } from '@/lib/chat-image-intent'
import { detectSpeechLocale, getVoicesForLocale } from '@/lib/speech-language'
import { copyTextToClipboard } from '@/lib/copy-to-clipboard'
import { closeModalDialog, openModalDialog } from '@/lib/dialog-compat'
import { isRetryableHttpStatus, isTransientNetworkError, resilientFetch, sleep, waitForOnline } from '@/lib/network-resilience'
import { adaptiveTimeoutMs, isLimitedNetwork, readNetworkQuality, subscribeNetworkQuality, type NetworkQuality } from '@/lib/network-quality'
import type { MembershipSummary } from '@/lib/membership-types'

function createClientId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  attachmentName?: string
  attachmentKind?: 'image' | 'file'
}

type ChatConversation = { id: string; title: string; createdAt: string; updatedAt: string; isPinned: boolean }
type ChatHistoryResponse = { conversations: ChatConversation[] }
type ChatDetailResponse = { conversation: ChatConversation; messages: Array<ChatMessage & { createdAt: string }> }
export type ChatbotDashboardRequest = {
  action: 'new-chat' | 'images' | 'conversation'
  token: number
  conversationId?: string
}

async function fetchChatHistory(url: string) {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error || 'Chat history could not be loaded.')
  return payload as ChatHistoryResponse
}

const starters = [
  'Design a multi-agent workflow with human approval and error recovery',
  'Create a polished PDF report about a new product launch',
  'Create an Excel workbook for tracking a monthly budget',
  'Summarize this PDF and extract its key details',
]
const documentFormatOptions = [
  { format: 'pdf', label: 'PDF', prompt: 'Create a downloadable PDF document about ' },
  { format: 'word', label: 'Word', prompt: 'Create a downloadable Word document about ' },
  { format: 'excel', label: 'Excel', prompt: 'Create a downloadable Excel workbook about ' },
  { format: 'powerpoint', label: 'PowerPoint', prompt: 'Create a downloadable PowerPoint presentation about ' },
] as const
const maxAttachmentCharacters = 8_000
const maxSourceImageBytes = 15 * 1024 * 1024
const maxImageDataUrlCharacters = 2_000_000
const chatImageEdgeLimit = 1600
const maxDocumentBytes = 3 * 1024 * 1024
const acceptedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/avif']
const acceptedImageExtensions = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'avif']
const acceptedDocumentExtensions = ['pdf', 'docx', 'pptx', 'xlsx', 'odt', 'ods', 'odp', 'epub', 'rtf', 'txt', 'md', 'csv', 'json', 'html']

function fileExtension(name: string) {
  return name.split('.').pop()?.toLowerCase() ?? ''
}

function isImageFile(file: File) {
  return acceptedImageTypes.includes(file.type) || acceptedImageExtensions.includes(fileExtension(file.name))
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number) {
  if (typeof canvas.toBlob === 'function') {
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('This image could not be optimized. Choose another photo and try again.')), 'image/jpeg', quality)
    })
  }

  const dataUrl = canvas.toDataURL('image/jpeg', quality)
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  return Promise.resolve(new Blob([bytes], { type: 'image/jpeg' }))
}

async function optimizeChatImage(file: File) {
  const objectUrl = URL.createObjectURL(file)
  const image = new window.Image()

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('This image could not be opened. Choose a JPG, PNG, or WEBP photo and try again.'))
      image.src = objectUrl
    })

    const width = image.naturalWidth || image.width
    const height = image.naturalHeight || image.height
    if (!width || !height) throw new Error('This image could not be opened. Choose another photo and try again.')

    let scale = Math.min(1, chatImageEdgeLimit / Math.max(width, height))
    let quality = 0.85

    for (let attempt = 0; attempt < 7; attempt += 1) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      const context = canvas.getContext('2d', { alpha: false })
      if (!context) throw new Error('This image could not be optimized in your browser. Choose a smaller photo.')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      const blob = await canvasToJpegBlob(canvas, quality)
      const imageDataUrl = await readFileAsDataUrl(blob)
      if (imageDataUrl.length <= maxImageDataUrlCharacters) {
        const baseName = file.name.replace(/\.[^.]*$/, '') || 'photo'
        return { name: `${baseName}.jpg`, imageDataUrl }
      }

      scale *= 0.8
      quality = Math.max(0.5, quality - 0.06)
    }

    throw new Error('This image is too large to send. Choose a smaller photo and try again.')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function readFileAsDataUrl(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('File could not be read.'))
    reader.onerror = () => reject(new Error('File could not be read.'))
    reader.readAsDataURL(file)
  })
}

export function ChatbotAgent({
  isSignedIn,
  isAdmin,
  membership,
  onMembershipRefresh,
  onConversationChange,
  dashboardRequest,
}: {
  isSignedIn: boolean
  isAdmin?: boolean
  membership?: MembershipSummary | null
  onMembershipRefresh?: () => void
  onConversationChange?: (conversationId: string | null) => void
  dashboardRequest: ChatbotDashboardRequest
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [prompt, setPrompt] = useState('')
  const [attachment, setAttachment] = useState<{ name: string; imageDataUrl?: string; fileDataUrl?: string; kind: 'image' | 'file' } | null>(null)
  const [showAttachmentOptions, setShowAttachmentOptions] = useState(false)
  const [showDocumentOptions, setShowDocumentOptions] = useState(false)
  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const attachmentPickerRef = useRef<HTMLDivElement>(null)
  const documentPickerRef = useRef<HTMLDivElement>(null)
  const [isThinking, setIsThinking] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [workingActionId, setWorkingActionId] = useState<string | null>(null)
  const [isListening, setIsListening] = useState(false)
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false)
  const [error, setError] = useState('')
  const [networkQuality, setNetworkQuality] = useState<NetworkQuality>('fast')
  const [canRetrySend, setCanRetrySend] = useState(false)
  const [microphonePreviewUrl, setMicrophonePreviewUrl] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [speakingReplyId, setSpeakingReplyId] = useState<string | null>(null)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [shareUrl, setShareUrl] = useState('')
  const [shareStatus, setShareStatus] = useState('')
  const [isShareActionPending, setIsShareActionPending] = useState(false)
  const { mutate: refreshHistory } = useSWR<ChatHistoryResponse>(isSignedIn ? '/api/chat' : null, fetchChatHistory)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const cameraDialogRef = useRef<HTMLDialogElement>(null)
  const shareDialogRef = useRef<HTMLDialogElement>(null)
  const cameraVideoRef = useRef<HTMLVideoElement>(null)
  const cameraStreamRef = useRef<MediaStream | null>(null)
  const speakingReplyIdRef = useRef<string | null>(null)
  const speechAudioRef = useRef<HTMLAudioElement | null>(null)
  const speechNativeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null)
  const speechAbortRef = useRef<AbortController | null>(null)
  const speechObjectUrlRef = useRef<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const handledDashboardRequestRef = useRef(0)
  const threadRef = useRef<HTMLDivElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const microphoneStreamRef = useRef<MediaStream | null>(null)
  const recordingChunksRef = useRef<Blob[]>([])
  const recordingTimeoutRef = useRef<number | null>(null)
  const activeStreamAbortRef = useRef<AbortController | null>(null)

  useEffect(() => () => {
    activeStreamAbortRef.current?.abort()
    speechAbortRef.current?.abort()
    speechAudioRef.current?.pause()
    speechNativeUtteranceRef.current = null
    window.speechSynthesis?.cancel()
    if (speechObjectUrlRef.current) URL.revokeObjectURL(speechObjectUrlRef.current)
    if (recordingTimeoutRef.current !== null) window.clearTimeout(recordingTimeoutRef.current)
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.onstop = null
      mediaRecorderRef.current.stop()
    }
    microphoneStreamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  useEffect(() => {
    setNetworkQuality(readNetworkQuality())
    return subscribeNetworkQuality(setNetworkQuality)
  }, [])

  useEffect(() => {
    const thread = threadRef.current
    if (!thread) return
    const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const smooth = messages.length > 0 && !reducedMotion && !isLimitedNetwork(readNetworkQuality())
    thread.scrollTo({ top: messages.length ? thread.scrollHeight : 0, behavior: smooth ? 'smooth' : 'auto' })
  }, [messages, isStreaming])

  useEffect(() => {
    if (!showAttachmentOptions && !showDocumentOptions) return

    function dismissPopovers(event: PointerEvent) {
      if (!(event.target instanceof Node)) return
      if (!attachmentPickerRef.current?.contains(event.target)) setShowAttachmentOptions(false)
      if (!documentPickerRef.current?.contains(event.target)) setShowDocumentOptions(false)
    }
    function dismissPopoversOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowAttachmentOptions(false)
        setShowDocumentOptions(false)
      }
    }

    document.addEventListener('pointerdown', dismissPopovers)
    document.addEventListener('keydown', dismissPopoversOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissPopovers)
      document.removeEventListener('keydown', dismissPopoversOnEscape)
    }
  }, [showAttachmentOptions, showDocumentOptions])

  useEffect(() => {
    const dialog = cameraDialogRef.current
    if (isCameraOpen) openModalDialog(dialog)
    else closeModalDialog(dialog)

    const video = cameraVideoRef.current
    if (isCameraOpen && video && cameraStreamRef.current) {
      video.srcObject = cameraStreamRef.current
      void video.play().catch(() => setError('The camera preview could not be started. Try again.'))
    }
    return () => {
      if (video) video.srcObject = null
    }
  }, [isCameraOpen])

  useEffect(() => () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop())
    cameraStreamRef.current = null
  }, [])

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault()
    const trimmedPrompt = prompt.trim()
    if (!isSignedIn || isStreaming || (!trimmedPrompt && !attachment)) return

    if (readNetworkQuality() === 'offline') {
      const reconnected = await waitForOnline(2_500)
      if (!reconnected) {
        setError('You are offline. Your prompt is safe in the composer — send it again when your connection returns.')
        return
      }
    }

    const submittedEditMessageId = editingMessageId
    const editIndex = submittedEditMessageId ? messages.findIndex((message) => message.id === submittedEditMessageId) : -1
    if (submittedEditMessageId && editIndex < 0) return

    const userMessage: ChatMessage = {
      id: createClientId(),
      role: 'user',
      content: trimmedPrompt,
      attachmentName: attachment?.name,
      attachmentKind: attachment?.kind,
    }
    const submittedAttachment = attachment
    const assistantId = createClientId()
    const nextMessages = editIndex >= 0
      ? [...messages.slice(0, editIndex), { ...messages[editIndex], content: trimmedPrompt, attachmentName: undefined, attachmentKind: undefined }, { id: assistantId, role: 'assistant' as const, content: '' }]
      : [...messages, userMessage, { id: assistantId, role: 'assistant' as const, content: '' }]

    setMessages(nextMessages)
    setPrompt('')
    setAttachment(null)
    setError('')
    setCanRetrySend(false)
    setIsStreaming(true)
    ;[fileInputRef, photoInputRef, cameraInputRef].forEach((ref) => { if (ref.current) ref.current.value = '' })

    let streamController: AbortController | null = null
    let idleTimer: number | null = null
    let didTimeout = false
    const clearIdleTimer = () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer)
        idleTimer = null
      }
    }
    // The server finishes a slow reply within 50 seconds, so the client waits a little longer before giving up.
    // Slower links need extra room for the first bytes to arrive after the connection wakes up.
    const idleTimeoutMs = adaptiveTimeoutMs(60_000, 95_000, networkQuality)
    const armIdleTimer = (controller: AbortController) => {
      clearIdleTimer()
      idleTimer = window.setTimeout(() => {
        didTimeout = true
        controller.abort()
      }, idleTimeoutMs)
    }

    let savedUserMessageId: string | null = null
    try {
      const documentFormat = !submittedEditMessageId && (!submittedAttachment || submittedAttachment.kind === 'file')
        ? getDocumentGenerationFormat(trimmedPrompt)
        : null
      const generateImageRequest = !submittedEditMessageId
        && !submittedAttachment
        && !documentFormat
        && isImageGenerationPrompt(trimmedPrompt)
      const generateDocumentRequest = Boolean(documentFormat)
      const requestUrl = generateImageRequest ? '/api/chat/image' : generateDocumentRequest ? '/api/chat/document' : submittedEditMessageId ? '/api/chat/edit' : '/api/chat'
      const requestBody = JSON.stringify(generateImageRequest
        ? { conversationId, prompt: trimmedPrompt }
        : generateDocumentRequest
          ? {
              conversationId,
              format: documentFormat,
              prompt: trimmedPrompt,
              attachmentName: submittedAttachment?.name,
              attachmentDataUrl: submittedAttachment?.fileDataUrl,
            }
          : {
              conversationId,
              editMessageId: submittedEditMessageId ?? undefined,
              message: { content: trimmedPrompt, attachmentName: submittedAttachment?.name, attachmentKind: submittedAttachment?.kind, imageDataUrl: submittedAttachment?.imageDataUrl, attachmentDataUrl: submittedAttachment?.fileDataUrl },
              think: isThinking,
            })
      const controller = new AbortController()
      streamController = controller
      activeStreamAbortRef.current?.abort()
      activeStreamAbortRef.current = controller

      let response: Response | null = null
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        armIdleTimer(controller)
        try {
          response = await fetch(requestUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            signal: controller.signal,
            body: requestBody,
          })
        } catch (requestError) {
          // A dropped socket or a Wi-Fi to mobile handoff surfaces as a TypeError. Wait briefly for the
          // network to come back and resend once before falling back to the retryable composer state.
          if (didTimeout || controller.signal.aborted || attempt === 2 || !isTransientNetworkError(requestError)) throw requestError
          const reconnected = await waitForOnline(6_000)
          if (!reconnected) throw requestError
          await sleep(attempt * 700, controller.signal)
          continue
        }
        if (response.ok || attempt === 2 || !isRetryableHttpStatus(response.status)) break
        await sleep(attempt * 800, controller.signal)
      }
      if (!response) throw new Error('The assistant could not reply. Please try again.')
      if (!response.ok) {
        const rawError = await response.text().catch(() => '')
        let payload: { error?: string } | null = null
        try {
          payload = rawError ? JSON.parse(rawError) as { error?: string } : null
        } catch {
          payload = null
        }
        if (response.status === 401) {
          throw new Error('Your session could not be verified. Sign out and sign in again, then retry your message.')
        }
        if (response.status === 413) {
          throw new Error('That attachment is too large to send. Choose a smaller image and try again.')
        }
        if (response.status === 502 || response.status === 503 || response.status === 504) {
          throw new Error(payload?.error || 'The AI service is temporarily unavailable or took too long to respond. Please try again in a moment.')
        }
        throw new Error(payload?.error || 'The assistant could not reply. Please try again.')
      }

      if (generateImageRequest || generateDocumentRequest) {
        const payload = await response.json() as { conversationId?: string; userMessageId?: string; messageId?: string; content?: string; error?: string }
        const fallbackError = generateImageRequest ? 'The image could not be generated. Please try again.' : 'The document could not be generated. Please try again.'
        if (!payload.conversationId || !payload.userMessageId || !payload.messageId || !payload.content) throw new Error(payload.error || fallbackError)
        setConversationId(payload.conversationId)
        onConversationChange?.(payload.conversationId)
        setMessages((current) => current.map((message) => message.id === userMessage.id
          ? { ...message, id: payload.userMessageId! }
          : message.id === assistantId
            ? { ...message, id: payload.messageId!, content: payload.content! }
            : message))
        void refreshHistory().catch(() => undefined)

        return
      }
      const savedConversationId = response.headers.get('X-Conversation-Id')
      if (savedConversationId) {
        setConversationId(savedConversationId)
        onConversationChange?.(savedConversationId)
      }
      savedUserMessageId = response.headers.get('X-User-Message-Id')
      const storedUserMessageId = savedUserMessageId
      if (storedUserMessageId) {
        const optimisticUserMessageId = submittedEditMessageId ?? userMessage.id
        setMessages((current) => current.map((message) => message.id === optimisticUserMessageId ? { ...message, id: storedUserMessageId } : message))
      }

      let pendingAnswer = ''
      let streamTimer = 0
      let lastStreamFlush = 0
      const flushStream = () => {
        streamTimer = 0
        lastStreamFlush = Date.now()
        const nextContent = pendingAnswer
        setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: nextContent } : message))
      }
      let answer: string
      try {
        answer = await readAgentResponse(response, (streamedAnswer) => {
          armIdleTimer(controller)
          pendingAnswer = streamedAnswer
          // Re-parsing markdown on every streamed chunk keeps mid-range phones busy; ~10 updates per second reads smoothly.
          if (!streamTimer) streamTimer = window.setTimeout(flushStream, Math.max(0, 90 - (Date.now() - lastStreamFlush)))
        })
      } catch {
        if (didTimeout || controller.signal.aborted) {
          throw new Error('The connection stalled before the reply finished. Check your internet connection and try again.')
        }
        throw new Error('The reply was interrupted before it finished. Check your internet connection and try again.')
      }
      if (streamTimer) {
        window.clearTimeout(streamTimer)
        streamTimer = 0
      }
      if (!answer.trim()) throw new Error('The assistant returned an empty reply. Please try again.')
      const actionMessage = parsePendingActionsMarker(answer)
      setMessages((current) => current.map((message) => message.id === assistantId
        ? { ...message, id: actionMessage.messageId ?? message.id, content: answer }
        : message))
      if (submittedEditMessageId) setEditingMessageId(null)
  void refreshHistory().catch(() => undefined)

    } catch (caught) {
      const message = didTimeout && caught instanceof Error && caught.name === 'AbortError'
        ? 'The connection stalled before the reply finished. Check your internet connection and try again.'
        : caught instanceof TypeError
          ? 'Could not reach the server. Check your internet connection and try again.'
          : caught instanceof Error ? caught.message : 'The assistant could not reply. Please try again.'
      setCanRetrySend(true)
      if (!submittedEditMessageId) {
        setPrompt(trimmedPrompt)
        setAttachment(submittedAttachment)
        setError(`${message} Your prompt is back in the composer so you can edit or retry it.`)
        // Once the server has stored the prompt, the list holds it under the server id instead of the local one.
        const storedUserMessageId = savedUserMessageId ?? userMessage.id
        setMessages((current) => current.filter((item) => item.id !== storedUserMessageId && item.id !== assistantId))
      } else if (submittedEditMessageId && message === 'This message is not available to edit.') {
        setEditingMessageId(null)
        setPrompt(trimmedPrompt)
        setError('This prompt is no longer in saved history. It is back in the composer so you can edit and send it again.')
        setMessages((current) => current.filter((item) => item.id !== submittedEditMessageId && (item.content || item.role !== 'assistant')))
      } else {
        setError(message)
        if (submittedEditMessageId) setPrompt(trimmedPrompt)
        setMessages((current) => current.filter((item) => item.content || item.role !== 'assistant'))
      }
    } finally {
      clearIdleTimer()
      if (streamController && activeStreamAbortRef.current === streamController) activeStreamAbortRef.current = null
      setIsStreaming(false)
      textareaRef.current?.focus()
      onMembershipRefresh?.()
    }
  }

  async function respondToAgentAction(messageId: string, action: PendingChatAction, decision: 'approve' | 'cancel') {
    if (!conversationId || workingActionId) return

    const framed = window.self !== window.top
    // Only Google-backed actions can redirect to an authorization page. Pre-opening a blank tab for
    // portfolio publish/unpublish would flash an empty tab that closes as soon as the action completes.
    const mayNeedGoogleAuthorization = action.type === 'send-email' || action.type === 'create-calendar-event'
    const authorizationWindow = framed && mayNeedGoogleAuthorization ? window.open('about:blank', '_blank') : null
    if (authorizationWindow) authorizationWindow.opener = null
    setWorkingActionId(action.id)
    setError('')

    try {
      const response = await resilientFetch('/api/chat/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ conversationId, messageId, actionId: action.id, decision }),
      }, { timeoutMs: 30_000 })
      const payload = await response.json().catch(() => null) as { messageId?: string; content?: string; authorizationUrl?: string; error?: string } | null
      if (payload?.authorizationUrl) {
        if (framed) {
          if (authorizationWindow) authorizationWindow.location.href = payload.authorizationUrl
          else setError('Allow pop-ups to connect Google in a new tab, then confirm this action again.')
        } else {
          window.location.href = payload.authorizationUrl
        }
        return
      }
      authorizationWindow?.close()
      if (!response.ok || !payload?.messageId || typeof payload.content !== 'string') {
        throw new Error(payload?.error || 'The action could not be completed. Please try again.')
      }
      setMessages((current) => current.map((message) => message.id === messageId
        ? { ...message, id: payload.messageId!, content: payload.content! }
        : message))
  void refreshHistory().catch(() => undefined)

    } catch (caught) {
      authorizationWindow?.close()
      setError(caught instanceof Error ? caught.message : 'The action could not be completed. Please try again.')
    } finally {
      setWorkingActionId(null)
    }
  }

  async function loadConversation(id: string) {
    if (isStreaming) return
    setError('')
    try {
      const response = await resilientFetch(`/api/chat/${id}`, { credentials: 'same-origin', cache: 'no-store' }, { timeoutMs: 20_000, retries: 2, retryStatuses: true })
      const payload: ChatDetailResponse | { error?: string } = await response.json()
      if (!response.ok || !('messages' in payload)) throw new Error('error' in payload ? payload.error : 'Conversation could not be loaded.')
      setMessages(payload.messages.map((message) => ({ id: message.id, role: message.role, content: message.content, attachmentName: message.attachmentName ?? undefined })))
      setConversationId(id)
      onConversationChange?.(id)
      setShareUrl('')
      setShareStatus('')
      setEditingMessageId(null)
      setPrompt('')
      setAttachment(null)
      ;[fileInputRef, photoInputRef, cameraInputRef].forEach((ref) => { if (ref.current) ref.current.value = '' })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Conversation could not be loaded.')
    }
  }

  function retryLastSend() {
    if (isStreaming || !isSignedIn) return
    void sendMessage()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
      event.preventDefault()
      void sendMessage()
    }
  }

  function stopCameraStream() {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop())
    cameraStreamRef.current = null
  }

  function closeDeviceCamera() {
    stopCameraStream()
    setIsCameraOpen(false)
  }

  function requireFileEntitlement() {
    if (isAdmin !== false || membership?.plan.allowFileUploads) return true
    setShowAttachmentOptions(false)
    setError(`${membership?.planCode ?? 'FREE'} membership does not include chat uploads. Open Membership to request PRO or PREMIUM access.`)
    return false
  }

  async function openDeviceCamera() {
    if (!requireFileEntitlement()) return
    setShowAttachmentOptions(false)
    setError('')
    const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)

    if (isMobileDevice || !navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click()
      return
    }

    try {
      cameraStreamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      })
      setIsCameraOpen(true)
    } catch {
      cameraInputRef.current?.click()
    }
  }

  async function captureCameraPhoto() {
    const video = cameraVideoRef.current
    if (!video?.videoWidth || !video.videoHeight) {
      setError('The camera is not ready yet. Please try again in a moment.')
      return
    }

    const scale = Math.min(1, chatImageEdgeLimit / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) {
      setError('The photo could not be captured. Please try again.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)

    let photo: Blob
    try {
      photo = await canvasToJpegBlob(canvas, 0.88)
    } catch {
      setError('The photo could not be captured. Please try again.')
      return
    }
    if (photo.size === 0) {
      setError('The photo could not be captured. Please try again.')
      return
    }

    try {
      const optimized = await optimizeChatImage(new File([photo], 'camera-photo.jpg', { type: 'image/jpeg' }))
      setAttachment({ name: optimized.name, imageDataUrl: optimized.imageDataUrl, kind: 'image' })
      setError('')
      closeDeviceCamera()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The captured photo could not be read. Please try again.')
    }
  }

  async function selectAttachment(file?: File) {
    if (!file) return
    if (!requireFileEntitlement()) return
    if (isImageFile(file)) {
      if (file.size === 0) {
        setError('Choose a non-empty photo and try again.')
        return
      }
      if (file.size > maxSourceImageBytes) {
        setError('Choose an image smaller than 15 MB.')
        return
      }
      try {
        const optimized = await optimizeChatImage(file)
        setAttachment({ name: optimized.name, imageDataUrl: optimized.imageDataUrl, kind: 'image' })
        setError('')
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'This image could not be read. Choose another photo and try again.')
      }
      return
    }

    const extension = fileExtension(file.name)
    if (!extension || !acceptedDocumentExtensions.includes(extension)) {
      setError('Choose a PDF, Word, PowerPoint, Excel, OpenDocument, EPUB, RTF, CSV, HTML, Markdown, or text file.')
      return
    }
    if (file.size === 0 || file.size > maxDocumentBytes) {
      setError('Choose a non-empty document smaller than 3 MB.')
      return
    }
    try {
      const fileDataUrl = await readFileAsDataUrl(file)
      setAttachment({ name: file.name, fileDataUrl, kind: 'file' })
      setError('')
    } catch {
      setError('This file could not be read. Choose another document and try again.')
    }
  }

  function getMicrophonePermissionError() {
    if (window.self !== window.top) {
      setMicrophonePreviewUrl(window.location.href)
      return 'Microphone access can be blocked in the embedded v0 preview even when v0.app is allowed. Open the preview on its own to request permission there.'
    }
    return 'Microphone access is blocked for this site. Open the site controls beside the address bar, set Microphone to Allow, then press the mic button again.'
  }

  async function toggleMicrophone() {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop()
      return
    }
    if (isTranscribingVoice) return
    setError('')
    setMicrophonePreviewUrl(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice input is not supported in this browser. Use a recent version of Chrome, Edge, Firefox, or Safari, then try again.')
      return
    }
    if (window.isSecureContext === false) {
      setError('Voice input needs a secure HTTPS connection. Open this site over HTTPS and try again.')
      return
    }

    let microphoneStream: MediaStream
    try {
      microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (caught) {
      const errorName = caught instanceof DOMException ? caught.name : ''
      setError(errorName === 'NotAllowedError' || errorName === 'SecurityError'
        ? getMicrophonePermissionError()
        : errorName === 'NotFoundError'
          ? 'No microphone was found. Connect a microphone and try again.'
          : 'Microphone access could not start. Check your device and browser permissions, then try again.')
      return
    }

    const preferredType = typeof MediaRecorder.isTypeSupported === 'function'
      ? ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']
          .find((type) => MediaRecorder.isTypeSupported(type))
      : undefined
    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(microphoneStream, preferredType ? { mimeType: preferredType } : undefined)
    } catch {
      microphoneStream.getTracks().forEach((track) => track.stop())
      setError('This browser could not start an audio recording. Try a recent version of Chrome, Safari, or Firefox.')
      return
    }

    microphoneStreamRef.current = microphoneStream
    mediaRecorderRef.current = recorder
    recordingChunksRef.current = []
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) recordingChunksRef.current.push(event.data)
    }
    recorder.onerror = () => {
      setIsListening(false)
      microphoneStream.getTracks().forEach((track) => track.stop())
      microphoneStreamRef.current = null
      mediaRecorderRef.current = null
      setError('Voice recording stopped unexpectedly. Check your microphone permissions and try again.')
    }
    recorder.onstop = async () => {
      setIsListening(false)
      if (recordingTimeoutRef.current !== null) window.clearTimeout(recordingTimeoutRef.current)
      recordingTimeoutRef.current = null
      microphoneStream.getTracks().forEach((track) => track.stop())
      microphoneStreamRef.current = null
      mediaRecorderRef.current = null
      const audioBlob = new Blob(recordingChunksRef.current, { type: recorder.mimeType || recordingChunksRef.current[0]?.type || 'audio/webm' })
      recordingChunksRef.current = []
      if (!audioBlob.size) {
        setError('No audio was recorded. Speak into your microphone and try again.')
        return
      }

      setIsTranscribingVoice(true)
      const audioFile = new File([audioBlob], 'voice-message', { type: audioBlob.type || 'audio/webm' })
      const formData = new FormData()
      formData.append('audio', audioFile)
      try {
        const response = await resilientFetch('/api/agent/transcribe', {
          method: 'POST',
          credentials: 'same-origin',
          body: formData,
        }, { timeoutMs: 45_000, retries: 2, retryBaseDelayMs: 700, retryStatuses: true })
        const payload = await response.json().catch(() => null)
        if (!response.ok || typeof payload?.text !== 'string') {
          throw new Error(payload?.error || 'Your voice message could not be transcribed. Try again.')
        }
        const transcript = payload.text.trim()
        if (!transcript) throw new Error('No speech was detected. Try again and speak closer to your microphone.')
        setPrompt((current) => [current.trim(), transcript].filter(Boolean).join(' '))
      } catch (caught) {
        const message = caught instanceof Error && caught.name === 'NetworkTimeoutError'
          ? 'Voice transcription took too long on this connection. Check your network and try again.'
          : caught instanceof TypeError
            ? 'Could not reach the server to transcribe your voice. Check your connection and try again.'
            : caught instanceof Error ? caught.message : 'Your voice message could not be transcribed. Try again.'
        setError(message)
      } finally {
        setIsTranscribingVoice(false)
      }
    }

    try {
      // A one-second timeslice keeps chunks flowing on Safari, which can otherwise deliver an empty
      // buffer when the user stops a short recording.
      try {
        recorder.start(1_000)
      } catch {
        recorder.start()
      }
      setIsListening(true)
      recordingTimeoutRef.current = window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, 60_000)
    } catch {
      microphoneStream.getTracks().forEach((track) => track.stop())
      microphoneStreamRef.current = null
      mediaRecorderRef.current = null
      setIsListening(false)
      setError('Voice input could not start. Check your browser microphone permissions and try again.')
    }
  }

  function stopSpokenReply() {
    speechAbortRef.current?.abort()
    speechAbortRef.current = null
    speechAudioRef.current?.pause()
    speechAudioRef.current = null
    speechNativeUtteranceRef.current = null
    window.speechSynthesis?.cancel()
    if (speechObjectUrlRef.current) URL.revokeObjectURL(speechObjectUrlRef.current)
    speechObjectUrlRef.current = null
    speakingReplyIdRef.current = null
    setSpeakingReplyId(null)
  }

  function speakWithBrowserVoice(spokenContent: string, speechLocale: string, replyId: string) {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return false
    const utterance = new SpeechSynthesisUtterance(spokenContent)
    utterance.lang = speechLocale
    const [matchingVoice] = getVoicesForLocale(window.speechSynthesis.getVoices(), speechLocale)
    if (matchingVoice) utterance.voice = matchingVoice
    speechNativeUtteranceRef.current = utterance
    utterance.onend = () => {
      if (speechNativeUtteranceRef.current === utterance && speakingReplyIdRef.current === replyId) stopSpokenReply()
    }
    utterance.onerror = (event) => {
      if (speechNativeUtteranceRef.current === utterance && speakingReplyIdRef.current === replyId) {
        stopSpokenReply()
        if (event.error !== 'canceled') setError('The spoken reply could not be played. Check your audio settings and try again.')
      }
    }
    window.speechSynthesis.speak(utterance)
    return true
  }

  async function readReplyAloud(reply: ChatMessage) {
    if (speakingReplyIdRef.current === reply.id) {
      stopSpokenReply()
      return
    }

    stopSpokenReply()
    setError('')
    const spokenContent = parsePendingActionsMarker(reply.content).content.trim()
    if (!spokenContent) return

    const replyIndex = messages.findIndex((message) => message.id === reply.id)
    const latestUserMessage = messages.slice(0, replyIndex).reverse().find((message) => message.role === 'user')?.content ?? ''
    const speechLocale = detectSpeechLocale(`${spokenContent}\n${latestUserMessage}`, navigator.language)
    const controller = new AbortController()
    speechAbortRef.current = controller
    speakingReplyIdRef.current = reply.id
    setSpeakingReplyId(reply.id)

    try {
      const response = await resilientFetch('/api/agent/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        signal: controller.signal,
        body: JSON.stringify({ text: spokenContent, languageCode: speechLocale.split('-')[0] }),
      }, { timeoutMs: 35_000, retries: 1, retryStatuses: true, retryBaseDelayMs: 500 })
      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        if (response.status === 503 && payload?.error === 'Spoken replies are not configured yet.') {
          if (!speakWithBrowserVoice(spokenContent, speechLocale, reply.id)) {
            throw new Error('This browser does not support spoken replies. Try a browser with speech synthesis enabled.')
          }
          return
        }
        throw new Error(payload?.error || 'The spoken reply could not be generated. Please try again.')
      }

      const audioBlob = await response.blob()
      if (controller.signal.aborted || speakingReplyIdRef.current !== reply.id) return
      const objectUrl = URL.createObjectURL(audioBlob)
      speechObjectUrlRef.current = objectUrl
      const audio = new Audio(objectUrl)
      speechAudioRef.current = audio
      audio.onended = () => {
        if (speakingReplyIdRef.current === reply.id) stopSpokenReply()
      }
      audio.onerror = () => {
        if (speakingReplyIdRef.current === reply.id) {
          stopSpokenReply()
          setError('The spoken reply could not be played. Check your audio settings and try again.')
        }
      }
      try {
        await audio.play()
      } catch (playError) {
        if (controller.signal.aborted || speakingReplyIdRef.current !== reply.id) return
        const blockedByBrowser = playError instanceof Error && playError.name === 'NotAllowedError'
        if (!blockedByBrowser) throw playError
        // iOS Safari can refuse playback once an await has consumed the tap. Dropping back to the
        // built-in voice keeps the reply audible instead of failing.
        if (!speakWithBrowserVoice(spokenContent, speechLocale, reply.id)) {
          throw new Error('Your browser paused audio playback. Tap Read aloud again to hear this reply.')
        }
      }
    } catch (caught) {
      if (controller.signal.aborted) return
      stopSpokenReply()
      setError(caught instanceof Error ? caught.message : 'The spoken reply could not be played. Please try again.')
    }
  }

  function readLatestReply() {
    const latestReply = [...messages].reverse().find((message) => message.role === 'assistant' && message.content.trim())
    if (!latestReply) {
      setError('There is no reply to read aloud yet.')
      return
    }
    readReplyAloud(latestReply)
  }

  function messageTextForSharing(message: ChatMessage) {
    if (message.role !== 'assistant') {
      return [message.content, message.attachmentName ? `[Attachment: ${message.attachmentName}]` : ''].filter(Boolean).join('\n\n')
    }

    const parsedMessage = parsePendingActionsMarker(message.content)
    const actionSummaries = parsedMessage.actions.map((action) => [action.title, action.summary].filter(Boolean).join('\n')).join('\n\n')
    return [parsedMessage.content, actionSummaries, message.attachmentName ? `[Attachment: ${message.attachmentName}]` : ''].filter(Boolean).join('\n\n')
  }

  async function copyMessage(message: ChatMessage) {
    const copied = await copyTextToClipboard(messageTextForSharing(message))
    if (!copied) {
      setError('Clipboard access is unavailable in this browser.')
      return
    }
    setCopiedId(message.id)
    window.setTimeout(() => setCopiedId(null), 1600)
  }

  async function shareMessage(message: ChatMessage) {
    const text = messageTextForSharing(message)
    setError('')
    if (!navigator.share) {
      await copyMessage(message)
      return
    }

    try {
      await navigator.share({
        title: message.role === 'assistant' ? 'AI CHATBOT reply' : 'AI CHATBOT prompt',
        text,
      })
    } catch (caught) {
      if (caught instanceof Error && caught.name === 'AbortError') return
      await copyMessage(message)
    }
  }

  async function createChatShare() {
    if (!conversationId || !isSignedIn || isStreaming) return
    setIsShareActionPending(true)
    setShareStatus('')
    setError('')
    try {
      const response = await resilientFetch(`/api/chat/${conversationId}/share`, {
        method: 'POST',
        credentials: 'same-origin',
      }, { timeoutMs: 20_000 })
      const payload = await response.json().catch(() => null) as { token?: string; error?: string } | null
      if (!response.ok || !payload?.token) throw new Error(payload?.error || 'A share link could not be created.')
      setShareUrl(`${window.location.origin}/share/${payload.token}`)
      setShareStatus('Anyone with this link can view this read-only snapshot.')
      openModalDialog(shareDialogRef.current)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'A share link could not be created.'
      setShareStatus(message)
      setError(message)
    } finally {
      setIsShareActionPending(false)
    }
  }

  async function copyChatShare() {
    if (!shareUrl) return
    const copied = await copyTextToClipboard(shareUrl)
    setShareStatus(copied ? 'Link copied to clipboard.' : 'Clipboard access is unavailable in this browser.')
  }

  async function revokeChatShare() {
    if (!conversationId || !shareUrl || isShareActionPending) return
    if (!window.confirm('Revoke this link? Anyone using it will lose access to the shared conversation.')) return
    setIsShareActionPending(true)
    setShareStatus('')
    try {
      const response = await resilientFetch(`/api/chat/${conversationId}/share`, {
        method: 'DELETE',
        credentials: 'same-origin',
      }, { timeoutMs: 20_000 })
      const payload = await response.json().catch(() => null) as { error?: string } | null
      if (!response.ok) throw new Error(payload?.error || 'The share link could not be revoked.')
      setShareUrl('')
      setShareStatus('Link revoked. The old URL no longer opens this conversation.')
    } catch (caught) {
      setShareStatus(caught instanceof Error ? caught.message : 'The share link could not be revoked.')
    } finally {
      setIsShareActionPending(false)
    }
  }

  function editMessage(message: ChatMessage) {
    if (message.attachmentName && !window.confirm('Editing this prompt will remove its attachment. Continue?')) return
    setPrompt(message.content)
    setEditingMessageId(message.id)
    setAttachment(null)
    setError('')
    textareaRef.current?.focus()
    textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  function cancelMessageEdit() {
    setEditingMessageId(null)
    setPrompt('')
  }

  function startNewChat() {
    if (isStreaming) return false
    setConversationId(null)
    onConversationChange?.(null)
    setMessages([])
    setShareUrl('')
    setShareStatus('')
    setEditingMessageId(null)
    setError('')
    setPrompt('')
    setAttachment(null)
    ;[fileInputRef, photoInputRef, cameraInputRef].forEach((ref) => { if (ref.current) ref.current.value = '' })
    return true
  }

  useEffect(() => {
    if (!dashboardRequest.token || dashboardRequest.token === handledDashboardRequestRef.current) return
    handledDashboardRequestRef.current = dashboardRequest.token

    if (dashboardRequest.action === 'new-chat') {
      startNewChat()
    } else if (dashboardRequest.action === 'images') {
      if (startNewChat()) {
        setPrompt('Create an image of ')
        window.requestAnimationFrame(() => {
          const input = textareaRef.current
          input?.focus()
          input?.setSelectionRange(input.value.length, input.value.length)
        })
      }
    } else if (dashboardRequest.conversationId) {
      void loadConversation(dashboardRequest.conversationId)
    }
  }, [dashboardRequest])

  const latestAssistantReply = [...messages].reverse().find((message) => message.role === 'assistant' && message.content.trim())

  return (
    <section className="chatbot-view" aria-label="AI chatbot">
      <div className="chatbot-header">
        <div className="chatbot-title-group">
          <span className="chatbot-mark"><img src="/agent-logo.jpg" alt="" loading="lazy" decoding="async" /></span>
          <div><p>INFINITY CODERS AI</p><h1>AI CHATBOT</h1></div>
        </div>
        <div className="chatbot-header-actions">
          <button type="button" className="chatbot-header-action" onClick={() => void createChatShare()} disabled={!isSignedIn || !conversationId || !messages.length || isStreaming || isShareActionPending} aria-label="Share full chat" title="Share full chat">
            {isShareActionPending ? <LoaderCircle className="chatbot-spin" aria-hidden="true" /> : <Share aria-hidden="true" />} Share
          </button>
          <button type="button" className="chatbot-new-chat" onClick={startNewChat} disabled={!messages.length || isStreaming}>
            <RotateCcw aria-hidden="true" /> New chat
          </button>
        </div>
      </div>

      <>
        <div className={`chatbot-thread ${messages.length ? 'has-messages' : ''}`} ref={threadRef} aria-live="polite" aria-label="Conversation">
            {!messages.length ? (
              <div className="chatbot-welcome">
                <span className="chatbot-welcome-mark"><img src="/agent-logo.jpg" alt="" decoding="async" /></span>
                <h2>What can I help with?</h2>
                <div className="chatbot-starters">
                  {starters.map((starter) => (
                    <button key={starter} type="button" onClick={() => { setPrompt(starter); textareaRef.current?.focus() }} disabled={!isSignedIn}>{starter}</button>
                  ))}
                </div>
                {!isSignedIn && (
                  <div className="agent-auth-required chatbot-auth-required">
                    <span>Create your account first</span>
                    <p>Sign in or register to Chat with AI CHATBOT in your account. The administrator can then manage it from the central dashboard.</p>
                    <a href="/login">Sign in or create an account</a>
                  </div>
                )}
              </div>
            ) : (
              <div className="chatbot-transcript">
                {messages.map((message) => {
                  const actionMessage = message.role === 'assistant'
                    ? parsePendingActionsMarker(message.content)
                    : { content: message.content, messageId: null, actions: [] as PendingChatAction[] }
                  const actionMessageId = actionMessage.messageId ?? message.id

                  return (
                    <article className={`chatbot-message ${message.role}`} key={message.id}>
                      {message.role === 'assistant' && <span className="chatbot-message-avatar"><img src="/agent-logo.jpg" alt="" loading="lazy" decoding="async" /></span>}
                      <div className="chatbot-message-body">
                        {message.attachmentName && <div className="chatbot-message-attachment"><FileText aria-hidden="true" />{message.attachmentName}</div>}
                        {message.content ? message.role === 'assistant' ? <div className="chatbot-reply-markdown"><ChatbotMarkdown content={actionMessage.content} conversationId={conversationId} messageId={actionMessageId} /></div> : <p>{message.content}</p> : isStreaming && message.role === 'assistant' ? <span className="chatbot-typing" role="status">Thinking<span>.</span><span>.</span><span>.</span></span> : null}
                        {message.role === 'assistant' && actionMessage.actions.map((action) => {
                          const confirmLabel = action.type === 'send-email'
                            ? 'Confirm and send'
                            : action.type === 'create-calendar-event'
                              ? 'Create event'
                              : action.published ? 'Publish' : 'Unpublish'
                          const canConfirm = action.status === 'pending' && action.expiresAt > Date.now()

                          return (
                            <section className="chatbot-approval-card" key={action.id} role="group" aria-label={`${action.title} approval`}>
                              <div className="chatbot-approval-copy">
                                <span className="chatbot-approval-label">Approval required</span>
                                <strong>{action.title}</strong>
                                <p>{action.summary}</p>
                                {action.details && <pre className="chatbot-approval-details">{action.details}</pre>}
                                <span className="chatbot-approval-note">Nothing happens until you approve this exact action.</span>
                              </div>
                              {action.status === 'processing' ? (
                                <p className="chatbot-approval-status" role="status">Processing this action. Do not retry it.</p>
                              ) : canConfirm ? (
                                <div className="chatbot-approval-actions">
                                  <button type="button" className="chatbot-approval-cancel" onClick={() => void respondToAgentAction(actionMessageId, action, 'cancel')} disabled={workingActionId !== null}>
                                    {workingActionId === action.id ? 'Working…' : 'Cancel'}
                                  </button>
                                  <button type="button" className="chatbot-approval-confirm" onClick={() => void respondToAgentAction(actionMessageId, action, 'approve')} disabled={workingActionId !== null}>
                                    {workingActionId === action.id ? 'Working…' : confirmLabel}
                                  </button>
                                </div>
                              ) : (
                                <p className="chatbot-approval-status" role="status">This approval expired. Ask the assistant to prepare it again.</p>
                              )}
                            </section>
                          )
                        })}
                        {message.role === 'user' && (
                          <div className="chatbot-message-actions chatbot-user-message-actions">
                            <button type="button" className="chatbot-copy chatbot-user-action" onClick={() => void copyMessage(message)} aria-label={copiedId === message.id ? 'Prompt copied' : 'Copy your prompt'} title={copiedId === message.id ? 'Copied' : 'Copy'}>
                              {copiedId === message.id ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                            </button>
                            <button type="button" className="chatbot-copy chatbot-user-action" onClick={() => void shareMessage(message)} aria-label="Share your prompt" title="Share">
                              <Share aria-hidden="true" />
                            </button>
                            <button type="button" className="chatbot-copy chatbot-user-action" onClick={() => editMessage(message)} disabled={isStreaming} aria-label="Edit your prompt" title="Edit">
                              <Pencil aria-hidden="true" />
                            </button>
                          </div>
                        )}
                        {message.role === 'assistant' && (actionMessage.content.trim() || actionMessage.actions.length > 0) && (
                          <div className="chatbot-message-actions">
                            <button type="button" className="chatbot-copy" onClick={() => void copyMessage(message)} aria-label="Copy assistant reply">
                              {copiedId === message.id ? <Check aria-hidden="true" /> : <FileText aria-hidden="true" />}
                              {copiedId === message.id ? 'Copied' : 'Copy'}
                            </button>
                            <button type="button" className="chatbot-copy" onClick={() => void shareMessage(message)} aria-label="Share assistant reply" title="Share">
                              <Share aria-hidden="true" /> Share
                            </button>
                            <button type="button" className="chatbot-copy chatbot-read-reply" onClick={() => readReplyAloud(message)} aria-label={speakingReplyId === message.id ? 'Stop speaking' : 'Read this reply aloud'} aria-pressed={speakingReplyId === message.id}>
                              <Volume2 aria-hidden="true" /> {speakingReplyId === message.id ? 'Stop speaking' : 'Read aloud'}
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </div>

          <div className="chatbot-composer-area">

            <form className="chatbot-composer" onSubmit={(event) => void sendMessage(event)}>
              {editingMessageId && (
                <div className="chatbot-editing-notice" role="status">
                  <span>Editing your message</span>
                  <button type="button" onClick={cancelMessageEdit}>Cancel</button>
                </div>
              )}
              {attachment && (
                <div className="chatbot-attached-file"><span className="chatbot-attachment-icon">{attachment.kind === 'image' ? <ImageIcon aria-hidden="true" /> : <Files aria-hidden="true" />}</span><span>{attachment.name}</span><button type="button" onClick={() => { setAttachment(null); [fileInputRef, photoInputRef, cameraInputRef].forEach((ref) => { if (ref.current) ref.current.value = '' }) }} aria-label="Remove attachment"><X aria-hidden="true" /></button></div>
              )}
              <textarea
                ref={textareaRef}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={editingMessageId ? 'Edit your message' : 'Message AI CHATBOT'}
                aria-label={editingMessageId ? 'Edit your message' : 'Message AI CHATBOT'}
                rows={1}
                disabled={!isSignedIn || isStreaming}
                maxLength={5_000}
              />
              <div className="chatbot-composer-toolbar">
                <div className="chatbot-composer-tools">
                  <div className="chatbot-attachment-picker" ref={attachmentPickerRef}>
                    <button type="button" className="chatbot-tool-button chatbot-add-button" onClick={() => setShowAttachmentOptions((value) => !value)} disabled={!isSignedIn || isStreaming} aria-label="Add attachment" aria-expanded={showAttachmentOptions} aria-controls="chatbot-attachment-options"><Plus aria-hidden="true" /></button>
                    {showAttachmentOptions && <div className="chatbot-attachment-options" id="chatbot-attachment-options" role="group" aria-label="Choose an attachment type">
                      <button type="button" onClick={() => void openDeviceCamera()} disabled={!isSignedIn}><Camera aria-hidden="true" /><span>Camera</span></button>
                      <button type="button" onClick={() => { if (!requireFileEntitlement()) return; setShowAttachmentOptions(false); photoInputRef.current?.click() }} disabled={!isSignedIn}><ImageIcon aria-hidden="true" /><span>Photos</span></button>
                      <button type="button" onClick={() => { if (!requireFileEntitlement()) return; setShowAttachmentOptions(false); fileInputRef.current?.click() }} disabled={!isSignedIn}><Paperclip aria-hidden="true" /><span>Files</span></button>
                    </div>}
                  </div>
                  <div className="chatbot-document-picker" ref={documentPickerRef}>
                    <button type="button" className="chatbot-tool-button chatbot-document-button" onClick={() => { setShowDocumentOptions((value) => !value); setShowAttachmentOptions(false) }} disabled={!isSignedIn || isStreaming || Boolean(editingMessageId)} aria-expanded={showDocumentOptions} aria-controls="chatbot-document-options">
                      <FileText aria-hidden="true" /> <span>Create file</span>
                    </button>
                    {showDocumentOptions && <div className="chatbot-document-options" id="chatbot-document-options" role="group" aria-label="Choose a document format">
                      <span className="chatbot-document-options-hint">Choose a format, then describe what to create.</span>
                      {documentFormatOptions.map((option) => (
                        <button key={option.format} type="button" onClick={() => {
                          setPrompt(option.prompt)
                          setShowDocumentOptions(false)
                          setError('')
                          requestAnimationFrame(() => {
                            const input = textareaRef.current
                            input?.focus()
                            input?.setSelectionRange(input.value.length, input.value.length)
                          })
                        }}>
                          <FileText aria-hidden="true" /><span>{option.label}</span>
                        </button>
                      ))}
                    </div>}
                  </div>
                  <button type="button" className={`chatbot-tool-button chatbot-think-button ${isThinking ? 'selected' : ''}`} onClick={() => {
                    if (isAdmin === false && !membership?.plan.allowAdvancedModels) {
                      setError(`${membership?.planCode ?? 'FREE'} membership does not include Think mode or advanced models. Open Membership to request PRO or PREMIUM access.`)
                      return
                    }
                    setError('')
                    setIsThinking((value) => !value)
                  }} aria-pressed={isThinking} disabled={!isSignedIn || isStreaming} title={isAdmin === false && !membership?.plan.allowAdvancedModels ? 'Advanced models are available on PRO and PREMIUM' : undefined}><span className="chatbot-think-glyph" aria-hidden="true">◉</span>{isThinking ? 'Think on' : 'Think'}</button>
                  <button type="button" className={`chatbot-tool-button chatbot-mic-button ${isListening ? 'selected' : ''}`} onClick={toggleMicrophone} aria-label={isListening ? 'Stop voice input' : isTranscribingVoice ? 'Transcribing voice input' : 'Start voice input'} aria-pressed={isListening} disabled={!isSignedIn || isStreaming || isTranscribingVoice}>{isTranscribingVoice ? <LoaderCircle className="chatbot-spin" aria-hidden="true" /> : <Mic aria-hidden="true" />}</button>
                  {latestAssistantReply && <button type="button" className="chatbot-tool-button chatbot-voice-button" onClick={readLatestReply} aria-label={speakingReplyId === latestAssistantReply.id ? 'Stop speaking' : 'Read the latest reply aloud'} title={speakingReplyId === latestAssistantReply.id ? 'Stop speaking' : 'Read the latest reply aloud'} aria-pressed={speakingReplyId === latestAssistantReply.id}><Volume2 aria-hidden="true" /></button>}
                </div>
                <button type="submit" className="chatbot-send-button" disabled={!isSignedIn || isStreaming || (!prompt.trim() && !attachment)} aria-label={isStreaming ? 'Assistant is responding' : editingMessageId ? 'Update and resend message' : 'Send message'}>
                  {isStreaming ? <LoaderCircle className="chatbot-spin" aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
                </button>
              </div>
              <input ref={cameraInputRef} className="sr-only" type="file" accept="image/*" capture="environment" aria-label="Take a photo" disabled={!isSignedIn} onChange={(event) => void selectAttachment(event.currentTarget.files?.[0])} />
              <input ref={photoInputRef} className="sr-only" type="file" accept="image/*" aria-label="Choose a photo" disabled={!isSignedIn} onChange={(event) => void selectAttachment(event.currentTarget.files?.[0])} />
              <input ref={fileInputRef} className="sr-only" type="file" accept=".pdf,.docx,.pptx,.xlsx,.odt,.ods,.odp,.epub,.rtf,.txt,.md,.csv,.json,.html,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain,text/markdown,text/csv,application/json,text/html" aria-label="Choose a document" disabled={!isSignedIn} onChange={(event) => void selectAttachment(event.currentTarget.files?.[0])} />
            </form>
            {isStreaming && networkQuality === 'slow' && (
              <p className="chatbot-slow-hint" role="status">Slow connection — the reply is still on its way and may take a little longer.</p>
            )}
            {error && !isCameraOpen && (
              <p className="chatbot-error" role="alert">
                {error}
                {microphonePreviewUrl && <> <a href={microphonePreviewUrl} target="_blank" rel="noreferrer">Open preview in a new tab</a></>}
                {canRetrySend && (prompt.trim() || attachment) && (
                  <> <button type="button" className="chatbot-retry-button" onClick={retryLastSend} disabled={isStreaming || !isSignedIn}>Try again</button></>
                )}
              </p>
            )}

            <p className="chatbot-disclaimer">AI CHATBOT can make mistakes. Messages and attached files are saved to chat history and sent to the AI service. Email sends, calendar events, and portfolio changes require your confirmation. Generated images and documents use public links; avoid including sensitive information.</p>
          </div>
          <dialog
            ref={shareDialogRef}
            className="chatbot-share-dialog"
            aria-labelledby="chatbot-share-title"
            onClose={() => setShareStatus('')}
            onClick={(event) => { if (event.target === shareDialogRef.current) shareDialogRef.current?.close() }}
          >
            <div className="chatbot-share-panel">
              <div className="chatbot-camera-header">
                <div><p>AI CHATBOT</p><h2 id="chatbot-share-title">Share this chat</h2></div>
                <button type="button" onClick={() => shareDialogRef.current?.close()} aria-label="Close share dialog"><X aria-hidden="true" /></button>
              </div>
              <p className="chatbot-share-warning">Anyone with the link can read this conversation, including attachment names. Avoid sharing private or sensitive information.</p>
              {shareUrl ? (
                <div className="chatbot-share-link-row">
                  <input aria-label="Chat share link" readOnly value={shareUrl} onFocus={(event) => event.currentTarget.select()} />
                  <button type="button" onClick={() => void copyChatShare()} disabled={isShareActionPending}><Copy aria-hidden="true" /> Copy link</button>
                </div>
              ) : <p className="chatbot-share-revoked">{shareStatus || 'There is no active share link.'}</p>}
              {shareUrl && <p className="chatbot-share-status" role="status">{shareStatus}</p>}
              <div className="chatbot-share-actions">
                {shareUrl ? (
                  <button type="button" className="chatbot-share-revoke" onClick={() => void revokeChatShare()} disabled={isShareActionPending}>{isShareActionPending ? 'Working…' : 'Revoke link'}</button>
                ) : (
                  <button type="button" className="chatbot-share-create" onClick={() => void createChatShare()} disabled={isShareActionPending || isStreaming}>
                    {isShareActionPending ? <><LoaderCircle className="chatbot-spin" aria-hidden="true" /> Creating link…</> : 'Create new link'}
                  </button>
                )}
                <button type="button" className="chatbot-share-close" onClick={() => shareDialogRef.current?.close()}>Close</button>
              </div>
              <p className="chatbot-share-snapshot-note">The link opens a read-only snapshot. Sharing again refreshes it with the current messages; you can revoke access anytime.</p>
            </div>
          </dialog>
          <dialog
            ref={cameraDialogRef}
            className="chatbot-camera-dialog"
            aria-labelledby="chatbot-camera-title"
            onCancel={(event) => { event.preventDefault(); closeDeviceCamera() }}
            onClick={(event) => { if (event.target === cameraDialogRef.current) closeDeviceCamera() }}
          >
            <div className="chatbot-camera-panel">
              <div className="chatbot-camera-header">
                <div><p>AI CHATBOT</p><h2 id="chatbot-camera-title">Take a photo</h2></div>
                <button type="button" onClick={closeDeviceCamera} aria-label="Close camera"><X aria-hidden="true" /></button>
              </div>
              <div className="chatbot-camera-preview"><video ref={cameraVideoRef} autoPlay playsInline muted aria-label="Live camera preview" /></div>
              {error && <p className="chatbot-camera-error" role="alert">{error}</p>}
              <div className="chatbot-camera-actions">
                <button type="button" className="chatbot-camera-cancel" onClick={closeDeviceCamera}>Cancel</button>
                <button type="button" className="chatbot-camera-capture" onClick={() => void captureCameraPhoto()}>Capture photo</button>
              </div>
            </div>
          </dialog>
      </>
    </section>
  )
}

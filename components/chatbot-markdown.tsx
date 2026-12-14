'use client'

import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, Download, FileText, Share2, X } from 'lucide-react'
import ReactMarkdown, { type Components } from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { MermaidDiagram } from '@/components/mermaid-diagram'

type MermaidCodeProps = {
  className?: string
  children?: ReactNode
}

function getMermaidSource(children: ReactNode) {
  const codeElement = Children.toArray(children).find((child) => isValidElement(child) && child.type === 'code')

  if (!isValidElement<MermaidCodeProps>(codeElement) || !/\blanguage-mermaid\b/.test(codeElement.props.className ?? '')) {
    return null
  }

  return String(codeElement.props.children ?? '').replace(/\n$/, '')
}

function isGeneratedImage(src: string) {
  try {
    const url = new URL(src)
    return url.protocol === 'https:'
      && url.hostname.endsWith('.blob.vercel-storage.com')
      && /^\/ai-chat-images\/[^/]+\/[^/]+\.(?:png|jpg)$/i.test(url.pathname)
  } catch {
    return false
  }
}

function ChatImage({
  src,
  alt,
  title,
  conversationId,
  messageId,
}: {
  src: string
  alt?: string
  title?: string
  conversationId?: string | null
  messageId?: string
}) {
  const [status, setStatus] = useState('')
  const [working, setWorking] = useState(false)

  if (!isGeneratedImage(src) || !conversationId || !messageId) {
    return <img src={src} alt={alt ?? 'Chat image'} title={title} loading="lazy" decoding="async" />
  }

  const imageActionUrl = `/api/chat/image/${encodeURIComponent(conversationId)}/${encodeURIComponent(messageId)}`

  function announce(message: string) {
    setStatus(message)
    window.setTimeout(() => setStatus(''), 2200)
  }

  async function copyImage() {
    setWorking(true)
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('Image clipboard is unavailable.')
      const clipboardImage = fetch(imageActionUrl).then(async (response) => {
        if (!response.ok) throw new Error('Image could not be loaded.')
        const image = await response.blob()
        if (image.type === 'image/png') return image

        const bitmap = await createImageBitmap(image)
        try {
          const canvas = document.createElement('canvas')
          canvas.width = bitmap.width
          canvas.height = bitmap.height
          const context = canvas.getContext('2d')
          if (!context) throw new Error('Image could not be prepared for copying.')
          context.drawImage(bitmap, 0, 0)
          return await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((png) => png ? resolve(png) : reject(new Error('Image conversion failed.')), 'image/png')
          })
        } finally {
          bitmap.close()
        }
      })
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': clipboardImage })])
      announce('Image copied')
    } catch {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard is unavailable.')
        await navigator.clipboard.writeText(src)
        announce('Image link copied')
      } catch {
        announce('Copy unavailable')
      }
    } finally {
      setWorking(false)
    }
  }

  async function shareImage() {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'AI-generated image', url: src })
        announce('Share options opened')
        return
      }
      if (!navigator.clipboard?.writeText) throw new Error('Sharing is unavailable.')
      await navigator.clipboard.writeText(src)
      announce('Image link copied')
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard is unavailable.')
        await navigator.clipboard.writeText(src)
        announce('Image link copied')
      } catch {
        announce('Sharing unavailable')
      }
    }
  }

  return (
    <div className="chatbot-generated-image">
      <img src={src} alt={alt ?? 'AI-generated image'} title={title} loading="lazy" decoding="async" />
      <div className="chatbot-image-actions" role="group" aria-label="Generated image actions">
        <button type="button" className="chatbot-image-action" onClick={() => void copyImage()} disabled={working} aria-label="Copy image" title="Copy image">
          {status === 'Image copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span>Copy</span>
        </button>
        <button type="button" className="chatbot-image-action" onClick={() => void shareImage()} aria-label="Share image" title="Share image">
          <Share2 aria-hidden="true" />
          <span>Share</span>
        </button>
        <a className="chatbot-image-action" href={imageActionUrl} download="ai-generated-image" aria-label="Download image" title="Download image">
          <Download aria-hidden="true" />
          <span>Download</span>
        </a>
        <span className="chatbot-image-action-status" role="status" aria-live="polite">{status}</span>
      </div>
    </div>
  )
}

const markdownComponents: Components = {
  a({ href, children, ...props }) {
    const external = typeof href === 'string' && /^https?:\/\//i.test(href)
    let resolvedHref = href

    if (typeof href === 'string') {
      try {
        const url = new URL(href)
        if (url.hostname.endsWith('.blob.vercel-storage.com') && url.pathname.toLowerCase().endsWith('.pdf')) {
          url.searchParams.delete('download')
          resolvedHref = url.toString()
        }
      } catch {
        resolvedHref = href
      }
    }

    return (
      <a
        {...props}
        href={resolvedHref}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
      >
        {children}
      </a>
    )
  },
  pre({ children, ...props }) {
    const mermaidSource = getMermaidSource(children)
    if (mermaidSource !== null) return <MermaidDiagram source={mermaidSource} />
    return <pre {...props}>{children}</pre>
  },
  img({ src, alt, title }) {
    if (typeof src !== 'string') return null
    return <img src={src} alt={alt ?? 'Chat image'} title={title} loading="lazy" decoding="async" />
  },
}

type GeneratedDocumentFormat = 'pdf' | 'txt' | 'docx' | 'xlsx' | 'pptx'

type GeneratedDocumentPreview = {
  format: GeneratedDocumentFormat
  filename: string
  previewUrl: string
  downloadUrl: string
}

function getGeneratedDocumentPreview(href: string, conversationId?: string | null, messageId?: string): GeneratedDocumentPreview | null {
  try {
    const url = new URL(href)
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.blob.vercel-storage.com') || !url.pathname.startsWith('/ai-chat-documents/')) return null

    const format = url.pathname.toLowerCase().match(/\.(pdf|txt|docx|xlsx|pptx)$/)?.[1] as GeneratedDocumentFormat | undefined
    if (!format) return null

    const filename = decodeURIComponent(url.pathname.split('/').pop() ?? 'document')
    url.searchParams.delete('download')

    return {
      format,
      filename,
      previewUrl: url.toString(),
      downloadUrl: conversationId && messageId
        ? `/api/chat/document/${encodeURIComponent(conversationId)}/${encodeURIComponent(messageId)}`
        : href,
    }
  } catch {
    return null
  }
}

function getDocumentPreviewSource(preview: GeneratedDocumentPreview) {
  if (preview.format === 'docx' || preview.format === 'xlsx' || preview.format === 'pptx') {
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(preview.previewUrl)}`
  }
  return preview.previewUrl
}

export function ChatbotMarkdown({ content, conversationId, messageId }: { content: string; conversationId?: string | null; messageId?: string }) {
  const [activePreview, setActivePreview] = useState<GeneratedDocumentPreview | null>(null)
  const previewDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = previewDialogRef.current
    if (!dialog) return
    if (activePreview && !dialog.open) dialog.showModal()
    if (!activePreview && dialog.open) dialog.close()
  }, [activePreview])

  const components: Components = {
    ...markdownComponents,
    img({ src, alt, title }) {
      if (typeof src !== 'string') return null
      return <ChatImage src={src} alt={alt} title={title} conversationId={conversationId} messageId={messageId} />
    },
    a({ href, children, ...props }) {
      const external = typeof href === 'string' && /^https?:\/\//i.test(href)
      const documentPreview = typeof href === 'string' ? getGeneratedDocumentPreview(href, conversationId, messageId) : null
      const resolvedHref = documentPreview?.downloadUrl ?? href

      return (
        <a
          {...props}
          href={resolvedHref}
          target={external && !documentPreview ? '_blank' : undefined}
          rel={external && !documentPreview ? 'noopener noreferrer' : undefined}
          onClick={(event) => {
            props.onClick?.(event)
            if (event.defaultPrevented || !documentPreview) return
            event.preventDefault()
            setActivePreview(documentPreview)
          }}
        >
          {children}
        </a>
      )
    },
  }

  return (
    <>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={components}
      >
        {content}
      </ReactMarkdown>
      <dialog
        ref={previewDialogRef}
        className="chatbot-document-preview-dialog"
        aria-labelledby="chatbot-document-preview-title"
        onClose={() => setActivePreview(null)}
        onCancel={(event) => { event.preventDefault(); previewDialogRef.current?.close() }}
      >
        {activePreview && (
          <section className="chatbot-document-preview-panel">
            <header className="chatbot-document-preview-header">
              <div className="chatbot-document-preview-heading">
                <FileText aria-hidden="true" />
                <div>
                  <p>DOCUMENT PREVIEW</p>
                  <h2 id="chatbot-document-preview-title">{activePreview.filename}</h2>
                </div>
              </div>
              <button type="button" className="chatbot-document-preview-close" aria-label="Close document preview" onClick={() => previewDialogRef.current?.close()}>
                <X aria-hidden="true" />
              </button>
            </header>
            <iframe
              className="chatbot-document-preview-frame"
              src={getDocumentPreviewSource(activePreview)}
              title={`Preview of ${activePreview.filename}`}
              referrerPolicy="no-referrer"
              allowFullScreen
            />
            <footer className="chatbot-document-preview-footer">
              {(activePreview.format === 'docx' || activePreview.format === 'xlsx' || activePreview.format === 'pptx') && (
                <p>Office previews are provided by Microsoft Office for the web.</p>
              )}
              <div className="chatbot-document-preview-actions">
                <a href={getDocumentPreviewSource(activePreview)} target="_blank" rel="noopener noreferrer">
                  Open full-size preview
                </a>
                <a href={activePreview.downloadUrl}>
                  <Download aria-hidden="true" />
                  Download {activePreview.filename}
                </a>
              </div>
            </footer>
          </section>
        )}
      </dialog>
    </>
  )
}

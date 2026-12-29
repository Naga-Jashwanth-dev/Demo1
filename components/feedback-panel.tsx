'use client'

import { useState, type FormEvent } from 'react'
import { Check, ChevronDown, HelpCircle, LoaderCircle, MessageSquareHeart, Send, Star } from 'lucide-react'
import { ADMIN_EMAIL } from '@/lib/auth/admin-policy'
import { FEEDBACK_CATEGORIES, FEEDBACK_FAQS, type FeedbackCategoryId } from '@/lib/feedback'

const MESSAGE_MIN = 10
const MESSAGE_MAX = 2000

function displayNameFrom(value: string | undefined) {
  const trimmed = (value ?? '').trim()
  if (!trimmed || trimmed === 'Candidate workspace' || trimmed === 'Checking account…') return ''
  return trimmed
}

export function FeedbackPanel({ initialName = '', initialEmail = '' }: { initialName?: string; initialEmail?: string }) {
  const [category, setCategory] = useState<FeedbackCategoryId>('general')
  const [rating, setRating] = useState(0)
  const [name, setName] = useState(displayNameFrom(initialName))
  const [email, setEmail] = useState((initialEmail ?? '').trim())
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [emailDelivered, setEmailDelivered] = useState(true)
  const [error, setError] = useState('')

  const messageLength = message.trim().length
  const canSubmit = messageLength >= MESSAGE_MIN && messageLength <= MESSAGE_MAX && status !== 'sending'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'sending') return
    setError('')

    if (messageLength < MESSAGE_MIN) {
      setError(`Please add at least ${MESSAGE_MIN} characters so we can understand your feedback.`)
      return
    }

    setStatus('sending')
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          category,
          rating: rating > 0 ? rating : null,
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          page: typeof window !== 'undefined' ? window.location.pathname : '',
          website,
        }),
      })
      const payload = (await response.json().catch(() => null)) as { ok?: boolean; error?: string; emailDelivered?: boolean } | null
      if (!response.ok || !payload?.ok) {
        throw new Error(payload?.error || 'We could not send your feedback right now. Please try again.')
      }
      setEmailDelivered(payload.emailDelivered !== false)
      setStatus('sent')
    } catch (caught) {
      setStatus('idle')
      setError(caught instanceof Error ? caught.message : 'We could not send your feedback right now. Please try again.')
    }
  }

  function sendAnother() {
    setRating(0)
    setMessage('')
    setWebsite('')
    setError('')
    setStatus('idle')
  }

  return (
    <section className="dashboard-option-panel dashboard-feedback-panel" aria-labelledby="dashboard-feedback-title">
      <header className="feedback-hero">
        <span className="feedback-hero-mark"><MessageSquareHeart aria-hidden="true" size={24} strokeWidth={1.8} /></span>
        <p className="agent-eyebrow">HELP US MAKE IT BETTER</p>
        <h1 id="dashboard-feedback-title">Feedback &amp; FAQ</h1>
        <p className="feedback-hero-lead">
          Share an idea, report a problem, or tell us what is working well. Every submission is delivered directly to the
          Infinity Coders AI admin inbox at <strong>{ADMIN_EMAIL}</strong>.
        </p>
      </header>

      <section className="feedback-card" aria-labelledby="feedback-form-title">
        {status === 'sent' ? (
          <div className="feedback-success" role="status">
            <span className="feedback-success-icon"><Check aria-hidden="true" size={22} strokeWidth={2.2} /></span>
            <h2 id="feedback-form-title">
              {emailDelivered ? 'Thank you — your feedback is on its way.' : 'Thank you — your feedback has been saved.'}
            </h2>
            <p>
              {emailDelivered ? (
                <>We sent your message to the Infinity Coders AI administrators. If you included a reply email, the team will answer you there.</>
              ) : (
                <>Your message was recorded for the Infinity Coders AI team to review. If you included a reply email, the team will answer you there.</>
              )}{' '}
              For urgent account issues, you can also contact an administrator from the Administrators section.
            </p>
            <button className="feedback-secondary-button" type="button" onClick={sendAnother}>
              Send another response
            </button>
          </div>
        ) : (
          <form className="feedback-form" onSubmit={handleSubmit} noValidate>
            <div className="feedback-card-heading">
              <h2 id="feedback-form-title">Share feedback</h2>
              <p>Tell us what happened or what you would like to see next. Fields marked optional can be left blank.</p>
            </div>

            <fieldset className="feedback-fieldset">
              <legend>What is this about?</legend>
              <div className="feedback-category-grid">
                {FEEDBACK_CATEGORIES.map((option) => (
                  <label className="feedback-category" key={option.id}>
                    <input
                      className="sr-only"
                      type="radio"
                      name="feedback-category"
                      value={option.id}
                      checked={category === option.id}
                      onChange={() => setCategory(option.id)}
                    />
                    <span className="feedback-category-label">{option.label}</span>
                    <span className="feedback-category-hint">{option.description}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="feedback-fieldset">
              <legend>How would you rate your experience? <span className="feedback-optional">Optional</span></legend>
              <div className="feedback-rating">
                {[1, 2, 3, 4, 5].map((value) => (
                  <label className="feedback-star" key={value}>
                    <input
                      className="sr-only"
                      type="radio"
                      name="feedback-rating"
                      value={value}
                      checked={rating === value}
                      onChange={() => setRating(value)}
                      aria-label={`${value} out of 5`}
                    />
                    <Star aria-hidden="true" size={22} strokeWidth={1.6} />
                  </label>
                ))}
                {rating > 0 && (
                  <button className="feedback-rating-clear" type="button" onClick={() => setRating(0)}>
                    Clear rating
                  </button>
                )}
              </div>
            </fieldset>

            <div className="feedback-form-grid">
              <label className="feedback-field">
                <span>Your name <span className="feedback-optional">Optional</span></span>
                <input
                  type="text"
                  name="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  autoComplete="name"
                  placeholder="How should we address you?"
                />
              </label>
              <label className="feedback-field">
                <span>Email for a reply <span className="feedback-optional">Optional</span></span>
                <input
                  type="email"
                  name="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={254}
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>
            </div>

            <label className="feedback-field">
              <span>Your message</span>
              <textarea
                name="message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                required
                minLength={MESSAGE_MIN}
                maxLength={MESSAGE_MAX}
                rows={6}
                placeholder="Describe the issue, idea, or experience. The more detail, the easier it is for us to act on it."
                aria-describedby="feedback-message-help"
              />
              <span id="feedback-message-help" className="feedback-field-help">
                {messageLength < MESSAGE_MIN
                  ? `At least ${MESSAGE_MIN} characters (${messageLength}/${MESSAGE_MAX})`
                  : `${messageLength}/${MESSAGE_MAX} characters`}
              </span>
            </label>

            <label className="feedback-honeypot" aria-hidden="true">
              <span>Leave this field empty</span>
              <input
                type="text"
                name="website"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </label>

            {error && <p className="feedback-error" role="alert">{error}</p>}

            <div className="feedback-form-actions">
              <button className="feedback-submit-button" type="submit" disabled={!canSubmit}>
                {status === 'sending' ? <LoaderCircle className="feedback-spin" aria-hidden="true" size={16} /> : <Send aria-hidden="true" size={16} />}
                {status === 'sending' ? 'Sending feedback…' : 'Send feedback'}
              </button>
              <p>Your message goes only to the workspace administrators. It is never shown publicly.</p>
            </div>
          </form>
        )}
      </section>

      <section className="feedback-card feedback-faq" aria-labelledby="feedback-faq-title">
        <div className="feedback-card-heading">
          <span className="feedback-faq-mark"><HelpCircle aria-hidden="true" size={18} strokeWidth={1.8} /></span>
          <div>
            <h2 id="feedback-faq-title">Frequently asked questions</h2>
            <p>Quick answers about feedback, support, and how the workspace handles your message.</p>
          </div>
        </div>
        <div className="feedback-faq-list">
          {FEEDBACK_FAQS.map((faq) => (
            <details className="feedback-faq-item" key={faq.question}>
              <summary>
                <span>{faq.question}</span>
                <ChevronDown className="feedback-faq-chevron" aria-hidden="true" size={17} />
              </summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </section>
  )
}

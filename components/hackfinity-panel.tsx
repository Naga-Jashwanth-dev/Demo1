import { CalendarDays, Compass, ExternalLink, Lightbulb, Trophy, Users } from 'lucide-react'
import {
  HACKFINITY_DESCRIPTION,
  HACKFINITY_FEATURES,
  HACKFINITY_SECTORS,
  HACKFINITY_SITE_HOST,
  HACKFINITY_SITE_URL,
  HACKFINITY_TAGLINE,
} from '@/lib/hackfinity'

const featureIcons = [Compass, Lightbulb, CalendarDays, Users]

export function HackfinityPanel() {
  return (
    <section className="dashboard-option-panel hackfinity-panel" aria-labelledby="hackfinity-title">
      <div className="hackfinity-hero">
        <span className="hackfinity-mark"><Trophy aria-hidden="true" size={26} strokeWidth={1.8} /></span>
        <p className="agent-eyebrow">HACKFINITY · BY INFINITY CODERS</p>
        <h1 id="hackfinity-title">{HACKFINITY_TAGLINE}</h1>
        <p className="hackfinity-description">{HACKFINITY_DESCRIPTION}</p>
        <a className="hackfinity-visit" href={HACKFINITY_SITE_URL} target="_blank" rel="noopener noreferrer">
          <span>Visit {HACKFINITY_SITE_HOST}</span>
          <ExternalLink aria-hidden="true" size={15} />
        </a>
      </div>

      <div className="hackfinity-feature-grid">
        {HACKFINITY_FEATURES.map((feature, index) => {
          const Icon = featureIcons[index] ?? Compass
          return (
            <article className="hackfinity-feature" key={feature.title}>
              <span className="hackfinity-feature-icon"><Icon aria-hidden="true" size={18} strokeWidth={1.8} /></span>
              <h2>{feature.title}</h2>
              <p>{feature.description}</p>
            </article>
          )
        })}
      </div>

      <section className="hackfinity-sectors" aria-labelledby="hackfinity-sectors-title">
        <h2 id="hackfinity-sectors-title">Explore by sector</h2>
        <p>Every published event on HACKFINITY is grouped by sector, and each sector carries problem statements you can build from.</p>
        <ul>
          {HACKFINITY_SECTORS.map((sector) => <li key={sector}>{sector}</li>)}
        </ul>
      </section>

      <aside className="hackfinity-cta">
        <div>
          <p className="hackfinity-cta-label">OPEN HACKFINITY</p>
          <p className="hackfinity-cta-copy">Browse events, problem statements, and organizer submissions at <strong>{HACKFINITY_SITE_HOST}</strong>.</p>
        </div>
        <a className="hackfinity-cta-link" href={HACKFINITY_SITE_URL} target="_blank" rel="noopener noreferrer">
          Go to site <ExternalLink aria-hidden="true" size={14} />
        </a>
      </aside>
    </section>
  )
}

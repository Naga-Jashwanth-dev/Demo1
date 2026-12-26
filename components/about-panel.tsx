import {
  AppWindow,
  Briefcase,
  Check,
  Code2,
  Compass,
  ExternalLink,
  Eye,
  FileText,
  Globe2,
  GraduationCap,
  Image as ImageIcon,
  LayoutTemplate,
  Library,
  Lightbulb,
  MessageSquare,
  Palette,
  Rocket,
  Target,
  Trophy,
} from 'lucide-react'
import { AdministratorRoster } from '@/components/administrator-roster'
import { LegalPolicyLinks } from '@/components/legal-policy-page'
import {
  ABOUT_AUDIENCES,
  ABOUT_FEATURES,
  ABOUT_FEATURES_NOTE,
  ABOUT_INTRO,
  ABOUT_JOURNEY,
  ABOUT_MISSION,
  ABOUT_REASONS,
  ABOUT_SITE_HOST,
  ABOUT_SITE_URL,
  ABOUT_VISION,
  ABOUT_WHAT_IS,
} from '@/lib/about-infinity-coders'

const featureIcons = {
  chatbot: MessageSquare,
  portfolio: LayoutTemplate,
  resume: FileText,
  'app-builder': AppWindow,
  images: ImageIcon,
  library: Library,
  hackfinity: Trophy,
}

const audienceIcons = {
  students: GraduationCap,
  developers: Code2,
  'job-seekers': Briefcase,
  creators: Palette,
  entrepreneurs: Rocket,
  enthusiasts: Lightbulb,
}

export function AboutPanel() {
  return (
    <section className="dashboard-option-panel dashboard-about-panel" aria-labelledby="dashboard-option-title">
      <header className="about-hero">
        <span className="about-hero-mark"><Compass aria-hidden="true" size={24} strokeWidth={1.8} /></span>
        <p className="agent-eyebrow">INFINITY CODERS AI</p>
        <h1 id="dashboard-option-title">About Infinity Coders AI</h1>
        <p className="about-hero-lead">{ABOUT_INTRO}</p>
        <a className="about-site-link" href={ABOUT_SITE_URL} target="_blank" rel="noopener noreferrer">
          <Globe2 aria-hidden="true" size={15} />
          <span>{ABOUT_SITE_HOST}</span>
          <ExternalLink aria-hidden="true" size={14} />
        </a>
      </header>

      <section className="about-section" aria-labelledby="about-what-title">
        <h2 id="about-what-title">What is Infinity Coders AI?</h2>
        <p className="about-section-intro">{ABOUT_WHAT_IS}</p>
      </section>

      <section className="about-section" aria-labelledby="about-features-title">
        <h2 id="about-features-title">Main features of Infinity Coders AI</h2>
        <div className="about-feature-grid">
          {ABOUT_FEATURES.map((feature) => {
            const Icon = featureIcons[feature.key]
            return (
              <article className="about-feature" key={feature.key}>
                <span className="about-icon"><Icon aria-hidden="true" size={17} strokeWidth={1.8} /></span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            )
          })}
        </div>
        <p className="about-note">{ABOUT_FEATURES_NOTE}</p>
      </section>

      <section className="about-section" aria-labelledby="about-audience-title">
        <h2 id="about-audience-title">Who can use Infinity Coders AI?</h2>
        <ul className="about-audience-grid">
          {ABOUT_AUDIENCES.map((audience) => {
            const Icon = audienceIcons[audience.key]
            return (
              <li className="about-audience" key={audience.key}>
                <span className="about-icon"><Icon aria-hidden="true" size={16} strokeWidth={1.8} /></span>
                <div>
                  <strong>{audience.title}</strong>
                  <p>{audience.description}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="about-section" aria-labelledby="about-reasons-title">
        <h2 id="about-reasons-title">Why choose Infinity Coders AI?</h2>
        <ul className="about-reason-grid">
          {ABOUT_REASONS.map((reason) => (
            <li className="about-reason" key={reason.title}>
              <Check aria-hidden="true" size={15} strokeWidth={2.2} />
              <p><strong>{reason.title}</strong>{' — '}{reason.description}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="about-section" aria-labelledby="about-journey-title">
        <h2 id="about-journey-title">Example user journey</h2>
        <ol className="about-journey">
          {ABOUT_JOURNEY.map((step, index) => (
            <li className="about-journey-step" key={step.title}>
              <span className="about-journey-index" aria-hidden="true">{index + 1}</span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="about-purpose-grid">
        <section className="about-purpose" aria-labelledby="about-vision-title">
          <span className="about-icon"><Eye aria-hidden="true" size={17} strokeWidth={1.8} /></span>
          <h2 id="about-vision-title">Our vision</h2>
          <p>{ABOUT_VISION}</p>
        </section>
        <section className="about-purpose" aria-labelledby="about-mission-title">
          <span className="about-icon"><Target aria-hidden="true" size={17} strokeWidth={1.8} /></span>
          <h2 id="about-mission-title">Our mission</h2>
          <p>{ABOUT_MISSION}</p>
        </section>
      </div>

      <aside className="about-privacy-note" aria-labelledby="about-privacy-title">
        <h2 id="about-privacy-title">Your work stays yours</h2>
        <p>Saved work is tied to your account. Unpublished portfolios and private records are not posted publicly. Review any portfolio before publishing; published pages can be viewed by anyone with the link.</p>
      </aside>

      <div className="about-support">
        <AdministratorRoster />
        <LegalPolicyLinks className="agent-legal-links" />
      </div>
    </section>
  )
}

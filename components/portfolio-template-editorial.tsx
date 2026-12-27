import type { CSSProperties } from 'react'
import type { InferSelectModel } from 'drizzle-orm'
import type { portfolios } from '@/lib/db/schema'
import { PortfolioEditLauncher } from '@/components/portfolio-edit-launcher'
import { getPortfolioCertificateTypeLabel } from '@/lib/portfolio-certificates'
import { isCertificationResumeSection, getPortfolioCertifications, getPortfolioContactHref, normalizePortfolioProjectLink } from '@/lib/portfolio-edit'

type Portfolio = InferSelectModel<typeof portfolios>

export function PortfolioEditorialTemplate({ profile }: { profile: Portfolio }) {
  const entries = profile.highlights ?? []
  const contacts = entries.filter((item) => item.kind === 'contact' && item.title.trim() && item.evidence.trim())
  const experience = profile.experience.filter((item) => [item.role, item.company, item.dates, item.description].some((value) => value.trim()))
  const skills = profile.skills.map((skill) => skill.trim()).filter(Boolean)
  const education = profile.education.filter((item) => [item.degree, item.school, item.dates].some((value) => value.trim()))
  const highlights = entries.filter((item) => (!item.kind || item.kind === 'highlight') && (item.title.trim() || item.evidence.trim() || item.filePath))
  const certifications = getPortfolioCertifications(entries)
  const resumeSections = entries.filter((item) => item.kind === 'resume-section' && item.evidence.trim()
    && !(certifications.length > 0 && isCertificationResumeSection(item)))

  const portfolioStyle = { '--portfolio-accent': profile.themeColor } as CSSProperties

  return (
    <main className="portfolio-site" style={portfolioStyle}>
      <header className="portfolio-topbar">
        <a className="portfolio-brand" href="/">INFINITY CODERS <span>AI</span></a>
        <div className="portfolio-topbar-actions">
          <span className="portfolio-public"><i aria-hidden="true" /> CANDIDATE PORTFOLIO</span>
          {profile.ownerUserId && <PortfolioEditLauncher portfolioId={profile.id} />}
        </div>
      </header>

      <section className="portfolio-hero" aria-labelledby="portfolio-name">
        <div className="portfolio-hero-copy">
          <p className="portfolio-overline">A CAREER, TOLD WITH CLARITY</p>
          <h1 id="portfolio-name">{profile.name}</h1>
          <p className="portfolio-title">{profile.title}</p>
          {profile.location && <p className="portfolio-location">{profile.location}</p>}
          <p className="portfolio-summary">{profile.summary}</p>
          <div className="portfolio-stats" aria-label="Portfolio at a glance">
            <div><strong>{experience.length.toString().padStart(2, '0')}</strong><span>ROLES</span></div>
            <div><strong>{skills.length.toString().padStart(2, '0')}</strong><span>SKILLS</span></div>
            <div><strong>{education.length.toString().padStart(2, '0')}</strong><span>EDUCATION</span></div>
            {certifications.length > 0 && <div><strong>{certifications.length.toString().padStart(2, '0')}</strong><span>CERTIFICATIONS</span></div>}
          </div>
        </div>
        <div className="portfolio-portrait-wrap">
          <img className="portfolio-portrait" src={`/api/portfolio-photo/${profile.slug}`} alt={`${profile.name} portrait`} />
          <span className="portfolio-portrait-tag">CANDIDATE-OWNED PROFILE</span>
        </div>
      </section>

      {contacts.length > 0 && (
        <section className="portfolio-section" id="portfolio-contact" aria-labelledby="portfolio-contact-title">
          <div className="portfolio-section-heading"><p>CONTACT / 01</p><h2 id="portfolio-contact-title">Get in touch</h2></div>
          <div className="portfolio-section-body portfolio-contact-list">
            {contacts.map((contact, index) => {
              const href = getPortfolioContactHref(contact.title, contact.evidence)
              const isExternal = href?.startsWith('http://') || href?.startsWith('https://')
              return (
                <div className="portfolio-contact-item" key={`${contact.title}-${index}`}>
                  <span>{contact.title}</span>
                  {href
                    ? <a href={href} target={isExternal ? '_blank' : undefined} rel={isExternal ? 'noreferrer' : undefined}>{contact.evidence}</a>
                    : <p>{contact.evidence}</p>}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {experience.length > 0 && (
        <section className="portfolio-section" id="portfolio-experience" aria-labelledby="portfolio-experience-title">
          <div className="portfolio-section-heading"><p>01 / PROFESSIONAL JOURNEY</p><h2 id="portfolio-experience-title">Experience</h2></div>
          <div className="portfolio-section-body portfolio-experience-list">
            {experience.map((item, index) => (
              <article className="portfolio-experience" key={`${item.company}-${index}`}>
                <div className="portfolio-experience-heading"><div><h3>{item.role || item.company || item.dates}</h3>{item.role && item.company && <p>{item.company}</p>}</div>{item.dates && <span>{item.dates}</span>}</div>
                {item.description.trim() && <p className="portfolio-experience-description">{item.description}</p>}
              </article>
            ))}
          </div>
        </section>
      )}

      {highlights.length > 0 && (
        <section className="portfolio-section" aria-labelledby="portfolio-highlights-title">
          <div className="portfolio-section-heading"><p>02 / PROOF OF WORK</p><h2 id="portfolio-highlights-title">Selected highlights</h2></div>
          <div className="portfolio-section-body portfolio-highlights">
            {highlights.map((item, index) => {
              const link = normalizePortfolioProjectLink(item.link)
              const projectFileHref = item.projectId && item.filePath
                ? `/api/portfolio-project/${encodeURIComponent(profile.slug)}/${encodeURIComponent(item.projectId)}`
                : null
              return (
                <article className="portfolio-highlight" key={`${item.title}-${index}`}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <h3>
                      {link
                        ? <a className="portfolio-project-title-link" href={link} target="_blank" rel="noopener noreferrer">{item.title || 'Additional evidence'}</a>
                        : (item.title || 'Additional evidence')}
                    </h3>
                    {item.evidence.trim() && <p>{item.evidence}</p>}
                    {(link || projectFileHref) && (
                      <div className="portfolio-project-links">
                        {link && <a className="portfolio-project-link" href={link} target="_blank" rel="noopener noreferrer">Open project ↗</a>}
                        {projectFileHref && <a className="portfolio-project-link" href={projectFileHref} download>Download project files ↓</a>}
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {resumeSections.map((section, index) => (
        <section className="portfolio-section" key={`${section.title}-${index}`}>
          <div className="portfolio-section-heading"><p>RESUME SECTION / {String(index + 1).padStart(2, '0')}</p><h2>{section.title}</h2></div>
          <div className="portfolio-section-body portfolio-additional-content">
            {section.evidence.split('\n').map((entry) => entry.trim()).filter(Boolean).map((entry, entryIndex) => {
              const link = normalizePortfolioProjectLink(section.links?.[entryIndex])
              return (
                <p key={`${entryIndex}-${entry.slice(0, 24)}`}>
                  {link
                    ? <a className="portfolio-project-link" href={link} target="_blank" rel="noopener noreferrer">{entry} ↗</a>
                    : entry}
                </p>
              )
            })}
          </div>
        </section>
      ))}

      {skills.length > 0 && (
        <section className="portfolio-section" aria-labelledby="portfolio-skills-title">
          <div className="portfolio-section-heading"><p>03 / TOOLKIT</p><h2 id="portfolio-skills-title">Areas of focus</h2></div>
          <div className="portfolio-section-body portfolio-skills">{skills.map((skill) => <span key={skill}>{skill}</span>)}</div>
        </section>
      )}

      {education.length > 0 && (
        <section className="portfolio-section" aria-labelledby="portfolio-education-title">
          <div className="portfolio-section-heading"><p>04 / FOUNDATIONS</p><h2 id="portfolio-education-title">Education</h2></div>
          <div className="portfolio-section-body">
            {education.map((item, index) => (
              <article className="portfolio-education" key={`${item.school}-${index}`}>
                <div><h3>{item.degree || item.school || item.dates}</h3>{item.degree && item.school && <p>{item.school}</p>}</div>{item.dates && <span>{item.dates}</span>}
              </article>
            ))}
          </div>
        </section>
      )}

      {certifications.length > 0 && (
        <section className="portfolio-section" id="portfolio-certifications" aria-labelledby="portfolio-certifications-title">
          <div className="portfolio-section-heading"><p>05 / CREDENTIALS</p><h2 id="portfolio-certifications-title">Certifications</h2></div>
          <div className="portfolio-section-body portfolio-certifications">
            {certifications.map((item, index) => {
              const details = [item.issuer?.trim(), item.issueDate?.trim()].filter(Boolean).join(' · ')
              const hasDocument = Boolean(item.certificateId && item.filePath)
              const typeLabel = getPortfolioCertificateTypeLabel(item.fileType)
              const key = item.certificateId || `${item.title}-${index}`
              if (hasDocument) {
                return (
                  <a
                    className="portfolio-certification"
                    key={key}
                    href={`/api/portfolio-certificate/${encodeURIComponent(profile.slug)}/${encodeURIComponent(item.certificateId as string)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open certificate document for ${item.title || 'certification'} (${typeLabel})`}
                  >
                    <div className="portfolio-certification-copy">
                      <h3>{item.title || 'Certification'}</h3>
                      {details && <p>{details}</p>}
                      {item.fileName && <p className="portfolio-certification-filename">{item.fileName}</p>}
                    </div>
                    <span className="portfolio-certification-file">{typeLabel} · Open</span>
                  </a>
                )
              }
              return (
                <article className="portfolio-certification" key={key}>
                  <div className="portfolio-certification-copy">
                    <h3>{item.title || 'Certification'}</h3>
                    {details && <p>{details}</p>}
                  </div>
                  <span className="portfolio-certification-missing">Document not uploaded</span>
                </article>
              )
            })}
          </div>
        </section>
      )}

      <footer className="portfolio-footer">
        <div className="portfolio-footer-brand">
          <span>INFINITY CODERS <b>AI</b></span>
          <span className="portfolio-footer-tagline">Built around real work. Shared by choice.</span>
        </div>
        <div className="portfolio-footer-credit">
            <p>Developed by INFINITY CODERS</p>
            <ul>
              <li>MEDA NAGA JASHWANTH</li>
              <li>PUTLURU CHARITHA REDDY</li>
            </ul>
          </div>

      </footer>
    </main>
  )
}

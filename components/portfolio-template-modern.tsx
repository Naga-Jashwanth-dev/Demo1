'use client'

import { useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import type { InferSelectModel } from 'drizzle-orm'
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  FileCode,
  GitBranch,
  Globe,
  Layers,
  LayoutGrid,
  Mail,
  MapPin,
  Monitor,
  Moon,
  Phone,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Sun,
  Terminal,
} from 'lucide-react'
import type { portfolios } from '@/lib/db/schema'
import { PortfolioEditLauncher } from '@/components/portfolio-edit-launcher'
import { copyTextToClipboard } from '@/lib/copy-to-clipboard'
import { getPortfolioCertificateTypeLabel } from '@/lib/portfolio-certificates'
import { getPortfolioCertifications, getPortfolioContactHref, isCertificationResumeSection, normalizePortfolioProjectLink } from '@/lib/portfolio-edit'

type Portfolio = InferSelectModel<typeof portfolios>

type ProjectCard = {
  key: string
  title: string
  evidence: string
  category: string
  badge: string
  tags: string[]
  featured: boolean
  link: string | null
  fileHref: string | null
  fileName: string
}

type CertificationCard = {
  key: string
  title: string
  issuer: string
  issueDate: string
  category: string
  documentHref: string | null
  typeLabel: string
  fileName: string
}

type SkillCard = {
  name: string
  group: string
  Icon: typeof Code2
  description: string
}

const skillGroupRules: Array<{ group: string; Icon: typeof Code2; names: string[] }> = [
  {
    group: 'Languages',
    Icon: Code2,
    names: ['python', 'java', 'javascript', 'typescript', 'c', 'c++', 'c#', 'sql', 'html', 'css', 'php', 'go', 'golang', 'rust', 'kotlin', 'swift', 'r', 'matlab', 'ruby', 'scala', 'dart', 'bash', 'shell'],
  },
  {
    group: 'Programming',
    Icon: Terminal,
    names: ['c programming', 'data structures', 'algorithms', 'dsa', 'oop', 'oops', 'object oriented programming', 'object-oriented programming', 'competitive programming', 'problem solving', 'programming fundamentals'],
  },
  {
    group: 'Technologies',
    Icon: Layers,
    names: ['git & github', 'git', 'github', 'react', 'react native', 'next.js', 'nextjs', 'angular', 'vue', 'svelte', 'node.js', 'nodejs', 'express', 'django', 'flask', 'fastapi', 'spring', 'spring boot', 'tailwind', 'tailwind css', 'bootstrap', 'tensorflow', 'pytorch', 'keras', 'pandas', 'numpy', 'scikit-learn', 'opencv', 'langchain', 'flutter', 'jquery', 'redux', 'graphql', 'rest api', 'machine learning', 'deep learning', 'data analysis', 'data analytics', 'data science', 'nlp', 'natural language processing', 'computer vision', 'power bi', 'tableau', 'statistics', 'generative ai', 'llm', 'artificial intelligence', 'docker', 'kubernetes', 'linux', 'aws', 'azure', 'gcp', 'firebase', 'mysql', 'postgresql', 'mongodb', 'redis', 'vercel', 'jenkins', 'ci/cd', 'excel'],
  },
  {
    group: 'IDEs',
    Icon: FileCode,
    names: ['vscode', 'vs code', 'jupyter', 'jupyter notebook', 'google colab', 'colab', 'eclipse', 'pycharm', 'intellij', 'intellij idea', 'android studio', 'postman', 'figma', 'sublime text', 'codeblocks'],
  },
]

const skillIconOverrides: Record<string, typeof Code2> = {
  python: Code2,
  java: Code2,
  javascript: Code2,
  typescript: Code2,
  sql: Database,
  mysql: Database,
  postgresql: Database,
  mongodb: Database,
  html: LayoutGrid,
  css: Monitor,
  react: Layers,
  'next.js': Layers,
  'node.js': Layers,
  'git & github': GitBranch,
  git: GitBranch,
  github: GitBranch,
  vscode: FileCode,
  'vs code': FileCode,
  jupyter: BookOpen,
  'jupyter notebook': BookOpen,
  'c programming': Terminal,
  'machine learning': Cpu,
  'artificial intelligence': Cpu,
  'data science': Database,
  'data analysis': Database,
  figma: Monitor,
  postman: Globe,
}

const skillDescriptions: Record<string, string> = {
  python: 'Data science, AI capstones & MongoDB integration',
  java: 'Object-oriented application development',
  javascript: 'Interactive web logic & browser APIs',
  typescript: 'Typed JavaScript for scalable applications',
  sql: 'Relational database querying & record retrieval',
  mysql: 'Relational data modeling & SQL queries',
  postgresql: 'Relational data storage & query design',
  mongodb: 'Document database for flexible application data',
  html: 'Semantic web interfaces & application structure',
  css: 'Responsive layouts & visual styling',
  'c programming': 'Core procedural programming & problem solving',
  c: 'Core procedural programming & problem solving',
  'c++': 'Systems programming & competitive problem solving',
  dsa: 'Data structures, algorithms & problem solving',
  'data structures': 'Organizing & manipulating data efficiently',
  algorithms: 'Step-by-step problem-solving techniques',
  oop: 'Object-oriented design & software principles',
  react: 'Component-driven interfaces for modern web apps',
  'next.js': 'Full-stack React framework for production web apps',
  'node.js': 'Server-side JavaScript & API development',
  express: 'Lightweight web APIs & server routing',
  'tailwind css': 'Utility-first styling for fast UI builds',
  tailwind: 'Utility-first styling for fast UI builds',
  'git & github': 'Version control, branching & collaborative workflows',
  git: 'Version control, branching & collaborative workflows',
  github: 'Version control, branching & collaborative workflows',
  vscode: 'Primary code editor for web & Python development',
  'vs code': 'Primary code editor for web & Python development',
  jupyter: 'Interactive notebooks for AI & data analysis',
  'jupyter notebook': 'Interactive notebooks for AI & data analysis',
  'google colab': 'Cloud notebooks for experiments & model training',
  colab: 'Cloud notebooks for experiments & model training',
  'machine learning': 'Model training, evaluation & applied AI',
  'deep learning': 'Neural networks & applied deep learning',
  'data analysis': 'Cleaning, exploring & interpreting datasets',
  'data science': 'End-to-end data workflows & insights',
  'artificial intelligence': 'Applied AI concepts & intelligent systems',
  pandas: 'Data manipulation & analysis in Python',
  numpy: 'Numerical computing for data workflows',
  'power bi': 'Interactive dashboards & business reporting',
  tableau: 'Visual analytics & interactive dashboards',
  excel: 'Spreadsheet modeling & data organization',
  docker: 'Containerized development & deployment',
  kubernetes: 'Container orchestration & scaling',
  linux: 'Command-line workflows & server environments',
  aws: 'Cloud infrastructure & deployment services',
  azure: 'Cloud services & application hosting',
  firebase: 'Realtime backends & authentication services',
  figma: 'Interface design & prototyping',
  postman: 'API testing & request workflows',
  flutter: 'Cross-platform mobile app development',
  php: 'Server-side web application development',
  'rest api': 'Designing & consuming web APIs',
  graphql: 'Flexible query APIs for applications',
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function classifySkill(name: string): SkillCard {
  const normalized = name.trim().toLowerCase()
  const rule = skillGroupRules.find((item) => item.names.includes(normalized))
  const group = rule?.group ?? 'Technologies'
  const Icon = skillIconOverrides[normalized] ?? rule?.Icon ?? Cpu
  return {
    name,
    group,
    Icon,
    description: skillDescriptions[normalized] ?? 'Hands-on work from academic and project experience',
  }
}

function matchSkills(text: string, skills: string[]) {
  const haystack = text.toLowerCase()
  const matched: string[] = []
  for (const skill of skills) {
    const needle = skill.trim().toLowerCase()
    if (!needle || needle.length < 2) continue
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(needle)}([^a-z0-9]|$)`, 'i')
    if (pattern.test(haystack)) matched.push(skill)
    if (matched.length >= 6) break
  }
  return matched
}

function parseProjectEntry(raw: string) {
  const text = raw.trim()
  const split = text.match(/^(.{3,88}?)\s*(?:—|–|:|\s-\s)\s+(.+)$/)
  if (split) return { title: split[1].trim().replace(/[.,;]$/, ''), evidence: split[2].trim() }
  if (text.length <= 96) return { title: text, evidence: '' }
  return { title: `${text.slice(0, 90).trimEnd()}…`, evidence: text }
}

function getCertificationCategory(title: string) {
  if (/hackathon|hack\b|competition|contest|challenge|olympiad/i.test(title)) return 'Hackathons'
  if (/\bai\b|artificial intelligence|machine learning|data|analytics/i.test(title)) return 'AI & Data'
  if (/python|java|javascript|web|programming|software|development|code/i.test(title)) return 'Programming'
  return 'Certifications'
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'CV'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function getContactIcon(label: string, href: string | null) {
  if (href?.startsWith('mailto:')) return Mail
  if (href?.startsWith('tel:')) return Phone
  if (/linkedin|github|portfolio|website|twitter|behance|dribbble/i.test(label)) return Globe
  return ExternalLink
}

function findCgpa(profile: Portfolio) {
  const text = [
    profile.title,
    profile.summary,
    ...profile.skills,
    ...profile.experience.flatMap((item) => [item.role, item.company, item.description]),
    ...profile.education.flatMap((item) => [item.degree, item.school, item.dates]),
    ...(profile.highlights ?? []).filter((item) => item.kind !== 'resume-source').flatMap((item) => [item.title, item.evidence]),
  ].join('\n')
  const match = text.match(/(?:cgpa|gpa)\s*[:\-–]?\s*([0-9]+(?:\.[0-9]+)?)(?:\s*\/\s*([0-9]+(?:\.[0-9]+)?))?/i)
  if (!match) return null
  return {
    value: match[1],
    label: match[2] ? `CGPA / ${match[2]}` : 'CGPA',
  }
}

export function PortfolioModernTemplate({ profile }: { profile: Portfolio }) {
  const entries = profile.highlights ?? []
  const contacts = entries.filter((item) => item.kind === 'contact' && item.title.trim() && item.evidence.trim())
  const experience = profile.experience.filter((item) => [item.role, item.company, item.dates, item.description].some((value) => value.trim()))
  const skills = profile.skills.map((skill) => skill.trim()).filter(Boolean)
  const education = profile.education.filter((item) => [item.degree, item.school, item.dates].some((value) => value.trim()))
  const highlights = entries.filter((item) => (!item.kind || item.kind === 'highlight') && (item.title.trim() || item.evidence.trim() || item.filePath))
  const certifications = getPortfolioCertifications(entries)
  const resumeSections = entries.filter((item) => item.kind === 'resume-section' && item.evidence.trim()
    && !(certifications.length > 0 && isCertificationResumeSection(item)))

  const [dark, setDark] = useState(false)
  const [projectFilter, setProjectFilter] = useState('All')
  const [skillTab, setSkillTab] = useState('All')
  const [certFilter, setCertFilter] = useState('All')
  const [certQuery, setCertQuery] = useState('')
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(() => new Set())
  const [copiedKey, setCopiedKey] = useState('')
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactMessage, setContactMessage] = useState('')
  const [contactNotice, setContactNotice] = useState('')

  const projects = useMemo<ProjectCard[]>(() => {
    const items: ProjectCard[] = []
    highlights.forEach((item, index) => {
      const title = item.title.trim() || 'Highlight'
      const evidence = item.evidence.trim()
      items.push({
        key: `highlight-${index}`,
        title,
        evidence,
        category: 'Highlights',
        badge: index === 0 ? 'Featured Portfolio Project' : 'Project',
        tags: matchSkills(`${title} ${evidence}`, skills),
        featured: index === 0,
        link: normalizePortfolioProjectLink(item.link),
        fileHref: item.projectId && item.filePath
          ? `/api/portfolio-project/${encodeURIComponent(profile.slug)}/${encodeURIComponent(item.projectId)}`
          : null,
        fileName: item.fileName?.trim() ?? '',
      })
    })
    resumeSections.forEach((section) => {
      const lines = section.evidence.split('\n').map((line) => line.trim()).filter(Boolean)
      lines.forEach((line, lineIndex) => {
        const parsed = parseProjectEntry(line)
        items.push({
          key: `section-${section.title}-${lineIndex}`,
          title: parsed.title,
          evidence: parsed.evidence,
          category: section.title.trim(),
          badge: section.title.trim(),
          tags: matchSkills(`${parsed.title} ${parsed.evidence}`, skills),
          featured: false,
          link: normalizePortfolioProjectLink(section.links?.[lineIndex]),
          fileHref: null,
          fileName: '',
        })
      })
    })
    return items
  }, [highlights, resumeSections, skills, profile.slug])

  const projectCategories = useMemo(() => {
    const unique = Array.from(new Set(projects.map((project) => project.category)))
    return ['All', ...unique.slice(0, 5)]
  }, [projects])

  const filteredProjects = useMemo(() => (
    projectFilter === 'All' ? projects : projects.filter((project) => project.category === projectFilter)
  ), [projects, projectFilter])

  const featuredProject = filteredProjects[0]
  const remainingProjects = filteredProjects.slice(1)

  const skillCards = useMemo<SkillCard[]>(() => skills.map(classifySkill), [skills])
  const skillTabs = useMemo(() => {
    const present = skillGroupRules.map((rule) => rule.group).filter((group) => skillCards.some((card) => card.group === group))
    return ['All', ...present]
  }, [skillCards])
  const filteredSkills = useMemo(() => (
    skillTab === 'All' ? skillCards : skillCards.filter((card) => card.group === skillTab)
  ), [skillCards, skillTab])

  const certificationCards = useMemo<CertificationCard[]>(() => certifications.map((item, index) => {
    const hasDocument = Boolean(item.certificateId && item.filePath)
    return {
      key: item.certificateId || `cert-${index}`,
      title: item.title.trim() || 'Certification',
      issuer: item.issuer?.trim() ?? '',
      issueDate: item.issueDate?.trim() ?? '',
      category: getCertificationCategory(item.title),
      documentHref: hasDocument
        ? `/api/portfolio-certificate/${encodeURIComponent(profile.slug)}/${encodeURIComponent(item.certificateId as string)}`
        : null,
      typeLabel: getPortfolioCertificateTypeLabel(item.fileType),
      fileName: item.fileName?.trim() ?? '',
    }
  }), [certifications, profile.slug])

  const certCategories = useMemo(() => {
    const unique = Array.from(new Set(certificationCards.map((card) => card.category)))
    return ['All', ...unique]
  }, [certificationCards])

  const filteredCertifications = useMemo(() => {
    const query = certQuery.trim().toLowerCase()
    return certificationCards.filter((card) => {
      if (certFilter !== 'All' && card.category !== certFilter) return false
      if (!query) return true
      return `${card.title} ${card.issuer} ${card.issueDate} ${card.category}`.toLowerCase().includes(query)
    })
  }, [certificationCards, certFilter, certQuery])

  const contactItems = contacts.map((contact, index) => {
    const href = getPortfolioContactHref(contact.title, contact.evidence)
    return {
      key: `${contact.title}-${index}`,
      label: contact.title.trim(),
      value: contact.evidence.trim(),
      href,
      Icon: getContactIcon(contact.title, href),
    }
  })
  const emailContact = contactItems.find((item) => item.href?.startsWith('mailto:'))
  const phoneContact = contactItems.find((item) => item.href?.startsWith('tel:'))
  const linkedinContact = contactItems.find((item) => /linkedin/i.test(`${item.label} ${item.value}`) && item.href)
  const profileLink = linkedinContact ?? contactItems.find((item) => item.href?.startsWith('http'))
  const quickContacts = [emailContact, phoneContact].filter((item) => item !== undefined)
  const primaryEducation = education[0]
  const statusLine = primaryEducation
    ? [primaryEducation.degree.trim(), primaryEducation.dates.trim()].filter(Boolean).join(' • ')
    : profile.title
  const cgpa = findCgpa(profile)
  const year = new Date().getFullYear()

  const style = { '--go-accent': profile.themeColor } as CSSProperties

  function toggleProject(key: string) {
    setExpandedProjects((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function copyContact(key: string, value: string) {
    const copied = await copyTextToClipboard(value)
    if (!copied) return
    setCopiedKey(key)
    window.setTimeout(() => setCopiedKey((current) => (current === key ? '' : current)), 1600)
  }

  function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!emailContact?.href) {
      setContactNotice('This profile lists no email address yet. Use one of the contact details instead.')
      return
    }
    const senderName = contactName.trim() || 'Portfolio visitor'
    const subject = encodeURIComponent(`Portfolio enquiry from ${senderName}`)
    const body = encodeURIComponent([
      contactMessage.trim(),
      '',
      senderName,
      contactEmail.trim(),
    ].join('\n').trim())
    window.location.href = `${emailContact.href}?subject=${subject}&body=${body}`
    setContactNotice('Opening your email app with this message ready to send.')
  }

  return (
    <main className={`go-site${dark ? ' go-dark' : ''}`} style={style}>
      <header className="go-header">
        <div className="go-header-inner">
          <a className="go-brand" href="#about">
            <span className="go-avatar" aria-hidden="true">{getInitials(profile.name)}</span>
            <span className="go-brand-name">{profile.name}</span>
          </a>
          <nav className="go-nav" aria-label="Portfolio sections">
            <a href="#about">About</a>
            {skillCards.length > 0 && <a href="#skills">Skills</a>}
            <a href="#projects">Projects</a>
            {certificationCards.length > 0 && <a href="#credentials">Certifications</a>}
            {education.length > 0 && <a href="#education">Education</a>}
            <a href="#contact">Contact</a>
          </nav>
          <div className="go-header-actions">
            {profile.ownerUserId && <PortfolioEditLauncher portfolioId={profile.id} />}
            <button
              type="button"
              className="go-icon-btn"
              onClick={() => setDark((current) => !current)}
              aria-pressed={dark}
              aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {dark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            </button>
            <button type="button" className="go-print-btn" onClick={() => window.print()}>
              <Printer size={15} aria-hidden="true" /> Print
            </button>
          </div>
        </div>
      </header>

      <div className="go-shell">
        <section className="go-hero" id="about" aria-labelledby="go-name">
          <div className="go-hero-copy">
            {statusLine && (
              <p className="go-status">
                <span className="go-status-dot" aria-hidden="true" />
                {statusLine}
              </p>
            )}
            <h1 className="go-name" id="go-name">{profile.name}</h1>
            <p className="go-role">{profile.title}</p>
            {profile.location && (
              <p className="go-location"><MapPin size={13} aria-hidden="true" /> {profile.location}</p>
            )}
            <p className="go-summary">{profile.summary}</p>
            <div className="go-cta-row">
              <a className="go-btn go-btn-primary" href="#projects">
                <LayoutGrid size={15} aria-hidden="true" /> Explore Projects
              </a>
              <a className="go-btn go-btn-ghost" href="#contact">
                <Mail size={15} aria-hidden="true" /> Get in Touch
              </a>
              {profileLink?.href && (
                <a className="go-btn go-btn-soft" href={profileLink.href} target="_blank" rel="noreferrer">
                  <Globe size={15} aria-hidden="true" /> {linkedinContact ? 'LinkedIn' : (profileLink.label || 'Website')}
                </a>
              )}
            </div>
            {quickContacts.length > 0 && (
              <div className="go-quick-contacts">
                {quickContacts.map((item) => (
                  <div className="go-quick-chip" key={item.key}>
                    <item.Icon size={14} aria-hidden="true" />
                    <a href={item.href ?? undefined}>{item.value}</a>
                    <button
                      type="button"
                      className="go-copy-btn"
                      onClick={() => void copyContact(item.key, item.value)}
                      aria-label={`Copy ${item.label}`}
                    >
                      {copiedKey === item.key
                        ? <Check size={13} aria-hidden="true" />
                        : <Copy size={13} aria-hidden="true" />}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="go-portrait-card">
            <img className="go-portrait" src={`/api/portfolio-photo/${profile.slug}`} alt={`${profile.name} portrait`} />
            <div className="go-portrait-stats" aria-label="Portfolio at a glance">
              <div className="go-portrait-stat">
                <strong>{cgpa ? cgpa.value : String(education.length).padStart(2, '0')}</strong>
                <span>{cgpa ? cgpa.label : 'Education'}</span>
              </div>
              <div className="go-portrait-stat">
                <strong>{String(projects.length).padStart(2, '0')}</strong>
                <span>Projects</span>
              </div>
              <div className="go-portrait-stat">
                <strong>{String(certificationCards.length).padStart(2, '0')}</strong>
                <span>Credentials</span>
              </div>
            </div>
          </div>
        </section>

        {skillCards.length > 0 && (
          <section className="go-section" id="skills" aria-labelledby="go-skills-title">
            <div className="go-section-head">
              <div>
                <p className="go-eyebrow">Technical Toolkit</p>
                <h2 id="go-skills-title">Skills &amp; Technologies</h2>
              </div>
              {skillTabs.length > 1 && (
                <div className="go-filters" role="group" aria-label="Filter skills">
                  {skillTabs.map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      className="go-filter"
                      aria-pressed={skillTab === tab}
                      onClick={() => setSkillTab(tab)}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="go-skill-grid">
              {filteredSkills.map((card) => (
                <article className="go-card go-skill-card" key={card.name}>
                  <div className="go-skill-top">
                    <span className="go-skill-icon" aria-hidden="true"><card.Icon size={16} /></span>
                    <span className="go-skill-group">{card.group}</span>
                  </div>
                  <h3>{card.name}</h3>
                  <p>{card.description}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="go-section" id="projects" aria-labelledby="go-projects-title">
          <div className="go-section-head">
            <div>
              <p className="go-eyebrow">Work &amp; Capstones</p>
              <h2 id="go-projects-title">Projects</h2>
            </div>
            {projectCategories.length > 1 && (
              <div className="go-filters" role="group" aria-label="Filter projects">
                {projectCategories.map((category) => {
                  const count = category === 'All' ? projects.length : projects.filter((project) => project.category === category).length
                  return (
                    <button
                      key={category}
                      type="button"
                      className="go-filter"
                      aria-pressed={projectFilter === category}
                      onClick={() => setProjectFilter(category)}
                    >
                      {category} ({count})
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {featuredProject ? (
            <>
              <article className="go-card go-project-featured">
                <div className="go-project-top">
                  <span className="go-featured-badge">
                    <ShieldCheck size={14} aria-hidden="true" />
                    {featuredProject.badge}
                  </span>
                  <div className="go-project-actions">
                    {featuredProject.link && (
                      <a className="go-project-link" href={featuredProject.link} target="_blank" rel="noopener noreferrer">
                        Visit project <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                    {featuredProject.fileHref && (
                      <a className="go-project-link" href={featuredProject.fileHref} download>
                        Download files <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                    <button
                      type="button"
                      className="go-overview-btn"
                      aria-expanded={expandedProjects.has(featuredProject.key)}
                      onClick={() => toggleProject(featuredProject.key)}
                    >
                      {expandedProjects.has(featuredProject.key) ? 'Hide Overview' : 'Full Overview'}
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <h3>
                  {featuredProject.link
                    ? (
                      <a className="go-project-title-link" href={featuredProject.link} target="_blank" rel="noopener noreferrer">
                        {featuredProject.title}
                      </a>
                    )
                    : featuredProject.title}
                </h3>
                {featuredProject.evidence && <p className="go-featured-desc">{featuredProject.evidence}</p>}
                {featuredProject.tags.length > 0 && (
                  <div className="go-feature-grid">
                    {featuredProject.tags.slice(0, 4).map((tag) => {
                      const card = classifySkill(tag)
                      return (
                        <div className="go-feature" key={tag}>
                          <card.Icon size={17} aria-hidden="true" />
                          <h4>{card.name}</h4>
                          <p>{card.description}</p>
                        </div>
                      )
                    })}
                  </div>
                )}
                {expandedProjects.has(featuredProject.key) && (
                  <div className="go-project-details">
                    <span className="go-tag">{featuredProject.category}</span>
                    {featuredProject.tags.map((tag) => <span className="go-tag" key={tag}>{tag}</span>)}
                  </div>
                )}
              </article>

              {remainingProjects.length > 0 && (
                <div className="go-project-grid">
                  {remainingProjects.map((project) => {
                    const expanded = expandedProjects.has(project.key)
                    return (
                      <article className={`go-card go-project-card${expanded ? ' is-expanded' : ''}`} key={project.key}>
                        <span className="go-project-chip">{project.category}</span>
                        <h3>
                          {project.link
                            ? (
                              <a className="go-project-title-link" href={project.link} target="_blank" rel="noopener noreferrer">
                                {project.title}
                              </a>
                            )
                            : project.title}
                        </h3>
                        {project.evidence && <p>{project.evidence}</p>}
                        {project.tags.length > 0 && (
                          <div className="go-tags">
                            {project.tags.slice(0, 5).map((tag) => <span key={tag}>{tag}</span>)}
                          </div>
                        )}
                        {(project.link || project.fileHref || project.evidence) && (
                          <div className="go-project-card-actions">
                            {project.link && (
                              <a className="go-project-link" href={project.link} target="_blank" rel="noopener noreferrer">
                                Visit project <ExternalLink size={13} aria-hidden="true" />
                              </a>
                            )}
                            {project.fileHref && (
                              <a className="go-project-link" href={project.fileHref} download>
                                Download files <ExternalLink size={13} aria-hidden="true" />
                              </a>
                            )}
                            {project.evidence && (
                              <button
                                type="button"
                                className="go-details-btn"
                                aria-expanded={expanded}
                                onClick={() => toggleProject(project.key)}
                              >
                                {expanded ? 'Show Less' : 'View Details'}
                                <ArrowUpRight size={13} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </>
          ) : (
            <p className="go-empty">Projects and highlights from the resume will appear here.</p>
          )}
        </section>

        {experience.length > 0 && (
          <section className="go-section" id="experience" aria-labelledby="go-experience-title">
            <div className="go-section-head">
              <div>
                <p className="go-eyebrow">Professional Journey</p>
                <h2 id="go-experience-title">Experience</h2>
              </div>
            </div>
            <div className="go-exp-list">
              {experience.map((item, index) => (
                <article className="go-card go-exp-card" key={`${item.company}-${index}`}>
                  <div className="go-exp-head">
                    <div>
                      <h3>{item.role || item.company || item.dates}</h3>
                      {item.role && item.company && <p className="go-exp-company">{item.company}</p>}
                    </div>
                    {item.dates && <span className="go-date-pill">{item.dates}</span>}
                  </div>
                  {item.description.trim() && <p className="go-exp-body">{item.description}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        {certificationCards.length > 0 && (
          <section className="go-section" id="credentials" aria-labelledby="go-credentials-title">
            <div className="go-section-head">
              <div>
                <p className="go-eyebrow">Credentials &amp; Events</p>
                <h2 id="go-credentials-title">Certifications &amp; Hackathons</h2>
              </div>
              <div className="go-cert-toolbar">
                <label className="go-search">
                  <Search size={15} aria-hidden="true" />
                  <span className="sr-only">Filter credentials</span>
                  <input
                    type="search"
                    value={certQuery}
                    placeholder="Filter credentials..."
                    onChange={(event) => setCertQuery(event.target.value)}
                  />
                </label>
                <div className="go-filters" role="group" aria-label="Filter credentials">
                  {certCategories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      className="go-filter"
                      aria-pressed={certFilter === category}
                      onClick={() => setCertFilter(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {filteredCertifications.length > 0 ? (
              <div className="go-cert-grid">
                {filteredCertifications.map((card) => {
                  const details = [card.issuer, card.issueDate].filter(Boolean).join(' · ')
                  const body = (
                    <>
                      <div className="go-cert-top">
                        <span className="go-cert-chip">{card.category}</span>
                        <Award size={17} aria-hidden="true" className="go-cert-award" />
                      </div>
                      <h3>{card.title}</h3>
                      {details && <p>{details}</p>}
                      <span className={`go-cert-link${card.documentHref ? '' : ' go-cert-missing'}`}>
                        {card.documentHref ? `Open ${card.typeLabel} document` : 'Document not uploaded'}
                      </span>
                    </>
                  )
                  return card.documentHref ? (
                    <a
                      className="go-card go-cert-card go-cert-open"
                      key={card.key}
                      href={card.documentHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open certificate document for ${card.title} (${card.typeLabel})`}
                    >
                      {body}
                    </a>
                  ) : (
                    <article className="go-card go-cert-card" key={card.key}>{body}</article>
                  )
                })}
              </div>
            ) : (
              <p className="go-empty">No credentials match that search.</p>
            )}
          </section>
        )}

        {education.length > 0 && (
          <section className="go-section" id="education" aria-labelledby="go-education-title">
            <div className="go-section-head">
              <div>
                <p className="go-eyebrow">Academic Background</p>
                <h2 id="go-education-title">Education</h2>
              </div>
            </div>
            <ol className="go-timeline">
              {education.map((item, index) => (
                <li className="go-timeline-item" key={`${item.school}-${index}`}>
                  <article className="go-card go-edu-card">
                    <div className="go-edu-head">
                      <h3>{item.degree || item.school || item.dates}</h3>
                      {item.dates && <span className="go-date-pill">{item.dates}</span>}
                    </div>
                    {item.degree && item.school && <p>{item.school}</p>}
                  </article>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="go-section" id="contact" aria-labelledby="go-contact-title">
          <div className="go-contact-card">
            <div className="go-contact-copy">
              <p className="go-eyebrow">Connect</p>
              <h2 id="go-contact-title">Get in Touch</h2>
              <p className="go-contact-intro">Open to internships, collaborations, and opportunities that fit this background.</p>
              {contactItems.length > 0 && (
                <ul className="go-contact-list">
                  {contactItems.map((item) => {
                    const content = (
                      <>
                        <item.Icon size={16} aria-hidden="true" />
                        <span className="go-contact-text">
                          <small>{item.label}</small>
                          <span>{item.value}</span>
                        </span>
                      </>
                    )
                    return (
                      <li key={item.key}>
                        {item.href ? (
                          <a
                            className="go-contact-row"
                            href={item.href}
                            target={item.href.startsWith('http') ? '_blank' : undefined}
                            rel={item.href.startsWith('http') ? 'noreferrer' : undefined}
                          >
                            {content}
                          </a>
                        ) : (
                          <div className="go-contact-row">{content}</div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            {emailContact?.href && (
              <form className="go-form" onSubmit={handleContactSubmit} noValidate>
                <div className="go-form-row">
                  <label>
                    <span>Your Name</span>
                    <input value={contactName} maxLength={100} onChange={(event) => setContactName(event.target.value)} placeholder="Recruiter / Collaborator Name" autoComplete="name" />
                  </label>
                  <label>
                    <span>Your Email</span>
                    <input type="email" value={contactEmail} maxLength={254} onChange={(event) => setContactEmail(event.target.value)} placeholder="name@company.com" autoComplete="email" />
                  </label>
                </div>
                <label>
                  <span>Message</span>
                  <textarea rows={4} value={contactMessage} maxLength={1200} onChange={(event) => setContactMessage(event.target.value)} placeholder="Write a note about an internship, hackathon, or project..." />
                </label>
                <button className="go-send" type="submit">
                  <Send size={15} aria-hidden="true" /> Compose Email
                </button>
                {contactNotice && <p className="go-form-notice" role="status">{contactNotice}</p>}
              </form>
            )}
          </div>
        </section>

        <footer className="go-footer">
          <p className="go-copyright">© {year} {profile.name}. Built from academic &amp; project portfolio records.</p>
          <div className="go-footer-credit">
            <p>Developed by INFINITY CODERS</p>
            <ul>
              <li>MEDA NAGA JASHWANTH</li>
              <li>PUTLURU CHARITHA REDDY</li>
            </ul>
          </div>
        </footer>
      </div>
    </main>
  )
}

'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import type { InferSelectModel } from 'drizzle-orm'
import {
  ArrowDown,
  Award,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Pause,
  Phone,
  Play,
  Printer,
  Search,
  Send,
  Wrench,
} from 'lucide-react'
import type { portfolios } from '@/lib/db/schema'
import { PortfolioEditLauncher } from '@/components/portfolio-edit-launcher'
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
}

const skillGroupRules: Array<{ group: string; Icon: typeof Code2; names: string[] }> = [
  {
    group: 'Languages',
    Icon: Code2,
    names: ['python', 'java', 'javascript', 'typescript', 'c', 'c++', 'c#', 'sql', 'html', 'css', 'php', 'go', 'golang', 'rust', 'kotlin', 'swift', 'r', 'matlab', 'ruby', 'scala', 'dart', 'bash', 'shell'],
  },
  {
    group: 'Frameworks',
    Icon: Layers,
    names: ['react', 'react native', 'next.js', 'nextjs', 'angular', 'vue', 'svelte', 'node.js', 'nodejs', 'express', 'django', 'flask', 'fastapi', 'spring', 'spring boot', 'tailwind', 'tailwind css', 'bootstrap', 'tensorflow', 'pytorch', 'keras', 'pandas', 'numpy', 'scikit-learn', 'opencv', 'langchain', 'flutter', 'jquery', 'redux', 'graphql'],
  },
  {
    group: 'Data & AI',
    Icon: Database,
    names: ['machine learning', 'deep learning', 'data analysis', 'data science', 'data analytics', 'nlp', 'natural language processing', 'computer vision', 'power bi', 'tableau', 'statistics', 'generative ai', 'llm', 'artificial intelligence'],
  },
  {
    group: 'Tools & Platforms',
    Icon: Wrench,
    names: ['git', 'github', 'docker', 'kubernetes', 'linux', 'aws', 'azure', 'gcp', 'firebase', 'mysql', 'postgresql', 'mongodb', 'redis', 'vscode', 'vs code', 'jupyter', 'postman', 'figma', 'vercel', 'jenkins', 'ci/cd', 'excel'],
  },
]

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function classifySkill(name: string): SkillCard {
  const normalized = name.trim().toLowerCase()
  for (const rule of skillGroupRules) {
    if (rule.names.includes(normalized)) return { name, group: rule.group, Icon: rule.Icon }
  }
  return { name, group: 'Technologies', Icon: Cpu }
}

function matchSkills(text: string, skills: string[]) {
  const haystack = text.toLowerCase()
  const matched: string[] = []
  for (const skill of skills) {
    const needle = skill.trim().toLowerCase()
    if (!needle || needle.length < 2) continue
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(needle)}([^a-z0-9]|$)`, 'i')
    if (pattern.test(haystack)) matched.push(skill)
    if (matched.length >= 4) break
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

function parseHexColor(value: string): [number, number, number] {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(value)
  if (!match) return [123, 108, 255]
  return [Number.parseInt(match[1], 16), Number.parseInt(match[2], 16), Number.parseInt(match[3], 16)]
}

function NeuralCoreCanvas({ playing, accentColor, className }: { playing: boolean; accentColor: string; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const [accentRed, accentGreen, accentBlue] = parseHexColor(accentColor)
    const accent = (alpha: number) => `rgba(${accentRed}, ${accentGreen}, ${accentBlue}, ${alpha})`
    const accentBright = (alpha: number) => `rgba(${Math.round(accentRed + (255 - accentRed) * 0.4)}, ${Math.round(accentGreen + (255 - accentGreen) * 0.4)}, ${Math.round(accentBlue + (255 - accentBlue) * 0.4)}, ${alpha})`

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const frequency = 2
    const t = (1 + Math.sqrt(5)) / 2
    const baseVertices: Array<[number, number, number]> = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
      [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
    ].map(([x, y, z]) => {
      const length = Math.hypot(x, y, z)
      return [x / length, y / length, z / length] as [number, number, number]
    })
    const baseFaces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ]
    const vertices: Array<[number, number, number]> = []
    const vertexIndex = new Map<string, number>()
    const edges: Array<[number, number]> = []
    const edgeKeys = new Set<string>()
    const addVertex = (x: number, y: number, z: number) => {
      const length = Math.hypot(x, y, z) || 1
      const point: [number, number, number] = [x / length, y / length, z / length]
      const key = `${point[0].toFixed(3)},${point[1].toFixed(3)},${point[2].toFixed(3)}`
      const existing = vertexIndex.get(key)
      if (existing !== undefined) return existing
      vertices.push(point)
      vertexIndex.set(key, vertices.length - 1)
      return vertices.length - 1
    }
    const addEdge = (a: number, b: number) => {
      const key = a < b ? `${a}-${b}` : `${b}-${a}`
      if (edgeKeys.has(key)) return
      edgeKeys.add(key)
      edges.push([a, b])
    }
    for (const [a, b, c] of baseFaces) {
      const rows: number[][] = []
      for (let i = 0; i <= frequency; i += 1) {
        const row: number[] = []
        for (let j = 0; j <= frequency - i; j += 1) {
          const k = frequency - i - j
          row.push(addVertex(
            baseVertices[a][0] * i + baseVertices[b][0] * j + baseVertices[c][0] * k,
            baseVertices[a][1] * i + baseVertices[b][1] * j + baseVertices[c][1] * k,
            baseVertices[a][2] * i + baseVertices[b][2] * j + baseVertices[c][2] * k,
          ))
        }
        rows.push(row)
      }
      for (let i = 0; i <= frequency; i += 1) {
        for (let j = 0; j < rows[i].length; j += 1) {
          if (j + 1 < rows[i].length) addEdge(rows[i][j], rows[i][j + 1])
          if (i + 1 <= frequency && j < rows[i + 1].length) addEdge(rows[i][j], rows[i + 1][j])
        }
      }
    }
    const coreBase: Array<[number, number, number]> = [
      [1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1],
    ].map(([x, y, z]) => {
      const length = Math.hypot(x, y, z)
      return [x / length, y / length, z / length] as [number, number, number]
    })
    const coreEdges: Array<[number, number]> = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]

    const rotatePoint = (point: [number, number, number], angleX: number, angleY: number): [number, number, number] => {
      const cosY = Math.cos(angleY)
      const sinY = Math.sin(angleY)
      const x1 = point[0] * cosY + point[2] * sinY
      const z1 = -point[0] * sinY + point[2] * cosY
      const cosX = Math.cos(angleX)
      const sinX = Math.sin(angleX)
      return [x1, point[1] * cosX - z1 * sinX, point[1] * sinX + z1 * cosX]
    }

    let cssWidth = 0
    let cssHeight = 0
    let animationFrame = 0
    let lastTimestamp = 0
    let elapsed = 0
    let isVisible = true
    let lastRotation = 0
    let lastCoreRotation = 0

    const draw = (rotation: number, coreRotation: number) => {
      if (cssWidth === 0 || cssHeight === 0) return
      const centerX = cssWidth / 2
      const centerY = cssHeight / 2
      const radius = Math.min(cssWidth, cssHeight) * 0.36
      context.clearRect(0, 0, cssWidth, cssHeight)

      const glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 1.25)
      glow.addColorStop(0, accent(0.22))
      glow.addColorStop(0.45, accent(0.08))
      glow.addColorStop(1, 'rgba(5, 6, 13, 0)')
      context.fillStyle = glow
      context.fillRect(0, 0, cssWidth, cssHeight)

      context.lineWidth = Math.max(0.7, radius * 0.006)
      for (let ring = 0; ring < 2; ring += 1) {
        context.beginPath()
        context.ellipse(
          centerX,
          centerY,
          radius * (1.22 + ring * 0.16),
          radius * (0.42 + ring * 0.08),
          rotation * (0.9 + ring * 0.35) + ring * 0.6,
          0,
          Math.PI * 2,
        )
        context.strokeStyle = accent(0.34 - ring * 0.1)
        context.stroke()
      }

      const projected = vertices.map((vertex) => {
        const rotated = rotatePoint(vertex, 0.34 + Math.sin(rotation * 0.6) * 0.16, rotation)
        const depth = rotated[2]
        const scale = radius * (0.86 + depth * 0.14)
        return {
          x: centerX + rotated[0] * scale,
          y: centerY + rotated[1] * scale,
          depth,
        }
      })

      for (const [a, b] of edges) {
        const first = projected[a]
        const second = projected[b]
        const depth = (first.depth + second.depth) / 2
        const alpha = 0.16 + ((depth + 1) / 2) * 0.5
        context.beginPath()
        context.moveTo(first.x, first.y)
        context.lineTo(second.x, second.y)
        context.strokeStyle = accent(alpha)
        context.stroke()
      }

      for (const point of projected) {
        if (point.depth < -0.1) continue
        context.beginPath()
        context.arc(point.x, point.y, Math.max(1, radius * 0.012), 0, Math.PI * 2)
        context.fillStyle = accentBright(0.35 + ((point.depth + 1) / 2) * 0.45)
        context.fill()
      }

      const coreRadius = radius * 0.4
      const coreProjected = coreBase.map((vertex) => {
        const rotated = rotatePoint(vertex, coreRotation * 0.8 + 0.5, -coreRotation * 1.25)
        return {
          x: centerX + rotated[0] * coreRadius,
          y: centerY + rotated[1] * coreRadius,
          depth: rotated[2],
        }
      })
      const pulse = 0.72 + Math.sin(elapsed * 0.0016) * 0.2
      context.lineWidth = Math.max(1, radius * 0.011)
      for (const [a, b] of coreEdges) {
        const first = coreProjected[a]
        const second = coreProjected[b]
        context.beginPath()
        context.moveTo(first.x, first.y)
        context.lineTo(second.x, second.y)
        context.strokeStyle = accentBright(pulse)
        context.stroke()
      }
      const coreGlow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 0.34)
      coreGlow.addColorStop(0, accentBright(0.34 * pulse))
      coreGlow.addColorStop(1, accentBright(0))
      context.fillStyle = coreGlow
      context.beginPath()
      context.arc(centerX, centerY, radius * 0.34, 0, Math.PI * 2)
      context.fill()
    }

    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      cssWidth = Math.max(1, bounds.width)
      cssHeight = Math.max(1, bounds.height)
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(cssWidth * ratio)
      canvas.height = Math.round(cssHeight * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      draw(lastRotation, lastCoreRotation)
    }

    const step = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp
      const delta = Math.min(timestamp - lastTimestamp, 48)
      lastTimestamp = timestamp
      elapsed += delta
      lastRotation = elapsed * 0.00021
      lastCoreRotation = elapsed * 0.00034
      draw(lastRotation, lastCoreRotation)
      animationFrame = window.requestAnimationFrame(step)
    }

    const shouldAnimate = playing && !reducedMotion && isVisible
    const start = () => {
      if (animationFrame || !shouldAnimate) return
      lastTimestamp = 0
      animationFrame = window.requestAnimationFrame(step)
    }
    const stop = () => {
      if (!animationFrame) return
      window.cancelAnimationFrame(animationFrame)
      animationFrame = 0
    }

    // Older Safari and embedded WebViews ship without these observers; fall back to a static frame.
    const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
    resizeObserver?.observe(canvas)
    const intersectionObserver = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting)
          if (isVisible && playing && !reducedMotion) start()
          else stop()
        })
      : null
    intersectionObserver?.observe(canvas)
    if (!resizeObserver) window.addEventListener('resize', resize)

    resize()
    if (shouldAnimate) start()
    else {
      lastRotation = 0.6
      lastCoreRotation = 0.3
      draw(lastRotation, lastCoreRotation)
    }

    return () => {
      stop()
      if (!resizeObserver) window.removeEventListener('resize', resize)
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
    }
  }, [accentColor, playing])

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />
}

export function PortfolioNeuralCoreTemplate({ profile }: { profile: Portfolio }) {
  const portfolioStyle = { '--portfolio-accent': profile.themeColor } as CSSProperties
  const entries = profile.highlights ?? []
  const contacts = entries.filter((item) => item.kind === 'contact' && item.title.trim() && item.evidence.trim())
  const experience = profile.experience.filter((item) => [item.role, item.company, item.dates, item.description].some((value) => value.trim()))
  const skills = profile.skills.map((skill) => skill.trim()).filter(Boolean)
  const education = profile.education.filter((item) => [item.degree, item.school, item.dates].some((value) => value.trim()))
  const highlights = entries.filter((item) => (!item.kind || item.kind === 'highlight') && (item.title.trim() || item.evidence.trim() || item.filePath))
  const certifications = getPortfolioCertifications(entries)
  const resumeSections = entries.filter((item) => item.kind === 'resume-section' && item.evidence.trim()
    && !(certifications.length > 0 && isCertificationResumeSection(item)))

  const [scenePlaying, setScenePlaying] = useState(true)
  const [projectFilter, setProjectFilter] = useState('All')
  const [skillTab, setSkillTab] = useState('All')
  const [certFilter, setCertFilter] = useState('All')
  const [certQuery, setCertQuery] = useState('')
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
        badge: index === 0 ? 'Flagship highlight' : 'Highlight',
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
    return ['All', ...unique.slice(0, 6)]
  }, [projects])

  const filteredProjects = useMemo(() => (
    projectFilter === 'All' ? projects : projects.filter((project) => project.category === projectFilter)
  ), [projects, projectFilter])

  const skillCards = useMemo<SkillCard[]>(() => skills.map(classifySkill), [skills])
  const skillTabs = useMemo(() => {
    const unique = Array.from(new Set(skillCards.map((card) => card.group)))
    return ['All', ...unique]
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
  const linkedinContact = contactItems.find((item) => /linkedin/i.test(`${item.label} ${item.value}`) && item.href)

  const nameParts = profile.name.trim().split(/\s+/).filter(Boolean)
  const nameTail = nameParts.length > 1 ? nameParts[nameParts.length - 1] : ''
  const nameLead = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : (nameParts[0] ?? profile.name)
  const primaryEducation = education[0]
  const institutionLine = primaryEducation
    ? [primaryEducation.school.trim(), primaryEducation.dates.trim()].filter(Boolean).join(' • ')
    : ''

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
    <main className="neural-site" style={portfolioStyle}>
      <div className="neural-stars" aria-hidden="true" />

      <nav className="neural-nav" aria-label="Portfolio sections">
        <a className="neural-nav-brand" href="#about">
          <span className="neural-avatar" aria-hidden="true">{getInitials(profile.name)}</span>
          <span className="neural-nav-name">{profile.name}</span>
        </a>
        <div className="neural-nav-links">
          <a href="#about">About</a>
          <a href="#projects">Projects</a>
          {skills.length > 0 && <a href="#skills">Skills</a>}
          {certificationCards.length > 0 && <a href="#credentials">Credentials</a>}
          {education.length > 0 && <a href="#education">Education</a>}
          <a href="#contact">Contact</a>
        </div>
        <div className="neural-nav-actions">
          {profile.ownerUserId && <PortfolioEditLauncher portfolioId={profile.id} />}
          <button className="neural-print" type="button" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" /> Print
          </button>
        </div>
      </nav>

      <div className="neural-shell">
        <section className="neural-hero" id="about" aria-labelledby="neural-name">
          <div className="neural-hero-copy">
            <p className="neural-badge">
              <span className="neural-badge-dot" aria-hidden="true" />
              3D Interactive Portfolio <i aria-hidden="true">•</i> {profile.title}
            </p>
            <h1 className="neural-name" id="neural-name">
              {nameLead}
              {nameTail && <> <span className="neural-name-accent">{nameTail}</span></>}
            </h1>
            {institutionLine && <p className="neural-institution">{institutionLine}</p>}
            {profile.location && <p className="neural-location"><MapPin size={13} aria-hidden="true" /> {profile.location}</p>}
            <p className="neural-summary">{profile.summary}</p>
            <div className="neural-cta-row">
              <a className="neural-cta neural-cta-primary" href="#projects">
                Explore Projects <ArrowDown size={14} aria-hidden="true" />
              </a>
              {linkedinContact?.href && (
                <a className="neural-cta" href={linkedinContact.href} target="_blank" rel="noreferrer">
                  <Globe size={14} aria-hidden="true" /> LinkedIn
                </a>
              )}
              {emailContact?.href && (
                <a className="neural-cta" href={emailContact.href}>
                  <Mail size={14} aria-hidden="true" /> Email
                </a>
              )}
            </div>
          </div>
          <div className="neural-hero-visual">
            <NeuralCoreCanvas playing={scenePlaying} accentColor={profile.themeColor} className="neural-orb neural-orb-hero" />
            <figure className="neural-portrait-card">
              <img className="neural-portrait" src={`/api/portfolio-photo/${profile.slug}`} alt={`${profile.name} portrait`} />
              <figcaption className="neural-portrait-meta">
                <span className="neural-chip">{profile.title}</span>
                {profile.location && <span className="neural-chip neural-chip-green">{profile.location}</span>}
              </figcaption>
            </figure>
            <div className="neural-stats" aria-label="Portfolio at a glance">
              <div><strong>{projects.length}</strong><span>Projects</span></div>
              <div><strong>{certificationCards.length}</strong><span>Credentials</span></div>
              <div><strong>{skills.length}</strong><span>Skills</span></div>
            </div>
          </div>
        </section>

        <section className="neural-section" id="projects" aria-labelledby="neural-projects-title">
          <NeuralCoreCanvas playing={scenePlaying} accentColor={profile.themeColor} className="neural-orb neural-orb-projects" />
          <div className="neural-section-head">
            <div>
              <p className="neural-eyebrow">01 / SELECTED WORK</p>
              <h2 id="neural-projects-title">Projects &amp; Capstones</h2>
            </div>
            {projectCategories.length > 1 && (
              <div className="neural-filter-row" role="group" aria-label="Filter projects">
                {projectCategories.map((category) => {
                  const count = category === 'All' ? projects.length : projects.filter((project) => project.category === category).length
                  return (
                    <button
                      key={category}
                      type="button"
                      className="neural-filter"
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
          {filteredProjects.length > 0 ? (
            <div className="neural-project-grid">
              {filteredProjects.map((project, index) => (
                <article
                  className={`neural-card neural-project${index === 0 && projectFilter === 'All' ? ' neural-project-featured' : ''}`}
                  key={project.key}
                >
                  <div className="neural-project-top">
                    <span className={`neural-pill${project.badge === 'Flagship highlight' ? ' neural-pill-green' : ''}`}>{project.badge}</span>
                    <span className="neural-project-category">{project.category}</span>
                  </div>
                  <h3>
                    {project.link
                      ? (
                        <a className="neural-project-title-link" href={project.link} target="_blank" rel="noopener noreferrer">
                          {project.title}
                        </a>
                      )
                      : project.title}
                  </h3>
                  {project.evidence && <p>{project.evidence}</p>}
                  {project.tags.length > 0 && (
                    <div className="neural-tags">
                      {project.tags.map((tag) => <span key={tag}>{tag}</span>)}
                    </div>
                  )}
                  {project.link && (
                    <a className="neural-cert-link neural-project-link" href={project.link} target="_blank" rel="noopener noreferrer">
                      Open project <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                  {project.fileHref && (
                    <a className="neural-cert-link neural-project-link" href={project.fileHref} download>
                      Download project files <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="neural-empty">Projects and highlights from the resume will appear here.</p>
          )}
        </section>

        {skillCards.length > 0 && (
          <section className="neural-section" id="skills" aria-labelledby="neural-skills-title">
            <div className="neural-section-head">
              <div>
                <p className="neural-eyebrow">02 / TECHNICAL STACK</p>
                <h2 id="neural-skills-title">Skills &amp; Tools</h2>
              </div>
              {skillTabs.length > 1 && (
                <div className="neural-filter-row" role="group" aria-label="Filter skills">
                  {skillTabs.map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      className="neural-filter"
                      aria-pressed={skillTab === tab}
                      onClick={() => setSkillTab(tab)}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="neural-skill-grid">
              {filteredSkills.map((card) => (
                <article className="neural-card neural-skill" key={card.name}>
                  <div className="neural-skill-head">
                    <span className="neural-icon" aria-hidden="true"><card.Icon size={16} /></span>
                    <span className="neural-skill-group">{card.group}</span>
                  </div>
                  <h3>{card.name}</h3>
                </article>
              ))}
            </div>
          </section>
        )}

        {certificationCards.length > 0 && (
          <section className="neural-section" id="credentials" aria-labelledby="neural-credentials-title">
            <NeuralCoreCanvas playing={scenePlaying} accentColor={profile.themeColor} className="neural-orb neural-orb-credentials" />
            <div className="neural-section-head">
              <div>
                <p className="neural-eyebrow">03 / VERIFIED CREDENTIALS</p>
                <h2 id="neural-credentials-title">Certifications &amp; Hackathons</h2>
              </div>
              <div className="neural-cert-toolbar">
                <label className="neural-search">
                  <Search size={14} aria-hidden="true" />
                  <span className="sr-only">Search certifications</span>
                  <input
                    type="search"
                    value={certQuery}
                    placeholder="Search credentials…"
                    onChange={(event) => setCertQuery(event.target.value)}
                  />
                </label>
                <div className="neural-filter-row" role="group" aria-label="Filter credentials">
                  {certCategories.map((category) => {
                    const count = category === 'All' ? certificationCards.length : certificationCards.filter((card) => card.category === category).length
                    return (
                      <button
                        key={category}
                        type="button"
                        className="neural-filter"
                        aria-pressed={certFilter === category}
                        onClick={() => setCertFilter(category)}
                      >
                        {category} ({count})
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
            {filteredCertifications.length > 0 ? (
              <div className="neural-cert-grid">
                {filteredCertifications.map((card) => {
                  const details = [card.issuer, card.issueDate].filter(Boolean).join(' · ')
                  const body = (
                    <>
                      <div className="neural-project-top">
                        <span className="neural-pill">{card.category}</span>
                        <Award size={15} aria-hidden="true" className="neural-cert-icon" />
                      </div>
                      <h3>{card.title}</h3>
                      {details && <p>{details}</p>}
                      <span className={`neural-cert-link${card.documentHref ? '' : ' neural-cert-missing'}`}>
                        {card.documentHref ? `Open ${card.typeLabel} document` : 'Document not uploaded'}
                      </span>
                    </>
                  )
                  return card.documentHref ? (
                    <a
                      className="neural-card neural-cert neural-cert-open"
                      key={card.key}
                      href={card.documentHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open certificate document for ${card.title} (${card.typeLabel})`}
                    >
                      {body}
                    </a>
                  ) : (
                    <article className="neural-card neural-cert" key={card.key}>{body}</article>
                  )
                })}
              </div>
            ) : (
              <p className="neural-empty">No credentials match that search.</p>
            )}
          </section>
        )}

        {experience.length > 0 && (
          <section className="neural-section" id="experience" aria-labelledby="neural-experience-title">
            <div className="neural-section-head">
              <div>
                <p className="neural-eyebrow">04 / PROFESSIONAL JOURNEY</p>
                <h2 id="neural-experience-title">Experience</h2>
              </div>
            </div>
            <div className="neural-experience-list">
              {experience.map((item, index) => (
                <article className="neural-card neural-experience" key={`${item.company}-${index}`}>
                  <div className="neural-experience-head">
                    <div>
                      <h3>{item.role || item.company || item.dates}</h3>
                      {item.role && item.company && <p>{item.company}</p>}
                    </div>
                    {item.dates && <span className="neural-pill">{item.dates}</span>}
                  </div>
                  {item.description.trim() && <p className="neural-experience-body">{item.description}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        {education.length > 0 && (
          <section className="neural-section" id="education" aria-labelledby="neural-education-title">
            <NeuralCoreCanvas playing={scenePlaying} accentColor={profile.themeColor} className="neural-orb neural-orb-education" />
            <div className="neural-section-head">
              <div>
                <p className="neural-eyebrow">05 / ACADEMIC JOURNEY</p>
                <h2 id="neural-education-title">Education</h2>
              </div>
            </div>
            <div className="neural-edu-grid">
              {education.map((item, index) => (
                <article className="neural-card neural-edu" key={`${item.school}-${index}`}>
                  <div className="neural-edu-head">
                    {item.dates && <span className="neural-pill">{item.dates}</span>}
                    <GraduationCap size={16} aria-hidden="true" className="neural-edu-icon" />
                  </div>
                  <h3>{item.degree || item.school || item.dates}</h3>
                  {item.degree && item.school && <p>{item.school}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="neural-section" id="contact" aria-labelledby="neural-contact-title">
          <div className="neural-contact-card">
            <div className="neural-contact-copy">
              <p className="neural-eyebrow">06 / CONNECT</p>
              <h2 id="neural-contact-title">Let&apos;s Collaborate</h2>
              <p className="neural-contact-intro">Open to conversations about roles, projects, and opportunities.</p>
              {contactItems.length > 0 && (
                <ul className="neural-contact-list">
                  {contactItems.map((item) => {
                    const content = (
                      <>
                        <span className="neural-icon" aria-hidden="true"><item.Icon size={15} /></span>
                        <span className="neural-contact-text">
                          <small>{item.label}</small>
                          <span>{item.value}</span>
                        </span>
                      </>
                    )
                    return (
                      <li key={item.key}>
                        {item.href ? (
                          <a href={item.href} target={item.href.startsWith('http') ? '_blank' : undefined} rel={item.href.startsWith('http') ? 'noreferrer' : undefined}>
                            {content}
                          </a>
                        ) : (
                          <div>{content}</div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            {emailContact?.href && (
              <form className="neural-contact-form" onSubmit={handleContactSubmit} noValidate>
                <div className="neural-form-row">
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
                  <textarea rows={4} value={contactMessage} maxLength={1200} onChange={(event) => setContactMessage(event.target.value)} placeholder="Write a note about an internship, hackathon, or project…" />
                </label>
                <button className="neural-send" type="submit">
                  <Send size={14} aria-hidden="true" /> Send Message
                </button>
                {contactNotice && <p className="neural-form-notice" role="status">{contactNotice}</p>}
              </form>
            )}
          </div>
        </section>

        <footer className="neural-footer">
          <div className="neural-footer-brand">
            <span>INFINITY CODERS <b>AI</b></span>
            <span className="neural-footer-tagline">Built around real work. Shared by choice.</span>
          </div>
          <div className="neural-footer-credit">
            <p>Developed by INFINITY CODERS</p>
            <ul>
              <li>MEDA NAGA JASHWANTH</li>
              <li>PUTLURU CHARITHA REDDY</li>
            </ul>
          </div>
        </footer>
      </div>

      <div className="neural-scene-pill">
        <span className="neural-scene-dot" aria-hidden="true" />
        <span>3D Scene:</span>
        <button
          type="button"
          onClick={() => setScenePlaying((current) => !current)}
          aria-pressed={scenePlaying}
          aria-label={scenePlaying ? 'Pause the Neural Core 3D scene' : 'Play the Neural Core 3D scene'}
        >
          {scenePlaying ? <Pause size={11} aria-hidden="true" /> : <Play size={11} aria-hidden="true" />} Neural Core
        </button>
      </div>
    </main>
  )
}

import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TabStopType,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx'
import type { ResumeContent } from '@/lib/resume-builder'
import {
  resumeAdditionalGroups,
  resumeBulletLines,
  resumeCertificationList,
  resumeContactItems,
  resumeSkillList,
} from '@/lib/resume-format'
import { resolveResumeTemplateId } from '@/lib/resume-templates'

type DocxAlign = (typeof AlignmentType)[keyof typeof AlignmentType]

const noTableBorders = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
}

function sectionHeading(text: string, options: { color?: string; align?: DocxAlign; rule?: boolean; before?: number; after?: number } = {}) {
  const color = options.color ?? '222222'
  return new Paragraph({
    alignment: options.align,
    spacing: { before: options.before ?? 240, after: options.after ?? 100 },
    border: options.rule === false
      ? undefined
      : { bottom: { style: BorderStyle.SINGLE, size: 6, color: color, space: 4 } },
    children: [new TextRun({ text: text.toUpperCase(), bold: true, size: 22, color })],
  })
}

function createStandardDocx(content: ResumeContent, title: string, template: 'modern' | 'classic') {
  const themeColor = template === 'classic' ? '475569' : '0F766E'
  const alignment = template === 'classic' ? AlignmentType.CENTER : AlignmentType.LEFT
  const skills = resumeSkillList(content)
  const children: Paragraph[] = [new Paragraph({ alignment, children: [new TextRun({ text: content.fullName || title, bold: true, size: 36, color: '111827' })] })]
  if (content.headline) children.push(new Paragraph({ alignment, children: [new TextRun({ text: content.headline, color: themeColor })] }))
  const contact = resumeContactItems(content).join(' · ')
  if (contact) children.push(new Paragraph({ alignment, children: [new TextRun({ text: contact, color: '475569' })] }))

  const sections: Array<[string, string[]]> = [
    ['Profile', [content.objective, content.summary].filter(Boolean)],
    ['Experience', content.experience.flatMap((item) => [`${item.role}${item.company ? ` · ${item.company}` : ''}${item.dates ? ` · ${item.dates}` : ''}`, item.description, item.achievements])],
    ['Education', content.education.map((item) => [item.degree, item.specialization, item.school, item.dates, item.graduationYear, item.score].filter(Boolean).join(' · '))],
    ['Skills', skills.length ? [skills.join(' · ')] : []],
    ['Projects', content.projects.flatMap((item) => [item.name, item.description, item.technologies, item.url])],
    ['Certifications', resumeCertificationList(content)],
    ['Additional information', [...content.languages, ...content.awards, ...content.achievements, ...content.internships, ...content.volunteerExperience]],
  ]
  for (const [heading, entries] of sections) {
    if (!entries.length) continue
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: heading, bold: true, color: themeColor })] }))
    for (const entry of entries) children.push(new Paragraph({ text: entry, spacing: { after: 100 } }))
  }
  return Packer.toBuffer(new Document({ creator: 'INFINITY CODERS AI', title, sections: [{ children }] }))
}

function createConsultantSidebar(content: ResumeContent): Paragraph[] {
  const color = 'F0F0F0'
  const paragraphs: Paragraph[] = []
  const heading = (text: string) => new Paragraph({
    spacing: { before: 280, after: 120 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'FFFFFF', space: 4 } },
    children: [new TextRun({ text: text.toUpperCase(), bold: true, size: 21, color: 'FFFFFF' })],
  })
  const line = (text: string, options: { bold?: boolean; size?: number; color?: string; before?: number } = {}) => new Paragraph({
    spacing: { before: options.before ?? 40, after: 40 },
    children: [new TextRun({ text, bold: options.bold, size: options.size ?? 17, color: options.color ?? color })],
  })

  const contact = resumeContactItems(content)
  if (contact.length) {
    paragraphs.push(heading('Contact'))
    for (const item of contact) paragraphs.push(line(item, { size: 17 }))
  }
  if (content.education.length) {
    paragraphs.push(heading('Education'))
    content.education.forEach((entry, index) => {
      paragraphs.push(line(entry.degree || 'Degree', { bold: true, size: 19, color: 'FFFFFF', before: index === 0 ? 40 : 160 }))
      if (entry.specialization) paragraphs.push(line(entry.specialization, { size: 17 }))
      if (entry.school) paragraphs.push(line(entry.school, { size: 17 }))
      const years = [entry.graduationYear || entry.dates, entry.score].filter(Boolean).join(' · ')
      if (years) paragraphs.push(line(years, { size: 16, color: 'C9C9C9' }))
    })
  }
  const expertise = resumeSkillList(content).slice(0, 14)
  if (expertise.length) {
    paragraphs.push(heading('Expertise'))
    for (const skill of expertise) {
      paragraphs.push(new Paragraph({
        bullet: { level: 0 },
        spacing: { before: 40, after: 40 },
        children: [new TextRun({ text: skill, size: 17, color })],
      }))
    }
  }
  if (paragraphs.length === 0) paragraphs.push(line('Contact details are not available yet.', { size: 17 }))
  return paragraphs
}

function createConsultantMain(content: ResumeContent): Paragraph[] {
  const paragraphs: Paragraph[] = []
  const profile = [content.objective, content.summary].map((item) => item.trim()).filter(Boolean)
  if (profile.length) {
    paragraphs.push(sectionHeading('Profile Summary', { color: '2F2F2F', before: 0 }))
    for (const paragraph of profile) {
      paragraphs.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: paragraph, size: 19, color: '4A4A4A' })] }))
    }
  }
  if (content.experience.length) {
    paragraphs.push(sectionHeading('Work Experience', { color: '2F2F2F' }))
    content.experience.forEach((entry) => {
      paragraphs.push(new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: 6300 }],
        spacing: { before: 120, after: 40 },
        children: [
          new TextRun({ text: entry.role || 'Role', size: 21, color: '333333' }),
          new TextRun({ text: entry.dates ? `\t${entry.dates}` : '', size: 19, color: '6B6B6B' }),
        ],
      }))
      if (entry.company) paragraphs.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: entry.company, bold: true, size: 19, color: '2F2F2F' })] }))
      if (entry.description.trim()) paragraphs.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: entry.description.trim(), size: 18, color: '555555' })] }))
      for (const item of resumeBulletLines(entry.achievements)) {
        paragraphs.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 50 }, children: [new TextRun({ text: item, size: 18, color: '555555' })] }))
      }
    })
  }
  if (content.projects.length) {
    paragraphs.push(sectionHeading('Projects', { color: '2F2F2F' }))
    content.projects.forEach((project) => {
      paragraphs.push(new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: 6300 }],
        spacing: { before: 100, after: 40 },
        children: [
          new TextRun({ text: project.name || 'Project', bold: true, size: 19, color: '333333' }),
          new TextRun({ text: project.url ? `\t${project.url}` : '', size: 17, color: '6B6B6B' }),
        ],
      }))
      if (project.description.trim()) paragraphs.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: project.description.trim(), size: 18, color: '555555' })] }))
      if (project.technologies.trim()) paragraphs.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: project.technologies.trim(), size: 17, color: '6B6B6B' })] }))
    })
  }
  const certifications = resumeCertificationList(content)
  if (certifications.length) {
    paragraphs.push(sectionHeading('Certifications', { color: '2F2F2F' }))
    for (const item of certifications) {
      paragraphs.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 50 }, children: [new TextRun({ text: item, size: 18, color: '555555' })] }))
    }
  }
  const additional = resumeAdditionalGroups(content)
  if (additional.length) {
    paragraphs.push(sectionHeading('Additional Information', { color: '2F2F2F' }))
    for (const group of additional) {
      paragraphs.push(new Paragraph({
        spacing: { after: 70 },
        children: [
          new TextRun({ text: `${group.label}: `, bold: true, size: 18, color: '3D3D3D' }),
          new TextRun({ text: group.items.join(', '), size: 18, color: '555555' }),
        ],
      }))
    }
  }
  if (paragraphs.length === 0) paragraphs.push(new Paragraph({ children: [new TextRun({ text: 'Add profile details to fill this resume.', size: 19, color: '555555' })] }))
  return paragraphs
}

function createConsultantDocx(content: ResumeContent, title: string) {
  const nameText = content.fullName || title
  const header: Paragraph[] = [
    new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: nameText, bold: true, size: 46, color: '333333' })] }),
  ]
  if (content.headline) header.push(new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: content.headline, size: 24, color: '6E6E6E' })] }))

  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noTableBorders,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 34, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.TOP,
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: '2B2B2B' },
            margins: { top: 240, bottom: 240, left: 200, right: 200 },
            children: createConsultantSidebar(content),
          }),
          new TableCell({
            width: { size: 66, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.TOP,
            margins: { top: 120, bottom: 240, left: 320, right: 120 },
            children: createConsultantMain(content),
          }),
        ],
      }),
    ],
  })

  return Packer.toBuffer(new Document({
    creator: 'INFINITY CODERS AI',
    title,
    sections: [{
      properties: { page: { margin: { top: 720, bottom: 720, left: 840, right: 840 } } },
      children: [...header, table],
    }],
  }))
}

function createAtsDocx(content: ResumeContent, title: string) {
  const children: Array<Paragraph | Table> = []
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 80 },
    children: [new TextRun({ text: content.fullName || title, bold: true, size: 42, color: '232323' })],
  }))
  if (content.headline) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [new TextRun({ text: content.headline, size: 25, color: '3A3A3A' })],
    }))
  }
  const contact = resumeContactItems(content)
  if (contact.length) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [new TextRun({ text: contact.join(' | '), size: 18, color: '555555' })],
    }))
  }

  const bodyStart = children.length
  const atsHeading = (text: string) => new Paragraph({
    spacing: { before: 280, after: 120 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '8A8A8A', space: 4 } },
    children: [new TextRun({ text: text.toUpperCase(), bold: true, size: 24, color: '222222' })],
  })
  const bodyLine = (text: string, options: { bold?: boolean; color?: string; size?: number; before?: number; after?: number } = {}) => new Paragraph({
    alignment: options.bold ? undefined : AlignmentType.BOTH,
    spacing: { before: options.before ?? 40, after: options.after ?? 80 },
    children: [new TextRun({ text, bold: options.bold, size: options.size ?? 19, color: options.color ?? '3D3D3D' })],
  })
  const bulletLine = (text: string) => new Paragraph({
    bullet: { level: 0 },
    spacing: { before: 40, after: 50 },
    children: [new TextRun({ text, size: 18, color: '3D3D3D' })],
  })

  const profile = [content.objective, content.summary].map((item) => item.trim()).filter(Boolean)
  if (profile.length) {
    children.push(atsHeading('About Me'))
    for (const paragraph of profile) children.push(bodyLine(paragraph, { before: 0, after: 100 }))
  }

  const expertise = resumeSkillList(content).slice(0, 12)
  if (expertise.length) {
    children.push(atsHeading('Area of Expertise'))
    const columns = 3
    const rows: TableRow[] = []
    for (let index = 0; index < expertise.length; index += columns) {
      const rowItems = expertise.slice(index, index + columns)
      rows.push(new TableRow({
        children: rowItems.map((item) => new TableCell({
          verticalAlign: VerticalAlign.TOP,
          width: { size: 100 / columns, type: WidthType.PERCENTAGE },
          margins: { top: 40, bottom: 40, left: 0, right: 160 },
          children: [new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: item, size: 18, color: '333333' })] })],
        })),
      }))
    }
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: noTableBorders, rows }))
  }

  if (content.experience.length) {
    children.push(atsHeading('Professional Experience'))
    content.experience.forEach((entry) => {
      children.push(new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: 9300 }],
        spacing: { before: 120, after: 40 },
        children: [
          new TextRun({ text: entry.role || 'Role', bold: true, size: 20, color: '232323' }),
          new TextRun({ text: entry.dates ? `\t${entry.dates}` : '', bold: true, size: 19, color: '232323' }),
        ],
      }))
      if (entry.company) children.push(bodyLine(entry.company, { bold: true, size: 18, color: '2B2B2B', before: 20, after: 40 }))
      const bullets = resumeBulletLines(entry.description, entry.achievements)
      for (const item of bullets) children.push(bulletLine(item))
    })
  }

  if (content.education.length) {
    children.push(atsHeading('Education'))
    content.education.forEach((entry) => {
      children.push(new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: 9300 }],
        spacing: { before: 120, after: 40 },
        children: [
          new TextRun({ text: entry.degree || 'Degree', bold: true, size: 20, color: '232323' }),
          new TextRun({ text: (entry.graduationYear || entry.dates) ? `\t${entry.graduationYear || entry.dates}` : '', bold: true, size: 19, color: '232323' }),
        ],
      }))
      const details = [entry.school, entry.specialization, entry.score].filter(Boolean).join(' · ')
      if (details) children.push(bodyLine(details, { size: 18, before: 20 }))
    })
  }

  if (content.projects.length) {
    children.push(atsHeading('Projects'))
    content.projects.forEach((project) => {
      children.push(new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: 9300 }],
        spacing: { before: 120, after: 40 },
        children: [
          new TextRun({ text: project.name || 'Project', bold: true, size: 20, color: '232323' }),
          new TextRun({ text: project.url ? `\t${project.url}` : '', size: 17, color: '5A5A5A' }),
        ],
      }))
      if (project.description.trim()) children.push(bodyLine(project.description.trim(), { size: 18, before: 20 }))
      if (project.technologies.trim()) children.push(bodyLine(project.technologies.trim(), { size: 17, color: '5A5A5A', before: 20 }))
    })
  }

  const certifications = resumeCertificationList(content)
  const additional = resumeAdditionalGroups(content)
  if (certifications.length || additional.length) {
    children.push(atsHeading('Additional Information'))
    if (certifications.length) children.push(bulletLine(`Certifications: ${certifications.join(', ')}`))
    for (const group of additional) children.push(bulletLine(`${group.label}: ${group.items.join(', ')}`))
  }

  if (children.length === bodyStart) children.push(bodyLine('Add profile details to fill this resume.', { before: 200 }))
  return Packer.toBuffer(new Document({
    creator: 'INFINITY CODERS AI',
    title,
    sections: [{
      properties: { page: { margin: { top: 800, bottom: 800, left: 900, right: 900 } } },
      children,
    }],
  }))
}

export async function buildResumeDocx(content: ResumeContent, title: string, templateInput: string): Promise<Buffer> {
  const template = resolveResumeTemplateId(templateInput)
  if (template === 'consultant') return createConsultantDocx(content, title)
  if (template === 'ats') return createAtsDocx(content, title)
  return createStandardDocx(content, title, template === 'classic' ? 'classic' : 'modern')
}

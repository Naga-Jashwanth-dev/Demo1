import PDFDocument from 'pdfkit'
import type { ResumeContent } from '@/lib/resume-builder'
import {
  resumeAdditionalGroups,
  resumeBulletLines,
  resumeCertificationList,
  resumeContactItems,
  resumeSkillList,
} from '@/lib/resume-format'
import { resolveResumeTemplateId, type ResumeTemplateId } from '@/lib/resume-templates'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89

type PdfBlock = {
  kind: 'heading' | 'text' | 'bullet' | 'row' | 'columns' | 'space'
  text?: string
  left?: string
  right?: string
  items?: string[]
  bold?: boolean
  rightBold?: boolean
  size?: number
  color?: string
  rightColor?: string
  align?: 'left' | 'center' | 'right'
  gapBefore?: number
  gapAfter?: number
  lineGap?: number
  columns?: number
  rule?: boolean
}

type ColumnStyle = {
  x: number
  width: number
  textColor: string
  headingColor: string
  ruleColor: string
  headingSize: number
  headingRuleGap: number
  headingGapAfter: number
  headingLetterSpacing: number
  textSize: number
  bulletIndent: number
  headingRule: boolean
}

type MeasuredBlock = { block: PdfBlock; height: number }

type PdfMargins = { top: number; bottom: number; left: number; right: number }

const zeroMargin: PdfMargins = { top: 0, bottom: 0, left: 0, right: 0 }

function buildPdf(title: string, render: (doc: PDFKit.PDFDocument) => void, margins: PdfMargins = zeroMargin): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margins, info: { Title: title, Author: 'INFINITY CODERS AI' } })
  const chunks: Buffer[] = []
  const complete = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)))
    doc.once('error', reject)
    doc.once('end', () => resolve(Buffer.concat(chunks)))
  })
  try {
    render(doc)
  } catch (error) {
    doc.end()
    throw error
  }
  doc.end()
  return complete
}

function measureBlock(doc: PDFKit.PDFDocument, block: PdfBlock, style: ColumnStyle): number {
  const gapBefore = block.gapBefore ?? 0
  const gapAfter = block.gapAfter ?? 0
  const size = block.size ?? style.textSize

  switch (block.kind) {
    case 'space':
      return gapAfter || 8
    case 'heading': {
      doc.font('Helvetica-Bold').fontSize(style.headingSize)
      const text = (block.text ?? '').toUpperCase()
      const textHeight = doc.heightOfString(text || ' ', { width: style.width, lineGap: 0, characterSpacing: style.headingLetterSpacing })
      const ruleHeight = style.headingRule && block.rule !== false ? style.headingRuleGap : 0
      return gapBefore + textHeight + ruleHeight + (block.gapAfter ?? style.headingGapAfter)
    }
    case 'text': {
      if (!block.text) return 0
      doc.font(block.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size)
      return gapBefore + doc.heightOfString(block.text, { width: style.width, lineGap: block.lineGap ?? 1.6 }) + gapAfter
    }
    case 'bullet': {
      doc.font(block.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size)
      return gapBefore + doc.heightOfString(block.text ?? '', { width: style.width - style.bulletIndent, lineGap: block.lineGap ?? 1.6 }) + gapAfter
    }
    case 'row': {
      const left = block.left ?? ''
      const right = block.right ?? ''
      doc.font('Helvetica').fontSize(size)
      const rightWidth = right ? Math.min(doc.widthOfString(right) + 10, style.width * 0.5) : 0
      doc.font(block.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size)
      const leftHeight = left ? doc.heightOfString(left, { width: style.width - rightWidth, lineGap: 0 }) : 0
      let rightHeight = 0
      if (right) {
        doc.font(block.rightBold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size)
        rightHeight = doc.heightOfString(right, { width: rightWidth, lineGap: 0 })
      }
      return gapBefore + Math.max(leftHeight, rightHeight) + gapAfter
    }
    case 'columns': {
      const items = block.items ?? []
      const columns = Math.max(1, block.columns ?? 3)
      const columnWidth = style.width / columns
      doc.font(block.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size)
      let height = 0
      for (let index = 0; index < items.length; index += columns) {
        const rowItems = items.slice(index, index + columns)
        const rowHeight = Math.max(...rowItems.map((item) => doc.heightOfString(item, { width: columnWidth - 8, lineGap: 1.2 })))
        height += rowHeight + 5
      }
      return gapBefore + height + gapAfter
    }
  }
}

function drawBlock(doc: PDFKit.PDFDocument, block: PdfBlock, style: ColumnStyle, blockTop: number) {
  const x = style.x
  const top = blockTop + (block.gapBefore ?? 0)
  const size = block.size ?? style.textSize

  switch (block.kind) {
    case 'space':
      return
    case 'heading': {
      const text = (block.text ?? '').toUpperCase()
      doc.font('Helvetica-Bold').fontSize(style.headingSize).fillColor(block.color ?? style.headingColor)
      doc.text(text, x, top, { width: style.width, lineGap: 0, characterSpacing: style.headingLetterSpacing })
      if (style.headingRule && block.rule !== false) {
        const textHeight = doc.heightOfString(text || ' ', { width: style.width, lineGap: 0, characterSpacing: style.headingLetterSpacing })
        const ruleY = top + textHeight + style.headingRuleGap - 1.5
        doc.moveTo(x, ruleY).lineTo(x + style.width, ruleY).lineWidth(0.9).strokeColor(style.ruleColor).stroke()
      }
      return
    }
    case 'text': {
      if (!block.text) return
      doc.font(block.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(block.color ?? style.textColor)
      doc.text(block.text, x, top, { width: style.width, align: block.align ?? 'left', lineGap: block.lineGap ?? 1.6 })
      return
    }
    case 'bullet': {
      doc.font('Helvetica').fontSize(size).fillColor(block.color ?? style.textColor)
      doc.text('•', x, top, { width: style.bulletIndent - 3, lineGap: 0 })
      doc.font(block.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(block.color ?? style.textColor)
      doc.text(block.text ?? '', x + style.bulletIndent, top, { width: style.width - style.bulletIndent, lineGap: block.lineGap ?? 1.6 })
      return
    }
    case 'row': {
      const left = block.left ?? ''
      const right = block.right ?? ''
      doc.font('Helvetica').fontSize(size)
      const rightWidth = right ? Math.min(doc.widthOfString(right) + 10, style.width * 0.5) : 0
      if (left) {
        doc.font(block.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(block.color ?? style.textColor)
        doc.text(left, x, top, { width: style.width - rightWidth, lineGap: 0 })
      }
      if (right) {
        doc.font(block.rightBold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(block.rightColor ?? block.color ?? style.textColor)
        doc.text(right, x + style.width - rightWidth, top, { width: rightWidth, align: 'right', lineGap: 0 })
      }
      return
    }
    case 'columns': {
      const items = block.items ?? []
      const columns = Math.max(1, block.columns ?? 3)
      const columnWidth = style.width / columns
      doc.font(block.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(block.color ?? style.textColor)
      let cursor = top
      for (let index = 0; index < items.length; index += columns) {
        const rowItems = items.slice(index, index + columns)
        let rowHeight = 0
        rowItems.forEach((item, columnIndex) => {
          rowHeight = Math.max(rowHeight, doc.heightOfString(item, { width: columnWidth - 8, lineGap: 1.2 }))
          doc.text(item, x + columnIndex * columnWidth, cursor, { width: columnWidth - 8, lineGap: 1.2 })
        })
        cursor += rowHeight + 5
      }
      return
    }
  }
}

function splitMeasuredBlock(
  doc: PDFKit.PDFDocument,
  item: MeasuredBlock,
  style: ColumnStyle,
  maxHeight: number,
): [MeasuredBlock, MeasuredBlock] | null {
  const block = item.block
  if (block.kind !== 'text' && block.kind !== 'bullet') return null
  const words = (block.text ?? '').split(/\s+/).filter(Boolean)
  if (words.length < 2) return null

  let low = 1
  let high = words.length - 1
  let best = 0
  while (low <= high) {
    const middle = Math.floor((low + high) / 2)
    const candidate: PdfBlock = { ...block, text: words.slice(0, middle).join(' '), gapAfter: 0 }
    if (measureBlock(doc, candidate, style) <= maxHeight) {
      best = middle
      low = middle + 1
    } else {
      high = middle - 1
    }
  }
  if (best < 1 || best >= words.length) return null

  const headBlock: PdfBlock = { ...block, text: words.slice(0, best).join(' '), gapAfter: 0 }
  const tailBlock: PdfBlock = { ...block, text: words.slice(best).join(' '), gapBefore: 0 }
  return [
    { block: headBlock, height: measureBlock(doc, headBlock, style) },
    { block: tailBlock, height: measureBlock(doc, tailBlock, style) },
  ]
}

function paginateMeasured(
  doc: PDFKit.PDFDocument,
  items: MeasuredBlock[],
  style: ColumnStyle,
  capacities: { firstHeight: number; restHeight: number },
): MeasuredBlock[][] {
  const pages: MeasuredBlock[][] = []
  let current: MeasuredBlock[] = []
  let used = 0
  let capacity = capacities.firstHeight
  const queue = [...items]

  while (queue.length > 0) {
    const item = queue.shift()!
    if (used + item.height <= capacity) {
      current.push(item)
      used += item.height
      continue
    }
    if (current.length > 0) {
      pages.push(current)
      current = []
      used = 0
      capacity = capacities.restHeight
      queue.unshift(item)
      continue
    }
    const split = splitMeasuredBlock(doc, item, style, capacity)
    if (!split) {
      current.push(item)
      used += item.height
      continue
    }
    pages.push([split[0]])
    capacity = capacities.restHeight
    used = 0
    queue.unshift(split[1])
  }
  if (current.length > 0) pages.push(current)
  return pages
}

function drawColumn(doc: PDFKit.PDFDocument, items: MeasuredBlock[], style: ColumnStyle, startY: number) {
  let cursor = startY
  for (const item of items) {
    drawBlock(doc, item.block, style, cursor)
    cursor += item.height
  }
}

function measureBlocks(doc: PDFKit.PDFDocument, blocks: PdfBlock[], style: ColumnStyle): MeasuredBlock[] {
  return blocks.map((block) => ({ block, height: measureBlock(doc, block, style) }))
}

function addWorkExperienceSummary(content: ResumeContent, blocks: PdfBlock[]) {
  content.experience.forEach((entry, index) => {
    blocks.push({ kind: 'row', left: entry.role || 'Role', right: entry.dates, size: 10, color: '#333333', gapBefore: index === 0 ? 0 : 14 })
    if (entry.company) blocks.push({ kind: 'text', text: entry.company, bold: true, size: 9.2, color: '#2f2f2f', gapBefore: 3 })
    if (entry.description.trim()) blocks.push({ kind: 'text', text: entry.description.trim(), size: 9, color: '#555555', gapBefore: 5 })
    for (const line of resumeBulletLines(entry.achievements)) {
      blocks.push({ kind: 'bullet', text: line, size: 8.8, color: '#555555', gapBefore: 3 })
    }
  })
}

function buildConsultantSidebarBlocks(content: ResumeContent): PdfBlock[] {
  const blocks: PdfBlock[] = []
  const contact = resumeContactItems(content)
  if (contact.length) {
    blocks.push({ kind: 'heading', text: 'Contact' })
    for (const item of contact) blocks.push({ kind: 'text', text: item, size: 8.8, color: '#e6e6e6', gapAfter: 5 })
  }
  if (content.education.length) {
    blocks.push({ kind: 'heading', text: 'Education', gapBefore: 16 })
    content.education.forEach((entry, index) => {
      blocks.push({ kind: 'text', text: entry.degree || 'Degree', bold: true, size: 9.8, color: '#ffffff', gapBefore: index === 0 ? 0 : 11 })
      if (entry.specialization) blocks.push({ kind: 'text', text: entry.specialization, size: 8.8, color: '#e2e2e2', gapBefore: 2 })
      if (entry.school) blocks.push({ kind: 'text', text: entry.school, size: 8.8, color: '#e2e2e2', gapBefore: 1 })
      const years = [entry.graduationYear || entry.dates, entry.score].filter(Boolean).join(' · ')
      if (years) blocks.push({ kind: 'text', text: years, size: 8.4, color: '#c9c9c9', gapBefore: 1 })
    })
  }
  const expertise = resumeSkillList(content).slice(0, 14)
  if (expertise.length) {
    blocks.push({ kind: 'heading', text: 'Expertise', gapBefore: 16 })
    for (const skill of expertise) blocks.push({ kind: 'bullet', text: skill, size: 8.8, color: '#f0f0f0', gapAfter: 4 })
  }
  return blocks
}

function buildConsultantMainBlocks(content: ResumeContent): PdfBlock[] {
  const blocks: PdfBlock[] = []
  const profile = [content.objective, content.summary].map((item) => item.trim()).filter(Boolean)
  if (profile.length) {
    blocks.push({ kind: 'heading', text: 'Profile Summary' })
    for (const paragraph of profile) blocks.push({ kind: 'text', text: paragraph, size: 9.2, color: '#4a4a4a', gapAfter: 6 })
  }
  if (content.experience.length) {
    blocks.push({ kind: 'heading', text: 'Work Experience', gapBefore: 14 })
    addWorkExperienceSummary(content, blocks)
  }
  if (content.projects.length) {
    blocks.push({ kind: 'heading', text: 'Projects', gapBefore: 14 })
    content.projects.forEach((project, index) => {
      blocks.push({ kind: 'row', left: project.name || 'Project', right: project.url, size: 9.6, color: '#333333', gapBefore: index === 0 ? 0 : 10 })
      if (project.description.trim()) blocks.push({ kind: 'text', text: project.description.trim(), size: 8.8, color: '#555555', gapBefore: 3 })
      if (project.technologies.trim()) blocks.push({ kind: 'text', text: project.technologies.trim(), size: 8.6, color: '#6b6b6b', gapBefore: 2 })
    })
  }
  const certifications = resumeCertificationList(content)
  if (certifications.length) {
    blocks.push({ kind: 'heading', text: 'Certifications', gapBefore: 14 })
    for (const item of certifications) blocks.push({ kind: 'bullet', text: item, size: 8.8, color: '#555555', gapAfter: 3 })
  }
  const additional = resumeAdditionalGroups(content)
  if (additional.length) {
    blocks.push({ kind: 'heading', text: 'Additional Information', gapBefore: 14 })
    for (const group of additional) blocks.push({ kind: 'text', text: `${group.label}: ${group.items.join(', ')}`, size: 8.8, color: '#555555', gapAfter: 4 })
  }
  return blocks
}

function createConsultantPdf(content: ResumeContent, title: string): Promise<Buffer> {
  return buildPdf(title, (doc) => {
    const marginX = 40
    const bottomMargin = 36
    const sidebarX = marginX
    const sidebarWidth = 186
    const sidebarPadX = 16
    const sidebarPadY = 16
    const rightX = sidebarX + sidebarWidth + 24
    const rightWidth = PAGE_WIDTH - rightX - marginX
    const textWidth = PAGE_WIDTH - marginX * 2

    const nameText = content.fullName || title
    doc.font('Helvetica-Bold').fontSize(29).fillColor('#333333')
    doc.text(nameText, marginX, 46, { width: textWidth, lineGap: 0 })
    let headerCursor = 46 + doc.heightOfString(nameText, { width: textWidth, lineGap: 0 })
    if (content.headline) {
      doc.font('Helvetica').fontSize(12.5).fillColor('#6e6e6e')
      doc.text(content.headline, marginX, headerCursor + 4, { width: textWidth, lineGap: 1 })
      headerCursor += 4 + doc.heightOfString(content.headline, { width: textWidth, lineGap: 1 })
    }

    const firstColumnTop = headerCursor + 26
    const restColumnTop = 36
    const leftTopFirst = firstColumnTop + sidebarPadY
    const leftTopRest = restColumnTop + sidebarPadY
    const rightTopFirst = firstColumnTop + 4
    const rightTopRest = restColumnTop + 8

    const leftStyle: ColumnStyle = {
      x: sidebarX + sidebarPadX,
      width: sidebarWidth - sidebarPadX * 2,
      textColor: '#e8e8e8',
      headingColor: '#ffffff',
      ruleColor: '#ffffff',
      headingSize: 11.5,
      headingRuleGap: 7,
      headingGapAfter: 9,
      headingLetterSpacing: 0.6,
      textSize: 8.8,
      bulletIndent: 10,
      headingRule: true,
    }
    const rightStyle: ColumnStyle = {
      x: rightX,
      width: rightWidth,
      textColor: '#555555',
      headingColor: '#2f2f2f',
      ruleColor: '#2f2f2f',
      headingSize: 12.5,
      headingRuleGap: 8,
      headingGapAfter: 11,
      headingLetterSpacing: 0.5,
      textSize: 9.2,
      bulletIndent: 11,
      headingRule: true,
    }

    const leftItems = measureBlocks(doc, buildConsultantSidebarBlocks(content), leftStyle)
    const rightItems = measureBlocks(doc, buildConsultantMainBlocks(content), rightStyle)

    const leftBottomLimit = PAGE_HEIGHT - bottomMargin - sidebarPadY
    const rightBottomLimit = PAGE_HEIGHT - bottomMargin
    const leftPages = paginateMeasured(doc, leftItems, leftStyle, {
      firstHeight: leftBottomLimit - leftTopFirst,
      restHeight: leftBottomLimit - leftTopRest,
    })
    const rightPages = paginateMeasured(doc, rightItems, rightStyle, {
      firstHeight: rightBottomLimit - rightTopFirst,
      restHeight: rightBottomLimit - rightTopRest,
    })

    const pageCount = Math.max(1, leftPages.length, rightPages.length)
    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
      if (pageIndex > 0) doc.addPage()
      const columnTop = pageIndex === 0 ? firstColumnTop : restColumnTop
      const leftPageItems = leftPages[pageIndex] ?? []
      if (leftPageItems.length > 0) {
        doc.rect(sidebarX, columnTop, sidebarWidth, PAGE_HEIGHT - bottomMargin - columnTop).fill('#2b2b2b')
      }
      drawColumn(doc, leftPageItems, leftStyle, pageIndex === 0 ? leftTopFirst : leftTopRest)
      drawColumn(doc, rightPages[pageIndex] ?? [], rightStyle, pageIndex === 0 ? rightTopFirst : rightTopRest)
    }
  })
}

function buildAtsBlocks(content: ResumeContent): PdfBlock[] {
  const blocks: PdfBlock[] = []
  const profile = [content.objective, content.summary].map((item) => item.trim()).filter(Boolean)
  if (profile.length) {
    blocks.push({ kind: 'heading', text: 'About Me' })
    for (const paragraph of profile) blocks.push({ kind: 'text', text: paragraph, size: 9.3, color: '#3a3a3a', gapAfter: 6 })
  }
  const expertise = resumeSkillList(content).slice(0, 12)
  if (expertise.length) {
    blocks.push({ kind: 'heading', text: 'Area of Expertise', gapBefore: 8 })
    blocks.push({ kind: 'columns', items: expertise, columns: 3, size: 9.1, color: '#333333', gapAfter: 6 })
  }
  if (content.experience.length) {
    blocks.push({ kind: 'heading', text: 'Professional Experience', gapBefore: 8 })
    content.experience.forEach((entry, index) => {
      blocks.push({ kind: 'row', left: entry.role || 'Role', right: entry.dates, bold: true, rightBold: true, size: 9.8, color: '#232323', gapBefore: index === 0 ? 0 : 11 })
      if (entry.company) blocks.push({ kind: 'text', text: entry.company, bold: true, size: 9.2, color: '#2b2b2b', gapBefore: 2 })
      const bullets = resumeBulletLines(entry.description, entry.achievements)
      bullets.forEach((line, lineIndex) => {
        blocks.push({ kind: 'bullet', text: line, size: 9.1, color: '#3d3d3d', gapBefore: lineIndex === 0 ? 4 : 2 })
      })
    })
  }
  if (content.education.length) {
    blocks.push({ kind: 'heading', text: 'Education', gapBefore: 10 })
    content.education.forEach((entry, index) => {
      blocks.push({ kind: 'row', left: entry.degree || 'Degree', right: entry.graduationYear || entry.dates, bold: true, rightBold: true, size: 9.6, color: '#232323', gapBefore: index === 0 ? 0 : 11 })
      const details = [entry.school, entry.specialization, entry.score].filter(Boolean).join(' · ')
      if (details) blocks.push({ kind: 'text', text: details, size: 9.1, color: '#3d3d3d', gapBefore: 3 })
    })
  }
  if (content.projects.length) {
    blocks.push({ kind: 'heading', text: 'Projects', gapBefore: 10 })
    content.projects.forEach((project, index) => {
      blocks.push({ kind: 'row', left: project.name || 'Project', right: project.url, bold: true, size: 9.6, color: '#232323', gapBefore: index === 0 ? 0 : 11 })
      if (project.description.trim()) blocks.push({ kind: 'text', text: project.description.trim(), size: 9.1, color: '#3d3d3d', gapBefore: 3 })
      if (project.technologies.trim()) blocks.push({ kind: 'text', text: project.technologies.trim(), size: 8.8, color: '#5a5a5a', gapBefore: 2 })
    })
  }
  const certifications = resumeCertificationList(content)
  const additional = resumeAdditionalGroups(content)
  if (certifications.length || additional.length) {
    blocks.push({ kind: 'heading', text: 'Additional Information', gapBefore: 10 })
    if (certifications.length) blocks.push({ kind: 'bullet', text: `Certifications: ${certifications.join(', ')}`, size: 9.1, color: '#3d3d3d', gapAfter: 3 })
    for (const group of additional) blocks.push({ kind: 'bullet', text: `${group.label}: ${group.items.join(', ')}`, size: 9.1, color: '#3d3d3d', gapAfter: 3 })
  }
  return blocks
}

function createAtsPdf(content: ResumeContent, title: string): Promise<Buffer> {
  return buildPdf(title, (doc) => {
    const marginX = 48
    const width = PAGE_WIDTH - marginX * 2
    const nameText = content.fullName || title

    doc.font('Helvetica-Bold').fontSize(21).fillColor('#232323')
    let cursor = 48
    doc.text(nameText, marginX, cursor, { width, align: 'center', lineGap: 0 })
    cursor += doc.heightOfString(nameText, { width, lineGap: 0 })
    if (content.headline) {
      doc.font('Helvetica').fontSize(12.5).fillColor('#3a3a3a')
      doc.text(content.headline, marginX, cursor + 5, { width, align: 'center', lineGap: 1 })
      cursor += 5 + doc.heightOfString(content.headline, { width, lineGap: 1 })
    }
    const contact = resumeContactItems(content)
    if (contact.length) {
      const contactLine = contact.join(' | ')
      doc.font('Helvetica').fontSize(8.8).fillColor('#555555')
      doc.text(contactLine, marginX, cursor + 8, { width, align: 'center', lineGap: 1.5 })
      cursor += 8 + doc.heightOfString(contactLine, { width, lineGap: 1.5 })
    }

    const style: ColumnStyle = {
      x: marginX,
      width,
      textColor: '#333333',
      headingColor: '#222222',
      ruleColor: '#8a8a8a',
      headingSize: 12,
      headingRuleGap: 6,
      headingGapAfter: 10,
      headingLetterSpacing: 0.3,
      textSize: 9.4,
      bulletIndent: 12,
      headingRule: true,
    }
    const items = measureBlocks(doc, buildAtsBlocks(content), style)
    const firstStart = cursor + 18
    const restStart = 40
    const pages = paginateMeasured(doc, items, style, {
      firstHeight: PAGE_HEIGHT - 40 - firstStart,
      restHeight: PAGE_HEIGHT - 80,
    })
    pages.forEach((pageItems, pageIndex) => {
      if (pageIndex > 0) doc.addPage()
      drawColumn(doc, pageItems, style, pageIndex === 0 ? firstStart : restStart)
    })
  })
}

function createStandardPdf(content: ResumeContent, title: string, template: 'modern' | 'classic'): Promise<Buffer> {
  return buildPdf(title, (pdf) => {
    const themeColor = template === 'classic' ? '#475569' : '#0f766e'
    const headerAlign = template === 'classic' ? 'center' : 'left'

    pdf.font('Helvetica-Bold').fontSize(23).fillColor('#111827').text(content.fullName || title, { align: headerAlign })
    if (content.headline) pdf.moveDown(0.2).font('Helvetica').fontSize(12).fillColor(themeColor).text(content.headline, { align: headerAlign })
    const contact = resumeContactItems(content).join(' · ')
    if (contact) pdf.moveDown(0.3).fontSize(9).fillColor('#475569').text(contact, { align: headerAlign })
    pdf.moveDown(0.6)

    const skills = resumeSkillList(content)
    const sections: Array<[string, string[]]> = [
      ['PROFILE', [content.objective, content.summary].filter(Boolean)],
      ['EXPERIENCE', content.experience.flatMap((item) => [`${item.role}${item.company ? ` · ${item.company}` : ''}${item.dates ? ` · ${item.dates}` : ''}`, item.description, item.achievements])],
      ['EDUCATION', content.education.map((item) => [item.degree, item.specialization, item.school, item.dates, item.graduationYear, item.score].filter(Boolean).join(' · '))],
      ['SKILLS', skills.length ? [skills.join(' · ')] : []],
      ['PROJECTS', content.projects.flatMap((item) => [item.name, item.description, item.technologies, item.url])],
      ['CERTIFICATIONS', resumeCertificationList(content)],
      ['ADDITIONAL INFORMATION', [...content.languages, ...content.awards, ...content.achievements, ...content.internships, ...content.volunteerExperience]],
    ]
    for (const [heading, entries] of sections) {
      if (!entries.length) continue
      pdf.font('Helvetica-Bold').fontSize(11).fillColor(themeColor).text(heading, { characterSpacing: 0.8 })
      pdf.moveDown(0.25)
      for (const entry of entries) {
        pdf.font('Helvetica').fontSize(9.5).fillColor('#1f2937').text(entry, { lineGap: 2 })
        pdf.moveDown(0.25)
      }
      pdf.moveDown(0.35)
    }
  }, { top: 48, bottom: 48, left: 52, right: 52 })
}

export async function buildResumePdf(content: ResumeContent, title: string, templateInput: ResumeTemplateId | string): Promise<Buffer> {
  const template = resolveResumeTemplateId(templateInput)
  if (template === 'consultant') return createConsultantPdf(content, title)
  if (template === 'ats') return createAtsPdf(content, title)
  return createStandardPdf(content, title, template === 'classic' ? 'classic' : 'modern')
}

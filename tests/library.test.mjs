import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getLibraryBlobUrl,
  inferLibraryDocumentFormat,
  libraryDocumentFormatLabels,
  resolveLibraryDocumentFormat,
} from '../lib/library.ts'

test('normalizes saved document formats from activity details', () => {
  assert.equal(resolveLibraryDocumentFormat('pdf'), 'pdf')
  assert.equal(resolveLibraryDocumentFormat('text'), 'txt')
  assert.equal(resolveLibraryDocumentFormat('word'), 'docx')
  assert.equal(resolveLibraryDocumentFormat('excel'), 'xlsx')
  assert.equal(resolveLibraryDocumentFormat('powerpoint'), 'pptx')
  assert.equal(resolveLibraryDocumentFormat(' PPTX '), 'pptx')
  assert.equal(resolveLibraryDocumentFormat('archive'), null)
  assert.equal(resolveLibraryDocumentFormat(undefined), null)
  assert.equal(libraryDocumentFormatLabels.pdf, 'PDF document')
})

test('infers document format from filename or download URL', () => {
  assert.equal(inferLibraryDocumentFormat('quarterly-report.docx', null), 'docx')
  assert.equal(inferLibraryDocumentFormat('', 'https://x.blob.vercel-storage.com/report.xlsx?download=1'), 'xlsx')
  assert.equal(inferLibraryDocumentFormat('notes.txt', null), 'txt')
  assert.equal(inferLibraryDocumentFormat('photo.png', null), null)
})

test('only accepts blob storage URLs for saved documents', () => {
  assert.equal(getLibraryBlobUrl('https://abc.public.blob.vercel-storage.com/report.pdf'), 'https://abc.public.blob.vercel-storage.com/report.pdf')
  assert.equal(getLibraryBlobUrl('http://abc.public.blob.vercel-storage.com/report.pdf'), null)
  assert.equal(getLibraryBlobUrl('https://example.com/report.pdf'), null)
  assert.equal(getLibraryBlobUrl(null), null)
})

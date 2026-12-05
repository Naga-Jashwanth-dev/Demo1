import assert from 'node:assert/strict'
import test from 'node:test'
import { getDocumentGenerationFormat } from '../lib/chat-document-intent.ts'

const supportedFormats = [
  ['PDF', 'Create a downloadable PDF document about '],
  ['Word', 'Create a downloadable Word document about '],
  ['Excel', 'Create a downloadable Excel workbook about '],
  ['PowerPoint', 'Create a downloadable PowerPoint presentation about '],
]

for (const [label, prompt] of supportedFormats) {
  test(`routes the ${label} document picker prompt to document generation`, () => {
    assert.equal(getDocumentGenerationFormat(prompt), label === 'Word' ? 'word' : label.toLowerCase())
  })
}

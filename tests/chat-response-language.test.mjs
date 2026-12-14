import assert from 'node:assert/strict'
import test from 'node:test'
import { getChatResponseLanguageInstruction } from '../lib/speech-language.ts'

test('answers English greetings in English, including after Telugu messages', () => {
  assert.match(getChatResponseLanguageInstruction('Hi'), /English using the same Latin script used in the message/)
  assert.match(getChatResponseLanguageInstruction('hello', ['నమస్కారం']), /English using the same Latin script used in the message/)
})

test('follows Telugu script and everyday Romanized Telugu', () => {
  assert.match(getChatResponseLanguageInstruction('మీకు ఎలా సహాయం చేయగలను?'), /Telugu using the language’s native script/)
  assert.match(getChatResponseLanguageInstruction('Nenu meeku sahayam chestanu'), /Telugu using Latin script with natural WhatsApp-style Romanized Telugu/)
  assert.match(getChatResponseLanguageInstruction('thinnava'), /Telugu using Latin script with natural WhatsApp-style Romanized Telugu/)
  assert.match(getChatResponseLanguageInstruction('em chesthunnavu'), /Telugu using Latin script with natural WhatsApp-style Romanized Telugu/)
})

test('honors explicit translation target languages and script preferences', () => {
  assert.match(getChatResponseLanguageInstruction('Translate "How are you?" into Telugu'), /Telugu using the language’s native script/)
  assert.match(getChatResponseLanguageInstruction('English to Telugu: How are you?'), /Telugu using the language’s native script/)
  assert.match(getChatResponseLanguageInstruction('Translate "How are you?" to Telugu in Romanized WhatsApp style'), /Telugu using Latin script with natural WhatsApp-style Romanized Telugu/)
  assert.match(getChatResponseLanguageInstruction('Translate నమస్తే to English'), /English using the same Latin script used in the message/)
})

test('follows other languages and inherits the prior language for neutral replies', () => {
  assert.match(getChatResponseLanguageInstruction('नमस्ते'), /Hindi using the language’s native script/)
  assert.match(getChatResponseLanguageInstruction('ok', ['¿Cómo estás?']), /Spanish using the same Latin script used in the message/)
  assert.match(getChatResponseLanguageInstruction('How are you?'), /English using the same Latin script used in the message/)
})

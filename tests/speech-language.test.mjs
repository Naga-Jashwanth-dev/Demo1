import assert from 'node:assert/strict'
import test from 'node:test'
import { detectSpeechLocale, getVoicesForLocale } from '../lib/speech-language.ts'

test('detects Telugu replies and Telugu written in Latin characters', () => {
  assert.equal(detectSpeechLocale('మీకు నేను ఎలా సహాయం చేయగలను?'), 'te-IN')
  assert.equal(detectSpeechLocale('Nenu meeku sahayam chestanu'), 'te-IN')
})

test('detects other writing systems and language-specific Latin text', () => {
  assert.equal(detectSpeechLocale('नमस्ते, आप कैसे हैं?'), 'hi-IN')
  assert.equal(detectSpeechLocale('வணக்கம்'), 'ta-IN')
  assert.equal(detectSpeechLocale('こんにちは'), 'ja-JP')
  assert.equal(detectSpeechLocale('Hola, muchas gracias'), 'es-ES')
})

test('selects a voice matching the detected language instead of an English voice', () => {
  const voices = [
    { name: 'English voice', lang: 'en-US' },
    { name: 'Telugu voice', lang: 'te-IN' },
    { name: 'Telugu regional voice', lang: 'te-GB' },
  ]

  assert.deepEqual(getVoicesForLocale(voices, 'te-IN'), [voices[1]])
  assert.deepEqual(getVoicesForLocale(voices, 'te-AU'), [voices[1], voices[2]])
})

test('preserves the browser locale when text has no stronger language signal', () => {
  assert.equal(detectSpeechLocale('A short response with no distinct language markers.', 'fr-ca'), 'fr-CA')
  assert.equal(detectSpeechLocale('', 'te-in'), 'te-IN')
})

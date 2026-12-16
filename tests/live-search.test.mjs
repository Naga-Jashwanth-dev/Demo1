import assert from 'node:assert/strict'
import test from 'node:test'
import { shouldUseLiveSearch } from '../lib/ai/live-search.ts'

test('enables web search for current and breaking information requests', () => {
  for (const message of [
    'What is the latest AI news today?',
    'What is happening right now?',
    'Give me current updates about the election',
    'Find recent research about battery storage',
  ]) {
    assert.equal(shouldUseLiveSearch(message), true, message)
  }
})

test('does not use web search for general knowledge questions', () => {
  for (const message of [
    'Explain how photosynthesis works',
    'Help me write a thank-you note',
    'What is a binary search tree?',
  ]) {
    assert.equal(shouldUseLiveSearch(message), false, message)
  }
})

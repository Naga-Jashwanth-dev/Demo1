import assert from 'node:assert/strict'
import test from 'node:test'
import { maxChatConversationCharacters, maxChatHistoryMessages, selectChatHistory } from '../lib/ai/chat-history.ts'
import { buildChatSystemPrompt } from '../lib/ai/chat-system-prompt.ts'

test('chat history keeps the newest messages that fit the character budget', () => {
  const history = [
    { role: 'user', content: 'older question' },
    { role: 'assistant', content: 'older answer' },
    { role: 'user', content: 'latest question' },
    { role: 'assistant', content: 'latest answer' },
  ]

  const selected = selectChatHistory(history, 20, { maxCharacters: 50 })

  assert.deepEqual(selected.map((message) => message.content), ['latest question', 'latest answer'])
})

test('chat history drops everything when the pending message fills the budget', () => {
  const history = [{ role: 'user', content: 'previous question' }]

  assert.deepEqual(selectChatHistory(history, maxChatConversationCharacters), [])
})

test('chat history caps the number of previous messages', () => {
  const history = Array.from({ length: maxChatHistoryMessages + 5 }, (_, index) => ({
    role: index % 2 ? 'assistant' : 'user',
    content: `message ${index}`,
  }))

  const selected = selectChatHistory(history, 10)

  assert.equal(selected.length, maxChatHistoryMessages)
  assert.equal(selected.at(-1)?.content, `message ${history.length - 1}`)
  assert.equal(selected[0]?.content, `message ${history.length - maxChatHistoryMessages}`)
})

test('chat system prompt prefers sentences over tables and uses previous chat messages', () => {
  const prompt = buildChatSystemPrompt({
    administratorNames: 'Admin',
    think: false,
    utcNow: '2026-01-01T00:00:00.000Z',
    responseLanguageInstruction: '',
  })

  assert.match(prompt, /Do not use Markdown table syntax for ordinary answers/)
  assert.match(prompt, /Use a table only when the user explicitly asks for one/)
  assert.match(prompt, /earlier messages of this chat are included above/)
  assert.match(prompt, /never ask again for something they already told you/)
})

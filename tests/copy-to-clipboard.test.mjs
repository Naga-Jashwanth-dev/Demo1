import assert from 'node:assert/strict'
import test from 'node:test'
import { copyTextToClipboard } from '../lib/copy-to-clipboard.ts'

function replaceGlobal(name, value) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name)
  Object.defineProperty(globalThis, name, { configurable: true, value })
  return () => {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor)
    else delete globalThis[name]
  }
}

test('uses the modern clipboard API when it is available', async () => {
  let copiedText = ''
  const restoreNavigator = replaceGlobal('navigator', {
    clipboard: { writeText: async (text) => { copiedText = text } },
  })
  try {
    assert.equal(await copyTextToClipboard('https://www.infinitycoders-ai.cv/sample'), true)
    assert.equal(copiedText, 'https://www.infinitycoders-ai.cv/sample')
  } finally {
    restoreNavigator()
  }
})

test('falls back to a temporary textarea when clipboard permissions are unavailable', async () => {
  let selected = false
  let removed = false
  let copiedCommand = ''
  const textarea = {
    value: '',
    style: {},
    setAttribute() {},
    select() { selected = true },
    remove() { removed = true },
  }
  const restoreNavigator = replaceGlobal('navigator', {
    clipboard: { writeText: async () => { throw new Error('Permission denied') } },
  })
  const restoreDocument = replaceGlobal('document', {
    body: { appendChild() {} },
    createElement: () => textarea,
    execCommand: (command) => { copiedCommand = command; return true },
  })

  try {
    assert.equal(await copyTextToClipboard('https://www.infinitycoders-ai.cv/sample'), true)
    assert.equal(textarea.value, 'https://www.infinitycoders-ai.cv/sample')
    assert.equal(selected, true)
    assert.equal(copiedCommand, 'copy')
    assert.equal(removed, true)
  } finally {
    restoreDocument()
    restoreNavigator()
  }
})

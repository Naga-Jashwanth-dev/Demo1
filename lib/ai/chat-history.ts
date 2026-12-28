// The chat resends the most recent turns of the current conversation so follow-up
// questions keep their context, while the total prompt stays inside the character budget.
export const maxChatConversationCharacters = 20_000
export const maxChatHistoryMessages = 20

export function selectChatHistory<T extends { content: string }>(
  history: readonly T[],
  pendingContentLength: number,
  options: { maxMessages?: number; maxCharacters?: number } = {},
): T[] {
  const maxMessages = options.maxMessages ?? maxChatHistoryMessages
  const maxCharacters = options.maxCharacters ?? maxChatConversationCharacters
  const selected: T[] = []
  let remaining = maxCharacters - pendingContentLength
  if (remaining <= 0) return selected

  for (let index = history.length - 1; index >= 0 && selected.length < maxMessages; index -= 1) {
    const entry = history[index]
    if (entry.content.length > remaining) break
    selected.unshift(entry)
    remaining -= entry.content.length
  }
  return selected
}

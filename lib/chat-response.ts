export async function readAgentResponse(response: Response, onText: (text: string) => void) {
  const body = response.body
  const reader = body && typeof body.getReader === 'function' && typeof TextDecoder === 'function'
    ? body.getReader()
    : null

  if (!reader) {
    const answer = await response.text()
    onText(answer)
    return answer
  }

  const decoder = new TextDecoder()
  let answer = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      answer += decoder.decode(value, { stream: true })
      onText(answer)
    }

    answer += decoder.decode()
    onText(answer)
    return answer
  } finally {
    reader.releaseLock()
  }
}

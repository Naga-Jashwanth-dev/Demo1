export type ReadAgentResponseOptions = {
  idleTimeoutMs?: number
}

const DEFAULT_STREAM_IDLE_TIMEOUT_MS = 75_000

function readChunkWithTimeout(reader: ReadableStreamDefaultReader<Uint8Array>, idleTimeoutMs: number) {
  if (!idleTimeoutMs || !Number.isFinite(idleTimeoutMs)) return reader.read()
  let timer: ReturnType<typeof setTimeout> | undefined
  const idle = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('STREAM_IDLE_TIMEOUT')), idleTimeoutMs)
  })
  return Promise.race([reader.read(), idle]).finally(() => {
    if (timer !== undefined) clearTimeout(timer)
  })
}

export async function readAgentResponse(
  response: Response,
  onText: (text: string) => void,
  options: ReadAgentResponseOptions = {},
) {
  const body = response.body
  const reader = body && typeof body.getReader === 'function' && typeof TextDecoder === 'function'
    ? body.getReader()
    : null

  if (!reader) {
    const answer = await response.text()
    onText(answer)
    return answer
  }

  const idleTimeoutMs = options.idleTimeoutMs ?? DEFAULT_STREAM_IDLE_TIMEOUT_MS
  const decoder = new TextDecoder()
  let answer = ''

  try {
    while (true) {
      const { done, value } = await readChunkWithTimeout(reader, idleTimeoutMs)
      if (done) break
      answer += decoder.decode(value, { stream: true })
      onText(answer)
    }

    answer += decoder.decode()
    onText(answer)
    return answer
  } catch (error) {
    // A half-open connection can leave the stream waiting forever; cancel it so the UI can recover.
    void reader.cancel().catch(() => undefined)
    throw error
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // The reader is already released when the stream was cancelled.
    }
  }
}

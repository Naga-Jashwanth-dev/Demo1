type ChatModel = {
  provider: string
  modelId: string
}

// gpt-oss and Gemini 2.5 Flash/Pro spend hidden tokens reasoning before they
// emit the first visible word, which makes replies feel late. Low effort (and
// no thinking budget on Flash) lets the answer start streaming right away, while
// Think mode keeps a larger reasoning budget.
export function getChatProviderOptions(model: ChatModel, think: boolean) {
  if (model.provider.startsWith('groq')) {
    return { groq: { reasoningEffort: think ? ('medium' as const) : ('low' as const) } }
  }
  if (model.provider.startsWith('google')) {
    const thinkingBudget = model.modelId === 'gemini-2.5-flash'
      ? (think ? 512 : 0)
      : (think ? 1_024 : 128)
    return { google: { thinkingConfig: { thinkingBudget } } }
  }
  return undefined
}

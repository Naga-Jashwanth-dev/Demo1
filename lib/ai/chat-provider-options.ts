type ChatModel = {
  provider: string
  modelId: string
}

// gpt-oss and Gemini spend hidden tokens reasoning before they emit the first
// visible word, which makes replies feel late. Low effort (and minimal thinking
// on Gemini) lets the answer start streaming right away, while Think mode keeps
// a larger reasoning budget.
export function getChatProviderOptions(model: ChatModel, think: boolean) {
  if (model.provider.startsWith('groq')) {
    return { groq: { reasoningEffort: think ? ('medium' as const) : ('low' as const) } }
  }
  if (model.provider.startsWith('google')) {
    if (model.modelId.startsWith('gemini-3')) {
      // Gemini 3 models select reasoning with thinking levels and reject a zero budget.
      return { google: { thinkingConfig: { thinkingLevel: think ? ('medium' as const) : ('minimal' as const) } } }
    }
    const thinkingBudget = model.modelId === 'gemini-2.5-flash'
      ? (think ? 512 : 0)
      : (think ? 1_024 : 128)
    return { google: { thinkingConfig: { thinkingBudget } } }
  }
  return undefined
}

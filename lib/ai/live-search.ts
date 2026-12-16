const liveInformationPattern = /\b(?:today|latest|current(?:ly)?|right now|real[- ]time|breaking|news|recent|this (?:morning|afternoon|evening|week|month|year)|up[- ]to[- ]date|what(?:'s| is) happening|new updates|just happened|live (?:scores|updates|status)|price now)\b/i

export function shouldUseLiveSearch(message: string) {
  return liveInformationPattern.test(message)
}

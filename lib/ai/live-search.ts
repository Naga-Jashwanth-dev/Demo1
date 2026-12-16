const liveInformationPattern = /\b(?:today(?:'s|s)?|latest|current(?:ly)?|right now|real[- ]time|breaking|news|recent|this (?:morning|afternoon|evening|week|month|year)|up[- ]to[- ]date|what(?:'s| is) happening|new updates|just happened|live (?:scores|updates|status)|price now|(?:cricket|football|soccer|tennis|basketball) (?:match|score|result|game)|who (?:won|is winning)|score(?:card)?|weather (?:in|for)|exchange rate|stock price)\b/i

export function shouldUseLiveSearch(message: string) {
  return liveInformationPattern.test(message)
}

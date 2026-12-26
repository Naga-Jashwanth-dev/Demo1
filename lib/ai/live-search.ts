// Bare words like "current", "recent", or "score" appear in ordinary coding and
// study questions, and every false match adds a web-search round trip before
// the answer starts streaming. Match time-sensitive phrases instead.
const liveInformationPattern = new RegExp(
  [
    String.raw`\b(?:today(?:'s|s)? (?:news|weather|match|score|price|rate|updates?)|latest|right now|real[- ]time|breaking|news|this (?:morning|afternoon|evening|week|month|year)|up[- ]to[- ]date|what(?:'s| is) happening|new updates|just happened)`,
    String.raw`\b(?:live (?:scores?|updates?|status|match|game)|price now|(?:match|game|final|live) score|scorecard|(?:cricket|football|soccer|tennis|basketball) (?:match|score|result|game)|who (?:won|is winning))`,
    String.raw`\b(?:weather (?:in|for|today|tomorrow)|exchange rate|stock price)`,
    String.raw`\b(?:current(?:ly)? (?:news|updates?|events?|situation|price|prices|status|rates?|president|prime minister|ceo|leader|standings?|temperature|population|version)|recent (?:news|updates?|research|developments?|events?|stud(?:y|ies)))`,
  ].join('|'),
  'i',
)

export function shouldUseLiveSearch(message: string) {
  return liveInformationPattern.test(message)
}

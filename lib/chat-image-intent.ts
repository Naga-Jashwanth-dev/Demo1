const imageNounPattern = /\b(?:images?|pictures?|photos?|photographs?|artwork|illustrations?|wallpapers?|posters?|logos?|icons?|graphics?|portraits?|sketch(?:es)?|drawings?|paintings?|banners?|thumbnails?|avatars?)\b/i

const requestMarkerPattern = /\b(?:generate|create|make|draw|paint|illustrate|render|design|produce|give|show|send|want|need|please|wish)\b/i

const imageOfPattern = /\b(?:images?|pictures?|photos?|photographs?|artwork|illustrations?|wallpapers?|posters?|logos?|icons?|graphics?|portraits?|sketch(?:es)?|drawings?|paintings?|banners?|thumbnails?|avatars?)\s+(?:of|for|showing|with|about)\b/i

const trailingImageNounPattern = /\b(?:images?|pictures?|photos?|photographs?|artwork|illustrations?|wallpapers?|posters?|logos?|icons?|graphics?|portraits?|sketch(?:es)?|drawings?|paintings?|banners?|thumbnails?|avatars?)\s*[.!?]*\s*$/i

const visualVerbPattern = /\b(?:draw|paint|illustrate|sketch)\b/i

// Questions that ask how to make an image or discuss image tools are answered in chat, not generated.
const informationalPattern = /^(?:\s*(?:how\b|why\b|what\b|when\b|where\b|which\b|who\b|explain\b|describe\b|compare\b|define\b|tell\s+me\s+about\b))|\b(?:how\s+(?:do|can|should|would)\s+(?:i|we)|how\s+to|ways\s+to|steps\s+to|tips?\s+(?:for|on)|tutorial|guide\s+to|ideas?\s+for|prompts?\s+for|suggest|recommend|difference\s+between|best\s+(?:tools?|apps?|sites?|software))\b/i

// Image-adjacent words that describe text about an image rather than a request to generate one.
const nonGenerationPhrasePattern = /\b(?:captions?|captioning|alt\s+text|image\s+prompts?|prompts?\s+for\s+an?\s+image|describe|description|analy[sz]e|analysis|detect|recognize|ocr)\b/i

// Explicit document or office formats keep priority for the document generator.
const documentFormatPattern = /\b(?:pdf|docx?|xlsx?|pptx?|txt|excel|powerpoint|spreadsheet|workbook|slides?|slide\s+deck|presentation)\b/i

export function isImageGenerationPrompt(value: string) {
  const prompt = value.trim()
  if (!prompt || prompt.length > 5_000) return false
  if (documentFormatPattern.test(prompt)) return false
  if (informationalPattern.test(prompt)) return false
  if (nonGenerationPhrasePattern.test(prompt)) return false

  const mentionsImage = imageNounPattern.test(prompt)
  if (!mentionsImage && visualVerbPattern.test(prompt)) return true
  if (!mentionsImage) return false

  return requestMarkerPattern.test(prompt)
    || imageOfPattern.test(prompt)
    || trailingImageNounPattern.test(prompt)
}

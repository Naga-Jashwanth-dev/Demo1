import assert from 'node:assert/strict'
import test from 'node:test'
import { isImageGenerationPrompt } from '../lib/chat-image-intent.ts'

const generationPrompts = [
  'I want full image of washing machine',
  'Generate an image of a cat wearing a spacesuit',
  'create a picture of a mountain lake at sunrise',
  'Make a logo for a bakery called Crumb',
  'draw a sunset over the ocean',
  'illustrate a robot watering plants',
  'show me a photo of a red bicycle',
  'poster of a football match',
  'washing machine image',
  'Design a wallpaper with dark green leaves',
]

for (const prompt of generationPrompts) {
  test(`routes "${prompt}" to image generation`, () => {
    assert.equal(isImageGenerationPrompt(prompt), true)
  })
}

const chatPrompts = [
  'How do I make a logo in Canva?',
  'What is a logo?',
  'Suggest ideas for a poster',
  'Explain how diffusion models generate images',
  'Write a caption for this image',
  'Create an image prompt for a cat',
  'Create a PDF document about solar energy with images',
  'Create a PowerPoint presentation with product photos',
  'What tools make thumbnails?',
  '',
]

for (const prompt of chatPrompts) {
  test(`keeps "${prompt}" in chat`, () => {
    assert.equal(isImageGenerationPrompt(prompt), false)
  })
}

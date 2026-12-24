export const HACKFINITY_SITE_HOST = 'hackfinity.infinitycoders-ai.cv'
export const HACKFINITY_SITE_URL = `https://${HACKFINITY_SITE_HOST}`

export const HACKFINITY_TAGLINE = 'Hack Beyond Limits. Create Beyond Imagination.'

export const HACKFINITY_DESCRIPTION =
  'HACKFINITY is the hackathon and challenge platform created by INFINITY CODERS. Find events across AI, cybersecurity, fintech, healthtech and more, and start from problem statements that real organizers care about.'

export const HACKFINITY_SECTORS = [
  'Artificial Intelligence',
  'Machine Learning',
  'Generative AI',
  'Agentic AI',
  'Cybersecurity',
  'Computer Vision',
  'Natural Language Processing',
  'Internet of Things',
  'Robotics and Automation',
  'Fintech',
  'Healthtech',
  'Agritech',
  'Edtech',
  'Smart Cities',
  'Big Data and Data Science',
  'Cloud Computing and DevOps',
  'Disaster Management',
] as const

export const HACKFINITY_FEATURES = [
  {
    title: 'Explore by sector',
    description: `Pick a sector to see every published event in it, across ${HACKFINITY_SECTORS.length} fields from AI to disaster management.`,
  },
  {
    title: 'Problem statements',
    description: 'Start from real problem statements with clear briefs, difficulty levels, and suggested technology stacks.',
  },
  {
    title: 'Upcoming events',
    description: 'Organizer submissions appear once the HACKFINITY team reviews and approves them.',
  },
  {
    title: 'Host a hackathon',
    description: 'Organizers apply once, get reviewed by the HACKFINITY team, and then publish events to students across the platform.',
  },
] as const

export type AppBuilderPreset = {
  id: string
  label: string
  title: string
  prompt: string
}

export const APP_BUILDER_PRESETS: AppBuilderPreset[] = [
  {
    id: 'social',
    label: 'Social media',
    title: 'Social feed app',
    prompt: 'Build a modern Instagram-style social media app with a home feed, stories row, post composer, likes, comments, explore grid, profile page with tabs, follow suggestions, and notifications.',
  },
  {
    id: 'chat',
    label: 'Chat & messaging',
    title: 'Chat app',
    prompt: 'Build a polished WhatsApp-style messaging app with a conversation list, search, unread badges, chat thread with message bubbles, typing indicator, emoji reactions, attachments, and a contact profile panel.',
  },
  {
    id: 'video',
    label: 'Video streaming',
    title: 'Video streaming app',
    prompt: 'Build a Netflix-style video streaming app with browse rows, search, rich show and movie cards, a watch view with player controls and progress, and personalized recommendations.',
  },
  {
    id: 'music',
    label: 'Music player',
    title: 'Music streaming app',
    prompt: 'Build a Spotify-style music streaming app with a sidebar library, home shelves, playlist detail, search, queue, and a persistent bottom player with play/pause, seek bar, shuffle, and repeat.',
  },
  {
    id: 'commerce',
    label: 'Online store',
    title: 'Online store',
    prompt: 'Build a premium e-commerce storefront with a sticky navbar and search, cart badge, hero banner, category filters, product grid with ratings and prices, product quick view, and a slide-over cart with quantity controls and a demo checkout summary.',
  },
  {
    id: 'dashboard',
    label: 'SaaS dashboard',
    title: 'Analytics dashboard',
    prompt: 'Build a professional SaaS analytics dashboard with a collapsible sidebar, KPI cards, inline SVG area and bar charts, date-range and segment filters, a sortable data table, and an activity feed.',
  },
  {
    id: 'project',
    label: 'Project manager',
    title: 'Project manager',
    prompt: 'Build a Trello-style project management app with kanban columns, task cards showing priority, labels, assignee, and due date, drag or status changes, quick add, search and filters, and a task detail modal.',
  },
  {
    id: 'learning',
    label: 'Learning platform',
    title: 'Learning platform',
    prompt: 'Build a Coursera-style learning platform with a course catalog, category filters, course detail, lesson list, progress tracking, notes, and a quiz with instant feedback.',
  },
  {
    id: 'food',
    label: 'Food delivery',
    title: 'Food delivery app',
    prompt: 'Build a food delivery app like Uber Eats with restaurant discovery, cuisine filters, restaurant menu, cart with quantity controls, delivery options, and an order confirmation flow.',
  },
  {
    id: 'travel',
    label: 'Travel booking',
    title: 'Travel booking app',
    prompt: 'Build an Airbnb-style travel booking app with search for dates and guests, filter chips, listing cards, a detail gallery, availability calendar, and a reservation summary with confirmation.',
  },
  {
    id: 'fitness',
    label: 'Fitness tracker',
    title: 'Fitness tracker',
    prompt: 'Build a fitness tracking app with a dashboard of daily metrics, activity rings and weekly charts, workout plans, an active workout timer, logging forms, goals, and progress history.',
  },
  {
    id: 'finance',
    label: 'Personal finance',
    title: 'Personal finance app',
    prompt: 'Build a personal finance app with account balance cards, a transaction list with search and category filters, an inline SVG spending chart, budget progress bars, and an add-transaction form with validation and live totals.',
  },
  {
    id: 'ai',
    label: 'AI assistant',
    title: 'AI assistant app',
    prompt: 'Build a ChatGPT-style AI assistant interface with a conversation sidebar, chat thread with formatted answers, suggested prompts, model picker, simulated streaming responses, and settings.',
  },
  {
    id: 'crm',
    label: 'CRM & admin',
    title: 'CRM dashboard',
    prompt: 'Build a modern CRM with a searchable sortable contacts table, filters, a sales pipeline board, a detail drawer, create and edit forms with validation, and revenue summary charts.',
  },
  {
    id: 'booking',
    label: 'Scheduling',
    title: 'Appointment booking app',
    prompt: 'Build a Calendly-style appointment booking app with bookable event types, a calendar with available date and time slots, a booking form, confirmation screen, and a list of upcoming bookings.',
  },
  {
    id: 'game',
    label: 'Game',
    title: 'Canvas game',
    prompt: 'Build a polished HTML5 canvas game with a start screen, 60fps gameplay loop, score and lives HUD, keyboard and on-screen controls, pause and restart, and a saved high score.',
  },
]

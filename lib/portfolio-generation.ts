import { z } from 'zod'

// Strict JSON-schema providers require every property to be listed in `required`,
// so generated portfolios must not rely on Zod defaults or optional fields here.
export const portfolioProfileSchema = z.object({
  name: z.string().min(1).max(100),
  title: z.string().min(1).max(140),
  location: z.string().max(100),
  summary: z.string().min(1).max(900),
  contactLinks: z.array(z.object({ label: z.string().min(1).max(100), value: z.string().min(1).max(400) })).max(40),
  experience: z.array(z.object({ role: z.string().max(180), company: z.string().max(180), dates: z.string().max(100), description: z.string().max(1400) })).max(100),
  skills: z.array(z.string().max(100)).max(200),
  education: z.array(z.object({ degree: z.string().max(180), school: z.string().max(180), dates: z.string().max(100) })).max(100),
  highlights: z.array(z.object({ title: z.string().max(180), evidence: z.string().max(1400) })).max(100),
  certifications: z.array(z.object({
    title: z.string().max(180),
    issuer: z.string().max(180),
    issueDate: z.string().max(100),
  })).max(50),
  additionalSections: z.array(z.object({
    title: z.string().min(1).max(100),
    entries: z.array(z.string().min(1).max(1200)).min(1).max(100),
  })).max(100),
})

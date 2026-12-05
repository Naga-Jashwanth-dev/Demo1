import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decryptDataBackup, encryptDataBackup } from '../lib/data-backup.ts'
import { emptyResumeContent } from '../lib/resume-builder.ts'

const timestamp = '2026-11-26T12:00:00.000Z'
const userId = '00000000-0000-4000-8000-000000000001'

function createArchive(includeBilling = true) {
  const archive = {
    format: 'infinity-coders-data-backup',
    version: 1,
    createdAt: timestamp,
    accounts: [{
      sourceUserId: userId,
      email: 'admin@example.com',
      name: 'Workspace Admin',
      createdAt: timestamp,
      updatedAt: timestamp,
      emailVerified: true,
      role: 'admin',
    }],
    credentialAccounts: [{
      sourceUserId: userId,
      accountId: userId,
      passwordHash: 'stored-password-hash',
      createdAt: timestamp,
      updatedAt: timestamp,
    }],
    profiles: [],
    conversations: [],
    messages: [],
    activities: [],
    portfolios: [],
    resumes: [{
      sourceId: '00000000-0000-4000-8000-000000000002',
      sourceOwnerUserId: userId,
      sourceCreatedByUserId: userId,
      title: 'Sample resume',
      content: { ...emptyResumeContent, fullName: 'Alex Candidate' },
      jobDescription: null,
      atsScore: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    }],
    portfolioTemplates: [{
      slug: 'gemini-editorial',
      name: 'Gemini Editorial',
      description: 'Editorial portfolio layout',
      layoutStyle: 'editorial',
      availablePlans: ['FREE', 'GO', 'PRO', 'PREMIUM'],
      enabledForNewPortfolios: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    }],
  }

  if (includeBilling) {
    Object.assign(archive, {
      membershipPlans: [{
        code: 'pro',
        displayName: 'Pro',
        description: 'Pro plan',
        monthlyPrice: 199,
        yearlyPrice: 1990,
        currency: 'INR',
        monthlyChatLimit: 100,
        monthlyPortfolioLimit: 10,
        monthlyDocumentLimit: 20,
        monthlyImageLimit: 20,
        monthlyResumeLimit: 12,
        allowAiChat: true,
        allowPortfolioBuilder: true,
        allowDocumentAnalysis: true,
        allowImageGeneration: true,
        allowFileUploads: true,
        allowAdvancedModels: true,
        allowAgentTools: true,
        isActive: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      }],
      memberships: [{
        sourceUserId: userId,
        planCode: 'pro',
        status: 'active',
        startsAt: timestamp,
        endsAt: null,
        billingInterval: 'monthly',
        razorpaySubscriptionId: 'sub_example',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        sourceUpdatedByUserId: userId,
        createdAt: timestamp,
        updatedAt: timestamp,
      }],
      membershipUsage: [{
        sourceUserId: userId,
        periodStart: '2026-11-01',
        metric: 'chat',
        usageCount: 3,
        updatedAt: timestamp,
      }],
      razorpayPlanMappings: [{
        planCode: 'pro',
        billingInterval: 'monthly',
        amountMinor: 19900,
        currency: 'INR',
        razorpayPlanId: 'plan_example',
        createdAt: timestamp,
      }],
    })
  }

  return archive
}

test('encrypted backups preserve password hashes and billing data without exposing them', async () => {
  const archive = createArchive()
  const passphrase = 'a strong backup passphrase'
  const encrypted = await encryptDataBackup(archive, passphrase)

  assert.equal(encrypted.includes('stored-password-hash'), false)
  assert.deepEqual(await decryptDataBackup(encrypted, passphrase), archive)
})

test('legacy version-one backups without billing fields remain restorable', async () => {
  const archive = createArchive(false)
  const encrypted = await encryptDataBackup(archive, 'a strong backup passphrase')

  assert.deepEqual(await decryptDataBackup(encrypted, 'a strong backup passphrase'), archive)
})

test('encrypted backups reject an incorrect passphrase', async () => {
  const encrypted = await encryptDataBackup(createArchive(), 'a strong backup passphrase')

  await assert.rejects(() => decryptDataBackup(encrypted, 'a different backup passphrase'))
})

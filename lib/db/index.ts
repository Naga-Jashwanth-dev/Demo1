import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const globalForDb = globalThis as typeof globalThis & { pgPool?: Pool }

function resolvePoolMax() {
  const configured = Number(process.env.DATABASE_POOL_MAX)
  if (Number.isFinite(configured) && configured > 0) return Math.min(50, Math.max(1, Math.floor(configured)))
  return 10
}

function createPool() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: resolvePoolMax(),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
    allowExitOnIdle: true,
    application_name: 'infinity-coders-ai',
  })
  // A serverless host can drop idle connections at any time; without this listener the
  // pool emits an unhandled 'error' event that can crash the whole server process.
  pool.on('error', (error) => {
    console.error('PostgreSQL idle client error:', { message: error.message })
  })
  return pool
}

export const pool = globalForDb.pgPool ?? createPool()
globalForDb.pgPool = pool

export const db = drizzle(pool, { schema })

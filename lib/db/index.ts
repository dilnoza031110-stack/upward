import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'

const connectionString = process.env.SUPABASE_DB_URL ?? process.env.DATABASE_URL

export const pool = new Pool({ connectionString })
export const db = drizzle(pool)

import 'server-only'

import { and, eq, isNull, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { profilePreferences, user, wallets } from '@/lib/db/schema'

export function getWeekStart(date = new Date()) {
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const day = monday.getUTCDay()
  monday.setUTCDate(monday.getUTCDate() - ((day + 6) % 7))
  return monday.toISOString().slice(0, 10)
}

export async function ensureWallet(userId: string) {
  const weekStart = getWeekStart()
  return db.transaction(async (tx) => {
    await tx.insert(wallets).values({ userId, weekStart }).onConflictDoNothing()
    const [current] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).for('update').limit(1)
    if (current.weekStart < weekStart) {
      const [reset] = await tx.update(wallets)
        .set({ weeklyGp: 0, weeklyGpPenalty: 0, weekStart, updatedAt: new Date() })
        .where(and(eq(wallets.userId, userId), lt(wallets.weekStart, weekStart)))
        .returning()
      return reset ?? current
    }
    return current
  })
}

export async function ensurePreferences(userId: string) {
  const [account] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  if (!account) throw new Error('Account not found')
  const baseUsername = account.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'upward'
  const username = `${baseUsername}-${userId.slice(-8).toLowerCase()}`
  await db.insert(profilePreferences).values({ userId, username }).onConflictDoNothing()
  const [preferences] = await db.select().from(profilePreferences)
    .where(eq(profilePreferences.userId, userId))
    .limit(1)
  if (!preferences) throw new Error('Could not load profile preferences')
  if (!preferences.username) {
    const [updated] = await db.update(profilePreferences)
      .set({ username, updatedAt: new Date() })
      .where(and(eq(profilePreferences.userId, userId), isNull(profilePreferences.username)))
      .returning()
    return updated ?? { ...preferences, username }
  }
  return preferences
}

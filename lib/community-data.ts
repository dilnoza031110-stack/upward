import 'server-only'

import { and, asc, eq, gte, lte } from 'drizzle-orm'
import { db } from '@/lib/db'
import { liveAttendance, liveSessions, user, wallets } from '@/lib/db/schema'
import { getWeekStart } from '@/lib/upward-data'
import type { CommunityAttendanceStatus, CommunitySessionRecord } from '@/lib/types'

export const COMMUNITY_JOIN_WINDOW_MS = 60_000
export const COMMUNITY_HEARTBEAT_GRACE_MS = 45_000
export const COMMUNITY_EARLY_EXIT_PENALTY_GP = 5

export async function isFirstAccountAdmin(userId: string) {
  const [firstAccount] = await db.select({ id: user.id })
    .from(user)
    .orderBy(asc(user.createdAt), asc(user.id))
    .limit(1)
  return firstAccount?.id === userId
}

export async function settleEndedCommunityAttendance(userId: string) {
  const now = new Date()
  const records = await db.select({
    sessionId: liveSessions.id,
    startsAt: liveSessions.startsAt,
    durationMinutes: liveSessions.durationMinutes,
  })
    .from(liveAttendance)
    .innerJoin(liveSessions, eq(liveAttendance.sessionId, liveSessions.id))
    .where(and(eq(liveAttendance.userId, userId), eq(liveAttendance.status, 'joined')))

  for (const record of records) {
    const endsAt = new Date(record.startsAt.getTime() + record.durationMinutes * 60_000)
    if (endsAt <= now) await settleCommunityAttendance(record.sessionId, userId)
  }
}

export async function settleCommunityAttendance(sessionId: number, userId: string) {
  return db.transaction(async (tx) => {
    const [session] = await tx.select().from(liveSessions)
      .where(eq(liveSessions.id, sessionId))
      .for('update')
      .limit(1)
    const [attendance] = await tx.select().from(liveAttendance)
      .where(and(eq(liveAttendance.sessionId, sessionId), eq(liveAttendance.userId, userId)))
      .for('update')
      .limit(1)
    if (!session || !attendance || attendance.status !== 'joined') return attendance?.status ?? null

    const now = new Date()
    const endsAt = new Date(session.startsAt.getTime() + session.durationMinutes * 60_000)
    if (now < endsAt) return attendance.status

    const stayedUntilEnd = attendance.lastSeenAt.getTime() >= endsAt.getTime() - COMMUNITY_HEARTBEAT_GRACE_MS
    const weekStart = getWeekStart(now)
    await tx.insert(wallets).values({ userId, weekStart }).onConflictDoNothing()
    const [wallet] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).for('update').limit(1)
    const currentWeekGp = wallet.weekStart < weekStart ? 0 : wallet.weeklyGp
    const currentWeekPenalty = wallet.weekStart < weekStart ? 0 : wallet.weeklyGpPenalty

    if (stayedUntilEnd) {
      await tx.update(wallets).set({
        coins: wallet.coins + session.rewardCoins,
        weeklyGp: currentWeekGp + session.rewardGp,
        weeklyGpPenalty: currentWeekPenalty,
        lifetimeGp: wallet.lifetimeGp + session.rewardGp,
        weekStart,
        updatedAt: now,
      }).where(eq(wallets.userId, userId))
      await tx.update(liveAttendance).set({ status: 'completed', rewardApplied: true, leftAt: endsAt })
        .where(eq(liveAttendance.id, attendance.id))
      return 'completed' satisfies CommunityAttendanceStatus
    }

    await tx.update(wallets).set({
      weeklyGp: currentWeekGp,
      weeklyGpPenalty: currentWeekPenalty + COMMUNITY_EARLY_EXIT_PENALTY_GP,
      weekStart,
      updatedAt: now,
    }).where(eq(wallets.userId, userId))
    await tx.update(liveAttendance).set({ status: 'left-early', penaltyApplied: true, leftAt: attendance.lastSeenAt })
      .where(eq(liveAttendance.id, attendance.id))
    return 'left-early' satisfies CommunityAttendanceStatus
  })
}

export async function getCommunitySnapshot(userId: string) {
  await settleEndedCommunityAttendance(userId)
  const isAdmin = await isFirstAccountAdmin(userId)
  const now = new Date()
  const from = new Date(now.getTime() - 24 * 60 * 60_000)
  const planningDays = isAdmin ? 90 : 14
  const until = new Date(now.getTime() + planningDays * 24 * 60 * 60_000)
  const rows = await db.select({
    id: liveSessions.id,
    title: liveSessions.title,
    description: liveSessions.description,
    startsAt: liveSessions.startsAt,
    durationMinutes: liveSessions.durationMinutes,
    rewardGp: liveSessions.rewardGp,
    rewardCoins: liveSessions.rewardCoins,
    cancelled: liveSessions.cancelled,
    myAttendanceStatus: liveAttendance.status,
    joinedAt: liveAttendance.joinedAt,
    lastSeenAt: liveAttendance.lastSeenAt,
    leftAt: liveAttendance.leftAt,
  })
    .from(liveSessions)
    .leftJoin(liveAttendance, and(eq(liveAttendance.sessionId, liveSessions.id), eq(liveAttendance.userId, userId)))
    .where(and(gte(liveSessions.startsAt, from), lte(liveSessions.startsAt, until)))
    .orderBy(asc(liveSessions.startsAt))

  const sessions: CommunitySessionRecord[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    startsAt: row.startsAt.toISOString(),
    durationMinutes: row.durationMinutes,
    rewardGp: row.rewardGp,
    rewardCoins: row.rewardCoins,
    cancelled: row.cancelled,
    myAttendanceStatus: row.myAttendanceStatus as CommunityAttendanceStatus | null,
    joinedAt: row.joinedAt?.toISOString() ?? null,
    lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
    leftAt: row.leftAt?.toISOString() ?? null,
  }))
  return { isAdmin, sessions }
}

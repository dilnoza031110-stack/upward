'use server'

import { and, asc, desc, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { liveAttendance, liveSessions, user, wallets } from '@/lib/db/schema'
import { COMMUNITY_EARLY_EXIT_PENALTY_GP, COMMUNITY_JOIN_WINDOW_MS, isFirstAccountAdmin, settleCommunityAttendance, settleEndedCommunityAttendance } from '@/lib/community-data'
import { getWeekStart } from '@/lib/upward-data'
import type { CommunityAttendanceStatus, CommunityParticipantRecord, CommunitySessionRecord } from '@/lib/types'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

async function requireCommunityAdmin() {
  const userId = await getUserId()
  if (!(await isFirstAccountAdmin(userId))) throw new Error('Admin access required')
  return userId
}

function validateSessionInput(input: { title: string; description: string; startsAt: string; durationMinutes: number; rewardGp: number; rewardCoins: number }) {
  const title = input.title.trim()
  const description = input.description.trim()
  const startsAt = new Date(input.startsAt)
  if (title.length < 3 || title.length > 90) throw new Error('Invalid activity title')
  if (description.length > 500) throw new Error('Activity description is too long')
  if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now() + 60_000) throw new Error('Choose a start time at least one minute from now')
  if (startsAt.getTime() > Date.now() + 90 * 24 * 60 * 60_000) throw new Error('Activities can only be scheduled within 90 days')
  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 5 || input.durationMinutes > 240) throw new Error('Invalid activity duration')
  if (!Number.isInteger(input.rewardGp) || input.rewardGp < 0 || input.rewardGp > 1000) throw new Error('Invalid GP reward')
  if (!Number.isInteger(input.rewardCoins) || input.rewardCoins < 0 || input.rewardCoins > 1000) throw new Error('Invalid Coin reward')
  return { title, description, startsAt }
}

function serializeSession(session: typeof liveSessions.$inferSelect): CommunitySessionRecord {
  return {
    id: session.id,
    title: session.title,
    description: session.description,
    startsAt: session.startsAt.toISOString(),
    durationMinutes: session.durationMinutes,
    rewardGp: session.rewardGp,
    rewardCoins: session.rewardCoins,
    cancelled: session.cancelled,
    myAttendanceStatus: null,
    joinedAt: null,
    lastSeenAt: null,
    leftAt: null,
  }
}

export async function createCommunitySession(input: { title: string; description: string; startsAt: string; durationMinutes: number; rewardGp: number; rewardCoins: number }) {
  const userId = await requireCommunityAdmin()
  const values = validateSessionInput(input)
  const [session] = await db.insert(liveSessions).values({ ...values, createdBy: userId, durationMinutes: input.durationMinutes, rewardGp: input.rewardGp, rewardCoins: input.rewardCoins }).returning()
  revalidatePath('/')
  return serializeSession(session)
}

export async function editCommunitySession(sessionId: number, input: { title: string; description: string; startsAt: string; durationMinutes: number; rewardGp: number; rewardCoins: number }) {
  await requireCommunityAdmin()
  if (!Number.isInteger(sessionId) || sessionId < 1) throw new Error('Invalid activity')
  const values = validateSessionInput(input)
  const [existing] = await db.select({ startsAt: liveSessions.startsAt, cancelled: liveSessions.cancelled })
    .from(liveSessions)
    .where(eq(liveSessions.id, sessionId))
    .limit(1)
  if (!existing) throw new Error('Activity not found')
  if (existing.cancelled || existing.startsAt <= new Date()) throw new Error('Only upcoming activities can be edited')
  const [session] = await db.update(liveSessions)
    .set({ ...values, durationMinutes: input.durationMinutes, rewardGp: input.rewardGp, rewardCoins: input.rewardCoins, updatedAt: new Date() })
    .where(eq(liveSessions.id, sessionId))
    .returning()
  revalidatePath('/')
  return serializeSession(session)
}

export async function cancelCommunitySession(sessionId: number) {
  await requireCommunityAdmin()
  if (!Number.isInteger(sessionId) || sessionId < 1) throw new Error('Invalid activity')
  const [session] = await db.select().from(liveSessions).where(eq(liveSessions.id, sessionId)).limit(1)
  if (!session) throw new Error('Activity not found')
  if (session.startsAt <= new Date()) throw new Error('Started activities cannot be cancelled')
  const [cancelled] = await db.update(liveSessions)
    .set({ cancelled: true, updatedAt: new Date() })
    .where(eq(liveSessions.id, sessionId))
    .returning()
  revalidatePath('/')
  return serializeSession(cancelled)
}

export async function generateDailyCommunitySchedule() {
  const userId = await requireCommunityAdmin()
  const templates = [
    { title: 'Morning Focus Sprint', description: 'Start the day with one calm, focused study block.', hour: 8, minute: 0, durationMinutes: 25, rewardGp: 20, rewardCoins: 10 },
    { title: 'Midday Study Circle', description: 'Work quietly alongside other learners and keep your momentum.', hour: 12, minute: 30, durationMinutes: 45, rewardGp: 38, rewardCoins: 15 },
    { title: 'Afternoon Deep Work', description: 'Choose one priority and give it your full attention.', hour: 16, minute: 30, durationMinutes: 45, rewardGp: 38, rewardCoins: 15 },
    { title: 'Evening Reset', description: 'Close the day with a short review and a fresh plan.', hour: 20, minute: 0, durationMinutes: 20, rewardGp: 20, rewardCoins: 10 },
  ]
  const now = new Date()
  const added = await db.transaction(async (tx) => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('update').limit(1)
    const created: Array<typeof liveSessions.$inferSelect> = []
    for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
      const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + dayOffset))
      for (const template of templates) {
        const startsAt = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), template.hour, template.minute))
        if (startsAt.getTime() < Date.now() + COMMUNITY_JOIN_WINDOW_MS) continue
        const [exists] = await tx.select({ id: liveSessions.id }).from(liveSessions)
          .where(and(eq(liveSessions.title, template.title), eq(liveSessions.startsAt, startsAt)))
          .limit(1)
        if (exists) continue
        const [session] = await tx.insert(liveSessions).values({
          title: template.title,
          description: template.description,
          startsAt,
          durationMinutes: template.durationMinutes,
          rewardGp: template.rewardGp,
          rewardCoins: template.rewardCoins,
          createdBy: userId,
        }).returning()
        created.push(session)
      }
    }
    return created
  })
  revalidatePath('/')
  return added.map(serializeSession)
}

export async function joinCommunitySession(sessionId: number) {
  const userId = await getUserId()
  if (!Number.isInteger(sessionId) || sessionId < 1) throw new Error('Invalid activity')
  await settleEndedCommunityAttendance(userId)
  const attendance = await db.transaction(async (tx) => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('update').limit(1)
    const [existing] = await tx.select().from(liveAttendance)
      .where(and(eq(liveAttendance.sessionId, sessionId), eq(liveAttendance.userId, userId)))
      .for('update')
      .limit(1)
    if (existing?.status === 'joined') return existing
    if (existing) throw new Error('You have already completed this activity')
    const [activeAttendance] = await tx.select({ sessionId: liveAttendance.sessionId }).from(liveAttendance)
      .where(and(eq(liveAttendance.userId, userId), eq(liveAttendance.status, 'joined')))
      .limit(1)
    if (activeAttendance) throw new Error('Finish or leave your current activity before joining another')

    const [session] = await tx.select().from(liveSessions).where(eq(liveSessions.id, sessionId)).for('update').limit(1)
    if (!session || session.cancelled) throw new Error('Activity unavailable')
    const now = new Date()
    const startsAt = session.startsAt.getTime()
    const endsAt = startsAt + session.durationMinutes * 60_000
    if (now.getTime() < startsAt) throw new Error('The activity has not started yet')
    if (now.getTime() > startsAt + COMMUNITY_JOIN_WINDOW_MS) throw new Error('The on-time join window has closed')
    if (now.getTime() >= endsAt) throw new Error('The activity has ended')

    const [created] = await tx.insert(liveAttendance).values({
      sessionId,
      userId,
      joinedAt: now,
      lastSeenAt: now,
    }).returning()
    return created
  })
  revalidatePath('/')
  return { status: attendance.status as CommunityAttendanceStatus, joinedAt: attendance.joinedAt.toISOString(), lastSeenAt: attendance.lastSeenAt.toISOString() }
}

export async function heartbeatCommunitySession(sessionId: number) {
  const userId = await getUserId()
  const [session] = await db.select().from(liveSessions).where(eq(liveSessions.id, sessionId)).limit(1)
  if (!session) throw new Error('Activity not found')
  const now = new Date()
  const endsAt = new Date(session.startsAt.getTime() + session.durationMinutes * 60_000)
  if (now >= endsAt) return { status: await settleCommunityAttendance(sessionId, userId), lastSeenAt: null }
  if (session.cancelled || now < session.startsAt) throw new Error('Activity is not live')
  const [attendance] = await db.update(liveAttendance)
    .set({ lastSeenAt: now })
    .where(and(eq(liveAttendance.sessionId, sessionId), eq(liveAttendance.userId, userId), eq(liveAttendance.status, 'joined')))
    .returning({ lastSeenAt: liveAttendance.lastSeenAt })
  if (!attendance) throw new Error('Attendance is not active')
  return { status: 'joined' as const, lastSeenAt: attendance.lastSeenAt.toISOString() }
}

export async function leaveCommunitySession(sessionId: number) {
  const userId = await getUserId()
  const [session] = await db.select().from(liveSessions).where(eq(liveSessions.id, sessionId)).limit(1)
  if (!session) throw new Error('Activity not found')
  const now = new Date()
  const endsAt = new Date(session.startsAt.getTime() + session.durationMinutes * 60_000)
  if (now >= endsAt) return { status: await settleCommunityAttendance(sessionId, userId) }

  const status = await db.transaction(async (tx) => {
    const [attendance] = await tx.select().from(liveAttendance)
      .where(and(eq(liveAttendance.sessionId, sessionId), eq(liveAttendance.userId, userId)))
      .for('update')
      .limit(1)
    if (!attendance) throw new Error('Attendance not found')
    if (attendance.status !== 'joined') return attendance.status

    const weekStart = getWeekStart(now)
    await tx.insert(wallets).values({ userId, weekStart }).onConflictDoNothing()
    const [wallet] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).for('update').limit(1)
    const currentWeeklyGp = wallet.weekStart < weekStart ? 0 : wallet.weeklyGp
    const currentPenalty = wallet.weekStart < weekStart ? 0 : wallet.weeklyGpPenalty
    await tx.update(wallets).set({
      weeklyGp: currentWeeklyGp,
      weeklyGpPenalty: currentPenalty + COMMUNITY_EARLY_EXIT_PENALTY_GP,
      weekStart,
      updatedAt: now,
    }).where(eq(wallets.userId, userId))
    await tx.update(liveAttendance).set({ status: 'left-early', leftAt: now, penaltyApplied: true })
      .where(eq(liveAttendance.id, attendance.id))
    return 'left-early' as const
  })
  revalidatePath('/')
  return { status }
}

export async function completeCommunitySession(sessionId: number) {
  const userId = await getUserId()
  const status = await settleCommunityAttendance(sessionId, userId)
  if (status === 'joined') throw new Error('Activity has not finished yet')
  revalidatePath('/')
  return { status }
}

export async function getCommunityAttendance(sessionId: number): Promise<CommunityParticipantRecord[]> {
  await requireCommunityAdmin()
  if (!Number.isInteger(sessionId) || sessionId < 1) throw new Error('Invalid activity')
  const rows = await db.select({
    name: user.name,
    status: liveAttendance.status,
    joinedAt: liveAttendance.joinedAt,
    lastSeenAt: liveAttendance.lastSeenAt,
    leftAt: liveAttendance.leftAt,
  })
    .from(liveAttendance)
    .innerJoin(user, eq(liveAttendance.userId, user.id))
    .where(eq(liveAttendance.sessionId, sessionId))
    .orderBy(asc(liveAttendance.joinedAt))
  return rows.map((row) => ({
    name: row.name,
    status: row.status as CommunityAttendanceStatus,
    joinedAt: row.joinedAt.toISOString(),
    lastSeenAt: row.lastSeenAt.toISOString(),
    leftAt: row.leftAt?.toISOString() ?? null,
  }))
}

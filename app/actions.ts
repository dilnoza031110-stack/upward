'use server'

import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { avatarCatalog, getAvatarCost } from '@/lib/avatar-catalog'
import { db } from '@/lib/db'
import { activeFocus, avatarUnlocks, focusSessions, profilePreferences, tasks, user, wallets } from '@/lib/db/schema'
import { getWeekStart, ensureWallet } from '@/lib/upward-data'
import { getFocusReward } from '@/lib/rewards'
import type { LeaderboardPeriod } from '@/lib/types'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

function serializeTask(task: typeof tasks.$inferSelect) {
  return {
    ...task,
    dueAt: task.dueAt?.toISOString() ?? null,
    scheduledDate: task.scheduledDate ?? null,
    completedAt: task.completedAt?.toISOString() ?? null,
    createdAt: task.createdAt.toISOString(),
  }
}

function serializeActiveFocus(session: typeof activeFocus.$inferSelect) {
  return {
    ...session,
    startedAt: session.startedAt.toISOString(),
    pausedAt: session.pausedAt?.toISOString() ?? null,
  }
}

function serializeWallet(wallet: typeof wallets.$inferSelect) {
  return {
    coins: wallet.coins,
    weeklyGp: wallet.weeklyGp - wallet.weeklyGpPenalty,
    lifetimeGp: wallet.lifetimeGp,
    weekStart: wallet.weekStart,
    showOnLeaderboard: wallet.showOnLeaderboard,
  }
}

export async function createTask(input: {
  title: string
  category: string
  priority: string
  scheduledDate: string
  estimatedMinutes: number
}) {
  const userId = await getUserId()
  const title = input.title.trim()
  const allowedCategories = ['Study', 'Personal', 'Health', 'Work']
  const allowedPriorities = ['low', 'medium', 'high']
  const scheduledDate = input.scheduledDate || new Date().toISOString().slice(0, 10)
  if (title.length < 2 || title.length > 120) throw new Error('Invalid task title')
  if (!allowedCategories.includes(input.category)) throw new Error('Invalid category')
  if (!allowedPriorities.includes(input.priority)) throw new Error('Invalid priority')
  if (!Number.isInteger(input.estimatedMinutes) || input.estimatedMinutes < 5 || input.estimatedMinutes > 480) throw new Error('Invalid time estimate')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate) || Number.isNaN(new Date(`${scheduledDate}T00:00:00.000Z`).getTime())) throw new Error('Invalid scheduled date')

  const [task] = await db.insert(tasks).values({
    userId,
    title,
    category: input.category,
    priority: input.priority,
    dueAt: new Date(`${scheduledDate}T12:00:00.000Z`),
    scheduledDate,
    estimatedMinutes: input.estimatedMinutes,
  }).returning()
  revalidatePath('/')
  return serializeTask(task)
}

export async function deleteTask(id: number) {
  const userId = await getUserId()
  if (!Number.isInteger(id) || id < 1) throw new Error('Invalid task')
  const [active] = await db.select({ id: activeFocus.id })
    .from(activeFocus)
    .where(and(eq(activeFocus.userId, userId), eq(activeFocus.taskId, id)))
    .limit(1)
  if (active) throw new Error('Pause or reset this focus session before deleting its task')
  const [deleted] = await db.delete(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
    .returning({ id: tasks.id })
  if (!deleted) throw new Error('Task not found')
  revalidatePath('/')
  return deleted
}

export async function startFocusSession(input: { goalMinutes: number; taskId: number | null }) {
  const userId = await getUserId()
  const allowedGoals = [15, 20, 25, 45, 60]
  if (!allowedGoals.includes(input.goalMinutes)) throw new Error('Invalid focus goal')
  if (input.taskId !== null && (!Number.isInteger(input.taskId) || input.taskId < 1)) throw new Error('Invalid task')

  const [existing] = await db.select().from(activeFocus).where(eq(activeFocus.userId, userId)).limit(1)
  if (existing) return serializeActiveFocus(existing)

  if (input.taskId !== null) {
    const [task] = await db.select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.id, input.taskId), eq(tasks.userId, userId), eq(tasks.completed, false)))
      .limit(1)
    if (!task) throw new Error('Task not found or already completed')
  }

  const [created] = await db.insert(activeFocus).values({
    id: crypto.randomUUID(),
    userId,
    taskId: input.taskId,
    goalMinutes: input.goalMinutes,
    startedAt: new Date(),
  }).onConflictDoNothing({ target: activeFocus.userId }).returning()
  if (!created) {
    const [current] = await db.select().from(activeFocus).where(eq(activeFocus.userId, userId)).limit(1)
    if (!current) throw new Error('Could not start focus session')
    return serializeActiveFocus(current)
  }
  revalidatePath('/')
  return serializeActiveFocus(created)
}

export async function pauseFocusSession(sessionId: string) {
  const userId = await getUserId()
  const [session] = await db.select().from(activeFocus)
    .where(and(eq(activeFocus.id, sessionId), eq(activeFocus.userId, userId)))
    .limit(1)
  if (!session) throw new Error('Focus session not found')
  if (session.pausedAt) return serializeActiveFocus(session)
  const [paused] = await db.update(activeFocus)
    .set({ pausedAt: new Date() })
    .where(and(eq(activeFocus.id, sessionId), eq(activeFocus.userId, userId), isNull(activeFocus.pausedAt)))
    .returning()
  if (!paused) throw new Error('Could not pause focus session')
  revalidatePath('/')
  return serializeActiveFocus(paused)
}

export async function resumeFocusSession(sessionId: string) {
  const userId = await getUserId()
  const [resumed] = await db.transaction(async (tx) => {
    const [session] = await tx.select().from(activeFocus)
      .where(and(eq(activeFocus.id, sessionId), eq(activeFocus.userId, userId)))
      .for('update')
      .limit(1)
    if (!session) throw new Error('Focus session not found')
    if (!session.pausedAt) return [session]
    const pausedSeconds = session.pausedSeconds + Math.max(0, Math.floor((Date.now() - session.pausedAt.getTime()) / 1000))
    return tx.update(activeFocus)
      .set({ pausedAt: null, pausedSeconds })
      .where(and(eq(activeFocus.id, sessionId), eq(activeFocus.userId, userId)))
      .returning()
  })
  revalidatePath('/')
  return serializeActiveFocus(resumed)
}

export async function cancelFocusSession(sessionId: string) {
  const userId = await getUserId()
  const [cancelled] = await db.delete(activeFocus)
    .where(and(eq(activeFocus.id, sessionId), eq(activeFocus.userId, userId)))
    .returning({ id: activeFocus.id })
  if (!cancelled) throw new Error('Focus session not found')
  revalidatePath('/')
  return { id: cancelled.id }
}

export async function completeFocusSession(sessionId: string) {
  const userId = await getUserId()
  const result = await db.transaction(async (tx) => {
    const [active] = await tx.select().from(activeFocus)
      .where(and(eq(activeFocus.id, sessionId), eq(activeFocus.userId, userId)))
      .for('update')
      .limit(1)
    if (!active) throw new Error('Focus session not found')
    if (active.pausedAt) throw new Error('Resume the focus session before completing it')

    const endedAt = new Date()
    const elapsedSeconds = Math.max(0, Math.floor((endedAt.getTime() - active.startedAt.getTime()) / 1000) - active.pausedSeconds)
    const goalSeconds = active.goalMinutes * 60
    if (elapsedSeconds + 3 < goalSeconds) throw new Error('Focus goal is not complete yet')

    const reward = getFocusReward(active.goalMinutes)
    let taskCompleted = false
    if (active.taskId !== null) {
      const [completedTask] = await tx.update(tasks)
        .set({ completed: true, completedAt: endedAt, updatedAt: endedAt })
        .where(and(eq(tasks.id, active.taskId), eq(tasks.userId, userId), eq(tasks.completed, false)))
        .returning({ id: tasks.id })
      if (!completedTask) throw new Error('The task is no longer available')
      taskCompleted = true
    }

    const weekStart = getWeekStart(endedAt)
    await tx.insert(wallets).values({ userId, weekStart }).onConflictDoNothing()
    const [currentWallet] = await tx.select().from(wallets)
      .where(eq(wallets.userId, userId))
      .for('update')
      .limit(1)
    const currentWeeklyGp = currentWallet.weekStart < weekStart ? 0 : currentWallet.weeklyGp
    const currentWeeklyGpPenalty = currentWallet.weekStart < weekStart ? 0 : currentWallet.weeklyGpPenalty
    const updatedValues = {
      coins: currentWallet.coins + reward,
      weeklyGp: currentWeeklyGp + reward,
      weeklyGpPenalty: currentWeeklyGpPenalty,
      lifetimeGp: currentWallet.lifetimeGp + reward,
      weekStart,
      updatedAt: endedAt,
    }
    const [updatedWallet] = await tx.update(wallets)
      .set(updatedValues)
      .where(eq(wallets.userId, userId))
      .returning()

    const [session] = await tx.insert(focusSessions).values({
      userId,
      goalMinutes: active.goalMinutes,
      startedAt: active.startedAt,
      endedAt,
      durationSeconds: goalSeconds,
      taskId: active.taskId,
      rewardCoins: reward,
      rewardGp: reward,
      sessionKey: active.id,
    }).returning()
    await tx.delete(activeFocus).where(and(eq(activeFocus.id, active.id), eq(activeFocus.userId, userId)))

    return {
      session: {
        id: session.id,
        goalMinutes: session.goalMinutes,
        taskId: session.taskId,
        startedAt: session.startedAt.toISOString(),
        endedAt: session.endedAt.toISOString(),
        durationSeconds: session.durationSeconds,
        rewardCoins: session.rewardCoins,
        rewardGp: session.rewardGp,
      },
      taskId: active.taskId,
      taskCompleted,
      wallet: serializeWallet(updatedWallet),
    }
  })

  revalidatePath('/')
  return result
}

export async function getWalletState() {
  const userId = await getUserId()
  return serializeWallet(await ensureWallet(userId))
}

export async function getLeaderboard(period: LeaderboardPeriod) {
  const userId = await getUserId()
  if (period !== 'weekly' && period !== 'lifetime') throw new Error('Invalid leaderboard period')
  await ensureWallet(userId)
  const weekStart = getWeekStart()
  const weeklyNetScore = sql<number>`${wallets.weeklyGp} - ${wallets.weeklyGpPenalty}`
  const entries = await db.select({
    id: user.id,
    name: user.name,
    weeklyGp: weeklyNetScore,
    lifetimeGp: wallets.lifetimeGp,
    avatarKey: profilePreferences.avatarKey,
  })
    .from(wallets)
    .innerJoin(user, eq(wallets.userId, user.id))
    .leftJoin(profilePreferences, eq(wallets.userId, profilePreferences.userId))
    .where(period === 'weekly'
      ? and(eq(wallets.showOnLeaderboard, true), eq(wallets.weekStart, weekStart))
      : eq(wallets.showOnLeaderboard, true))
    .orderBy(period === 'weekly' ? desc(weeklyNetScore) : desc(wallets.lifetimeGp), asc(user.name))
    .limit(50)
  return entries.map((entry, index) => ({
    rank: index + 1,
    name: entry.name,
    weeklyGp: entry.weeklyGp,
    lifetimeGp: entry.lifetimeGp,
    avatarKey: entry.avatarKey ?? 'sprout',
    isCurrentUser: entry.id === userId,
  }))
}

export async function setLeaderboardVisibility(showOnLeaderboard: boolean) {
  const userId = await getUserId()
  if (typeof showOnLeaderboard !== 'boolean') throw new Error('Invalid leaderboard setting')
  await ensureWallet(userId)
  const [wallet] = await db.update(wallets)
    .set({ showOnLeaderboard, updatedAt: new Date() })
    .where(eq(wallets.userId, userId))
    .returning()
  revalidatePath('/')
  return serializeWallet(wallet)
}

export async function updateProfileName(input: string) {
  const userId = await getUserId()
  const name = input.trim().replace(/\s+/g, ' ')
  if (name.length < 2 || name.length > 60) throw new Error('Invalid name')
  const [updated] = await db.update(user)
    .set({ name, updatedAt: new Date() })
    .where(eq(user.id, userId))
    .returning({ name: user.name })
  if (!updated) throw new Error('Account not found')
  revalidatePath('/')
  return updated.name
}

export async function updateTheme(theme: 'light' | 'dark') {
  const userId = await getUserId()
  if (theme !== 'light' && theme !== 'dark') throw new Error('Invalid theme')
  await db.insert(profilePreferences).values({ userId, theme })
    .onConflictDoUpdate({ target: profilePreferences.userId, set: { theme, updatedAt: new Date() } })
  revalidatePath('/')
  return theme
}

export async function selectAvatar(avatarKey: string) {
  const userId = await getUserId()
  const cost = getAvatarCost(avatarKey)
  if (cost === undefined) throw new Error('Invalid avatar')
  if (cost > 0) {
    const [owned] = await db.select({ avatarKey: avatarUnlocks.avatarKey })
      .from(avatarUnlocks)
      .where(and(eq(avatarUnlocks.userId, userId), eq(avatarUnlocks.avatarKey, avatarKey)))
      .limit(1)
    if (!owned) throw new Error('Avatar is locked')
  }
  await db.insert(profilePreferences).values({ userId, avatarKey })
    .onConflictDoUpdate({ target: profilePreferences.userId, set: { avatarKey, updatedAt: new Date() } })
  revalidatePath('/')
  return avatarKey
}

export async function purchaseAvatar(avatarKey: string) {
  const userId = await getUserId()
  const cost = getAvatarCost(avatarKey)
  const avatar = avatarCatalog.find((item) => item.key === avatarKey)
  if (!avatar || cost === undefined || cost < 1) throw new Error('Invalid avatar purchase')

  const result = await db.transaction(async (tx) => {
    await tx.insert(wallets).values({ userId, weekStart: getWeekStart() }).onConflictDoNothing()
    const [wallet] = await tx.select().from(wallets).where(eq(wallets.userId, userId)).for('update').limit(1)
    const [owned] = await tx.select({ avatarKey: avatarUnlocks.avatarKey })
      .from(avatarUnlocks)
      .where(and(eq(avatarUnlocks.userId, userId), eq(avatarUnlocks.avatarKey, avatarKey)))
      .limit(1)
    if (owned) return { wallet: serializeWallet(wallet), avatarKey, alreadyOwned: true }
    if (wallet.coins < cost) throw new Error('Not enough Coins')
    await tx.insert(avatarUnlocks).values({ userId, avatarKey }).onConflictDoNothing()
    const [updatedWallet] = await tx.update(wallets)
      .set({ coins: wallet.coins - cost, updatedAt: new Date() })
      .where(eq(wallets.userId, userId))
      .returning()
    await tx.insert(profilePreferences).values({ userId, avatarKey })
      .onConflictDoUpdate({ target: profilePreferences.userId, set: { avatarKey, updatedAt: new Date() } })
    return { wallet: serializeWallet(updatedWallet), avatarKey, alreadyOwned: false }
  })
  revalidatePath('/')
  return result
}

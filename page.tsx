import { desc, eq, asc } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { UpwardDashboard } from '@/components/upward-dashboard'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { activeFocus, avatarUnlocks, focusSessions, tasks } from '@/lib/db/schema'
import { ensurePreferences, ensureWallet } from '@/lib/upward-data'
import { getCommunitySnapshot } from '@/lib/community-data'

export default async function HomePage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const userId = session.user.id
  const communitySnapshot = await getCommunitySnapshot(userId)

  const [userTasks, userSessions, wallet, preferences, avatarRows, activeRows] = await Promise.all([
    db.select().from(tasks)
      .where(eq(tasks.userId, userId))
      .orderBy(asc(tasks.completed), asc(tasks.scheduledDate), desc(tasks.createdAt)),
    db.select().from(focusSessions)
      .where(eq(focusSessions.userId, userId))
      .orderBy(desc(focusSessions.startedAt))
      .limit(100),
    ensureWallet(userId),
    ensurePreferences(userId),
    db.select({ avatarKey: avatarUnlocks.avatarKey }).from(avatarUnlocks).where(eq(avatarUnlocks.userId, userId)),
    db.select().from(activeFocus).where(eq(activeFocus.userId, userId)).limit(1),
  ])

  const active = activeRows[0]
  return <UpwardDashboard
    name={session.user.name}
    email={session.user.email}
    initialTasks={userTasks.map((task) => ({
      id: task.id,
      title: task.title,
      category: task.category,
      priority: task.priority,
      dueAt: task.dueAt?.toISOString() ?? null,
      scheduledDate: task.scheduledDate ?? (task.dueAt?.toISOString().slice(0, 10) ?? null),
      estimatedMinutes: task.estimatedMinutes,
      completed: task.completed,
      completedAt: task.completedAt?.toISOString() ?? null,
      createdAt: task.createdAt.toISOString(),
    }))}
    initialSessions={userSessions.map((focusSession) => ({
      id: focusSession.id,
      goalMinutes: focusSession.goalMinutes,
      taskId: focusSession.taskId,
      durationSeconds: focusSession.durationSeconds,
      rewardCoins: focusSession.rewardCoins,
      rewardGp: focusSession.rewardGp,
      startedAt: focusSession.startedAt.toISOString(),
      endedAt: focusSession.endedAt.toISOString(),
    }))}
    initialWallet={{
      coins: wallet.coins,
      weeklyGp: wallet.weeklyGp - wallet.weeklyGpPenalty,
      lifetimeGp: wallet.lifetimeGp,
      weekStart: wallet.weekStart,
      showOnLeaderboard: wallet.showOnLeaderboard,
    }}
    initialPreferences={{ theme: preferences.theme === 'dark' ? 'dark' : 'light', avatarKey: preferences.avatarKey, username: preferences.username ?? '' }}
    initialUnlockedAvatars={avatarRows.map((avatar) => avatar.avatarKey)}
    initialCommunitySessions={communitySnapshot.sessions}
    isCommunityAdmin={communitySnapshot.isAdmin}
    initialActiveFocus={active ? {
      id: active.id,
      taskId: active.taskId,
      goalMinutes: active.goalMinutes,
      startedAt: active.startedAt.toISOString(),
      pausedAt: active.pausedAt?.toISOString() ?? null,
      pausedSeconds: active.pausedSeconds,
    } : null}
  />
}

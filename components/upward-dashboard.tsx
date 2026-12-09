'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Bell, Bird, CalendarDays, Cat, ChevronDown, Clock3, Fish, Flower2, Gem, Globe2, Home, Menu, Rabbit, Sparkles, Sprout, Sun, UsersRound, UserRound, X } from 'lucide-react'
import { cancelFocusSession, completeFocusSession, deleteTask, getLeaderboard, getWalletState, pauseFocusSession, purchaseAvatar, resumeFocusSession, selectAvatar, setLeaderboardVisibility, startFocusSession, updateProfileName, updateTheme } from '@/app/actions'
import { cancelCommunitySession, completeCommunitySession, createCommunitySession, editCommunitySession, generateDailyCommunitySchedule, getCommunityAttendance, heartbeatCommunitySession, joinCommunitySession, leaveCommunitySession } from '@/app/community-actions'
import { languages, translations } from '@/lib/i18n'
import type { ActiveFocusRecord, Copy, FocusRecord, Language, LeaderboardEntry, LeaderboardPeriod, CommunityParticipantRecord, CommunitySessionInput, CommunitySessionRecord, ProfilePreferences, TaskRecord, WalletRecord } from '@/lib/types'
import { CommunityView } from './dashboard/community-view'
import { FocusView } from './dashboard/focus-view'
import { HomeView } from './dashboard/home-view'
import { LeaderboardDialog } from './dashboard/leaderboard-dialog'
import { ProfileView } from './dashboard/profile-view'
import { ProgressView } from './dashboard/progress-view'

const navItems = [
  { key: 'home', icon: Home, labelKey: 'navHome' },
  { key: 'focus', icon: Clock3, labelKey: 'navFocus' },
  { key: 'progress', icon: CalendarDays, labelKey: 'navProgress' },
  { key: 'community', icon: UsersRound, labelKey: 'navCommunity' },
  { key: 'profile', icon: UserRound, labelKey: 'navProfile' },
] as const

type Section = typeof navItems[number]['key']

type UpwardDashboardProps = {
  name: string
  email: string
  initialTasks: TaskRecord[]
  initialSessions: FocusRecord[]
  initialWallet: WalletRecord
  initialPreferences: ProfilePreferences
  initialUnlockedAvatars: string[]
  initialCommunitySessions: CommunitySessionRecord[]
  isCommunityAdmin: boolean
  initialActiveFocus: ActiveFocusRecord | null
}

export function UpwardDashboard({ name: initialName, email, initialTasks, initialSessions, initialWallet, initialPreferences, initialUnlockedAvatars, initialCommunitySessions, isCommunityAdmin, initialActiveFocus }: UpwardDashboardProps) {
  const [section, setSection] = useState<Section>('home')
  const [language, setLanguage] = useState<Language>('en')
  const [name, setName] = useState(initialName)
  const [tasks, setTasks] = useState(initialTasks)
  const [sessions, setSessions] = useState(initialSessions)
  const [wallet, setWallet] = useState(initialWallet)
  const [preferences, setPreferences] = useState(initialPreferences)
  const [unlockedAvatars, setUnlockedAvatars] = useState(initialUnlockedAvatars)
  const [communitySessions, setCommunitySessions] = useState(initialCommunitySessions)
  const [activeFocus, setActiveFocus] = useState(initialActiveFocus)
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(initialActiveFocus?.taskId ?? null)
  const [goalMinutes, setGoalMinutes] = useState(initialActiveFocus?.goalMinutes ?? 20)
  const [saving, setSaving] = useState(false)
  const [timerError, setTimerError] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [leaderboardOpen, setLeaderboardOpen] = useState(false)
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>([])
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<LeaderboardPeriod>('weekly')
  const [leaderboardLoading, setLeaderboardLoading] = useState(false)
  const [leaderboardError, setLeaderboardError] = useState('')
  const copy: Copy = translations[language]

  useEffect(() => {
    const stored = document.cookie.split('; ').find((item) => item.startsWith('upward-language='))?.split('=')[1]
    if (stored === 'en' || stored === 'uz' || stored === 'ru') setLanguage(stored)
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.cookie = `upward-language=${language}; path=/; max-age=31536000; samesite=lax`
  }, [language])

  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme
  }, [preferences.theme])

  const todayFocusMinutes = useMemo(() => {
    const today = new Date().toDateString()
    return Math.round(sessions.filter((session) => new Date(session.startedAt).toDateString() === today).reduce((sum, session) => sum + session.durationSeconds, 0) / 60)
  }, [sessions])
  const completedThisWeek = useMemo(() => {
    const weekStart = new Date()
    weekStart.setHours(0, 0, 0, 0)
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7))
    return tasks.filter((task) => task.completedAt && new Date(task.completedAt) >= weekStart).length
  }, [tasks])

  function openFocus(taskId: number | null) {
    if (!activeFocus) setSelectedTaskId(taskId)
    setSection('focus')
  }

  function addTask(task: TaskRecord) {
    setTasks((current) => [...current, task].sort((a, b) => (a.scheduledDate ?? '').localeCompare(b.scheduledDate ?? '') || Number(a.completed) - Number(b.completed)))
  }

  async function removeTask(taskId: number) {
    await deleteTask(taskId)
    setTasks((current) => current.filter((task) => task.id !== taskId))
  }

  async function handleStartFocus(taskId: number | null) {
    setSaving(true)
    setTimerError('')
    try {
      const session = await startFocusSession({ goalMinutes, taskId })
      setActiveFocus(session)
      setSelectedTaskId(session.taskId)
      setGoalMinutes(session.goalMinutes)
    } catch {
      setTimerError(copy.focusStartError)
    } finally {
      setSaving(false)
    }
  }

  async function handlePauseFocus(sessionId: string) {
    setSaving(true)
    try {
      setActiveFocus(await pauseFocusSession(sessionId))
    } catch {
      setTimerError(copy.focusUpdateError)
    } finally {
      setSaving(false)
    }
  }

  async function handleResumeFocus(sessionId: string) {
    setSaving(true)
    try {
      setActiveFocus(await resumeFocusSession(sessionId))
    } catch {
      setTimerError(copy.focusUpdateError)
    } finally {
      setSaving(false)
    }
  }

  async function handleResetFocus(sessionId: string) {
    setSaving(true)
    setTimerError('')
    try {
      await cancelFocusSession(sessionId)
      setActiveFocus(null)
      setSelectedTaskId(null)
    } catch {
      setTimerError(copy.focusUpdateError)
    } finally {
      setSaving(false)
    }
  }

  async function handleCompleteFocus(sessionId: string) {
    setSaving(true)
    setTimerError('')
    try {
      const result = await completeFocusSession(sessionId)
      setSessions((current) => [result.session, ...current].slice(0, 100))
      setWallet(result.wallet)
      if (result.taskId !== null && result.taskCompleted) {
        setTasks((current) => current.map((task) => task.id === result.taskId ? { ...task, completed: true, completedAt: result.session.endedAt } : task))
      }
      setActiveFocus(null)
      setSelectedTaskId(null)
    } catch {
      setTimerError(copy.focusCompleteError)
    } finally {
      setSaving(false)
    }
  }

  async function openLeaderboard() {
    setLeaderboardOpen(true)
    setLeaderboardPeriod('weekly')
    setLeaderboardLoading(true)
    setLeaderboardError('')
    try {
      setLeaderboardEntries(await getLeaderboard('weekly'))
    } catch {
      setLeaderboardError(copy.leaderboardError)
    } finally {
      setLeaderboardLoading(false)
    }
  }

  async function handleLeaderboardChange(visible: boolean) {
    const updated = await setLeaderboardVisibility(visible)
    setWallet(updated)
    if (leaderboardOpen) setLeaderboardEntries(await getLeaderboard(leaderboardPeriod))
    return updated
  }

  async function handleLeaderboardPeriodChange(period: LeaderboardPeriod) {
    setLeaderboardPeriod(period)
    setLeaderboardLoading(true)
    setLeaderboardError('')
    try {
      setLeaderboardEntries(await getLeaderboard(period))
    } catch {
      setLeaderboardError(copy.leaderboardError)
    } finally {
      setLeaderboardLoading(false)
    }
  }

  async function handleNameSave(nextName: string) {
    const updatedName = await updateProfileName(nextName)
    setName(updatedName)
    return updatedName
  }

  async function handleThemeChange(theme: 'light' | 'dark') {
    const updated = await updateTheme(theme)
    setPreferences((current) => ({ ...current, theme: updated }))
  }

  async function handleAvatarSelect(avatarKey: string) {
    const selected = await selectAvatar(avatarKey)
    setPreferences((current) => ({ ...current, avatarKey: selected }))
  }

  async function handleAvatarPurchase(avatarKey: string) {
    const result = await purchaseAvatar(avatarKey)
    setWallet(result.wallet)
    if (!result.alreadyOwned) setUnlockedAvatars((current) => [...new Set([...current, avatarKey])])
    setPreferences((current) => ({ ...current, avatarKey: result.avatarKey }))
    return result.wallet
  }

  function upsertCommunitySessions(updated: CommunitySessionRecord[]) {
    setCommunitySessions((current) => {
      const byId = new Map(current.map((session) => [session.id, session]))
      updated.forEach((session) => byId.set(session.id, session))
      return [...byId.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    })
  }

  async function handleCreateCommunitySession(input: CommunitySessionInput) {
    const created = await createCommunitySession(input)
    upsertCommunitySessions([created])
    return created
  }

  async function handleEditCommunitySession(sessionId: number, input: CommunitySessionInput) {
    const updated = await editCommunitySession(sessionId, input)
    upsertCommunitySessions([updated])
    return updated
  }

  async function handleCancelCommunitySession(sessionId: number) {
    const cancelled = await cancelCommunitySession(sessionId)
    upsertCommunitySessions([cancelled])
    return cancelled
  }

  async function handleGenerateCommunitySchedule() {
    const generated = await generateDailyCommunitySchedule()
    upsertCommunitySessions(generated)
    return generated
  }

  async function handleJoinCommunitySession(sessionId: number) {
    const result = await joinCommunitySession(sessionId)
    setCommunitySessions((current) => current.map((session) => session.id === sessionId ? { ...session, myAttendanceStatus: result.status, joinedAt: result.joinedAt, lastSeenAt: result.lastSeenAt, leftAt: null } : session))
  }

  async function applyCommunityAttendanceStatus(sessionId: number, status: string | null) {
    if (status === 'completed' || status === 'left-early') {
      setCommunitySessions((current) => current.map((session) => session.id === sessionId ? { ...session, myAttendanceStatus: status } : session))
      setWallet(await getWalletState())
    }
  }

  async function handleCommunityHeartbeat(sessionId: number) {
    const result = await heartbeatCommunitySession(sessionId)
    if (result.status === 'joined' && result.lastSeenAt) {
      setCommunitySessions((current) => current.map((session) => session.id === sessionId ? { ...session, lastSeenAt: result.lastSeenAt } : session))
    } else {
      await applyCommunityAttendanceStatus(sessionId, result.status)
    }
  }

  async function handleLeaveCommunitySession(sessionId: number) {
    const result = await leaveCommunitySession(sessionId)
    await applyCommunityAttendanceStatus(sessionId, result.status)
  }

  async function handleCompleteCommunitySession(sessionId: number) {
    const result = await completeCommunitySession(sessionId)
    await applyCommunityAttendanceStatus(sessionId, result.status)
  }

  async function handleGetCommunityAttendance(sessionId: number) {
    return getCommunityAttendance(sessionId)
  }

  const activeCommunitySession = communitySessions.find((session) => session.myAttendanceStatus === 'joined' && !session.cancelled)
  const communityHeartbeatRef = useRef(handleCommunityHeartbeat)
  const communityCompleteRef = useRef(handleCompleteCommunitySession)
  communityHeartbeatRef.current = handleCommunityHeartbeat
  communityCompleteRef.current = handleCompleteCommunitySession

  useEffect(() => {
    if (!activeCommunitySession) return
    const sessionId = activeCommunitySession.id
    const endsAt = new Date(activeCommunitySession.startsAt).getTime() + activeCommunitySession.durationMinutes * 60_000
    const heartbeatInterval = window.setInterval(() => {
      void communityHeartbeatRef.current(sessionId).catch(() => undefined)
    }, 20_000)
    const completionTimer = window.setTimeout(() => {
      void communityCompleteRef.current(sessionId).catch(() => undefined)
    }, Math.max(0, endsAt - Date.now() + 2_000))
    return () => {
      window.clearInterval(heartbeatInterval)
      window.clearTimeout(completionTimer)
    }
  }, [activeCommunitySession?.id, activeCommunitySession?.startsAt, activeCommunitySession?.durationMinutes])

  const pageTitle = copy[section]
  const unreadNotificationCount = 0
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  return <div className="app-shell" data-theme={preferences.theme}>
    <aside className="sidebar"><a className="brand" href="/" aria-label="Upward home"><span className="brand-mark"><ArrowUpRight aria-hidden="true" /></span><span className="brand-word">upward<span className="brand-period">.</span></span></a><div className="sidebar-label">{copy.yourSpace}</div><nav className="side-nav" aria-label={copy.mainNavigation}>{navItems.map((item, index) => { const Icon = item.icon; return <button key={item.key} className={section === item.key ? 'nav-item nav-item-active' : 'nav-item'} aria-current={section === item.key ? 'page' : undefined} onClick={() => setSection(item.key)}><span className="nav-icon"><Icon aria-hidden="true" /></span><span>{copy[item.labelKey]}</span>{index === 1 && <span className="nav-live-dot" aria-label={activeFocus ? copy.inFocus : copy.readyWhenYouAre} />}</button> })}</nav><div className="sidebar-spacer" /><section className="sidebar-focus-card"><span className="sidebar-focus-icon"><Gem aria-hidden="true" /></span><span className="sidebar-focus-kicker">{copy.aNoteToSelf}</span><p>{copy.smallSteps}</p><span className="sidebar-focus-line" /></section><button className="sidebar-user" onClick={() => setSection('profile')}><span className={`sidebar-avatar avatar-tone-${preferences.avatarKey}`}>{avatarGlyph(preferences.avatarKey)}</span><span className="sidebar-user-copy"><strong>{name}</strong><small>{copy.personalSpace}</small></span><ChevronDown aria-hidden="true" /></button></aside>
    <main className="main-area"><header className="topbar"><button className="mobile-brand" onClick={() => setSection('home')} aria-label="Upward home"><span className="brand-mark"><ArrowUpRight aria-hidden="true" /></span><span className="brand-word">upward<span className="brand-period">.</span></span></button><div className="breadcrumb"><span>UPWARD</span><span className="crumb-slash">/</span><strong>{pageTitle}</strong></div><div className="topbar-actions"><div className="language-switch"><GlobeIcon /><select value={language} onChange={(event) => setLanguage(event.target.value as Language)} aria-label={copy.language}>{languages.map((item) => <option key={item.code} value={item.code}>{item.native}</option>)}</select><ChevronDown aria-hidden="true" /></div><span className="topbar-divider" /><div className="notifications-anchor"><button className="top-icon-button" aria-label={copy.notifications} aria-expanded={notificationsOpen} aria-controls="notifications-popover" onClick={() => setNotificationsOpen((open) => !open)}><Bell aria-hidden="true" />{unreadNotificationCount > 0 && <i className="notification-dot" />}</button>{notificationsOpen && <section className="notifications-popover" id="notifications-popover" role="dialog" aria-label={copy.notifications}><div className="notifications-heading"><strong>{copy.notifications}</strong><button className="icon-button" onClick={() => setNotificationsOpen(false)} aria-label={copy.close}><X aria-hidden="true" /></button></div><p>{copy.noNewMessages}</p></section>}</div><button className={`top-avatar avatar-tone-${preferences.avatarKey}`} onClick={() => setSection('profile')} aria-label={`${copy.open} ${copy.profile}`}>{avatarGlyph(preferences.avatarKey)}</button><button className="mobile-menu-button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label={mobileMenuOpen ? copy.closeNavigation : copy.openNavigation}>{mobileMenuOpen ? <X /> : <Menu />}</button></div></header>
      {mobileMenuOpen && <nav className="mobile-menu" aria-label={copy.mainNavigation}>{navItems.map((item) => { const Icon = item.icon; return <button key={item.key} className={section === item.key ? 'mobile-menu-item active' : 'mobile-menu-item'} onClick={() => { setSection(item.key); setMobileMenuOpen(false) }}><Icon aria-hidden="true" />{copy[item.labelKey]}</button> })}</nav>}
      <div className="content-area" key={section}>{section === 'home' && <HomeView name={name} tasks={tasks} focusMinutes={todayFocusMinutes} completedThisWeek={completedThisWeek} wallet={wallet} language={language} copy={copy} onOpenFocus={openFocus} onTaskCreated={addTask} onTaskDeleted={removeTask} onOpenLeaderboard={openLeaderboard} />}{section === 'focus' && <FocusView copy={copy} language={language} tasks={tasks} sessions={sessions} activeFocus={activeFocus} selectedTaskId={selectedTaskId} onTaskSelect={setSelectedTaskId} goalMinutes={goalMinutes} saving={saving} error={timerError} onGoalChange={setGoalMinutes} onStart={handleStartFocus} onPause={handlePauseFocus} onResume={handleResumeFocus} onReset={handleResetFocus} onComplete={handleCompleteFocus} />}{section === 'progress' && <ProgressView copy={copy} sessions={sessions} tasks={tasks} language={language} onTaskCreated={addTask} />}{section === 'community' && <CommunityView copy={copy} language={language} sessions={communitySessions} isAdmin={isCommunityAdmin} onJoin={handleJoinCommunitySession} onLeave={handleLeaveCommunitySession} onCreate={handleCreateCommunitySession} onEdit={handleEditCommunitySession} onCancel={handleCancelCommunitySession} onGenerateSchedule={handleGenerateCommunitySchedule} onGetAttendance={handleGetCommunityAttendance} />}{section === 'profile' && <ProfileView copy={copy} name={name} email={email} sessions={sessions} language={language} wallet={wallet} preferences={preferences} unlockedAvatars={unlockedAvatars} onLanguageChange={setLanguage} onNameSave={handleNameSave} onThemeChange={handleThemeChange} onAvatarSelect={handleAvatarSelect} onAvatarPurchase={handleAvatarPurchase} onLeaderboardChange={handleLeaderboardChange} />}</div>
      <nav className="bottom-nav" aria-label={copy.mainNavigation}>{navItems.map((item) => { const Icon = item.icon; return <button key={item.key} className={section === item.key ? 'bottom-nav-item active' : 'bottom-nav-item'} aria-current={section === item.key ? 'page' : undefined} onClick={() => setSection(item.key)}><Icon aria-hidden="true" /><span>{copy[item.labelKey]}</span></button> })}</nav>
      <footer className="app-footer"><span>© 2026 UPWARD · {copy.madeForYourPace}</span><span>{copy.yourProgressYourWay} <Sparkles aria-hidden="true" /></span></footer>
    </main>
    {leaderboardOpen && <LeaderboardDialog entries={leaderboardEntries} loading={leaderboardLoading} error={leaderboardError} period={leaderboardPeriod} wallet={wallet} copy={copy} onClose={() => setLeaderboardOpen(false)} onPeriodChange={handleLeaderboardPeriodChange} onVisibilityChange={handleLeaderboardChange} />}
  </div>
}

function GlobeIcon() {
  return <Globe2 className="globe-icon" aria-hidden="true" />
}

const avatarIcons = { sprout: Sprout, sun: Sun, cat: Cat, rabbit: Rabbit, bird: Bird, flower: Flower2, fish: Fish, 'cosmic-cat': Cat }

function avatarGlyph(key: string) {
  const AvatarIcon = avatarIcons[key as keyof typeof avatarIcons] ?? Sprout
  return <AvatarIcon aria-hidden="true" />
}

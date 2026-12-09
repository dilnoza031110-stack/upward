'use client'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarClock, CheckCircle2, Clock3, Coins, Gem, Handshake, Pencil, RefreshCcw, Trophy, UsersRound, XCircle } from 'lucide-react'
import { cancelCommunitySession, editCommunitySession, generateDailyCommunitySchedule, getCommunityAttendance } from '@/app/community-actions'
import type { CommunityParticipantRecord, CommunitySessionInput, CommunitySessionRecord, Copy, Language } from '@/lib/types'

type CommunityViewProps = {
  copy: Copy
  language: Language
  sessions: CommunitySessionRecord[]
  isAdmin: boolean
  onJoin: (sessionId: number) => Promise<void>
  onLeave: (sessionId: number) => Promise<void>
  onCreate: (input: CommunitySessionInput) => Promise<CommunitySessionRecord>
  onEdit: (sessionId: number, input: CommunitySessionInput) => Promise<CommunitySessionRecord>
  onCancel: (sessionId: number) => Promise<CommunitySessionRecord>
  onGenerateSchedule: () => Promise<CommunitySessionRecord[]>
  onGetAttendance: (sessionId: number) => Promise<CommunityParticipantRecord[]>
}

type SessionStatus = 'scheduled' | 'join-open' | 'in-progress' | 'completed' | 'cancelled'

export function CommunityView({ copy, language, sessions, isAdmin, onJoin, onLeave, onCreate, onEdit, onCancel, onGenerateSchedule, onGetAttendance }: CommunityViewProps) {
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [attendance, setAttendance] = useState<{ sessionId: number; people: CommunityParticipantRecord[] } | null>(null)

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(interval)
  }, [])
  const [, setNow] = useState(() => Date.now())

  function sessionStatus(session: CommunitySessionRecord): SessionStatus {
    if (session.cancelled) return 'cancelled'
    const start = new Date(session.startsAt).getTime()
    const end = start + session.durationMinutes * 60_000
    if (Date.now() < start) return 'scheduled'
    if (Date.now() <= start + 60_000) return 'join-open'
    if (Date.now() < end) return session.myAttendanceStatus === 'joined' ? 'in-progress' : 'in-progress'
    return 'completed'
  }

  const statusLabels: Record<SessionStatus, string> = {
    scheduled: copy.scheduledStatus,
    'join-open': copy.joinOpenStatus,
    'in-progress': copy.inProgressStatus,
    completed: copy.completedStatus,
    cancelled: copy.cancelledStatus,
  }

  async function submitSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaving(true)
    const formData = new FormData(event.currentTarget)
    const input: CommunitySessionInput = {
      title: String(formData.get('title') ?? ''),
      description: String(formData.get('description') ?? ''),
      startsAt: new Date(String(formData.get('startsAt') ?? '')).toISOString(),
      durationMinutes: Number(formData.get('durationMinutes') ?? 25),
      rewardGp: Number(formData.get('rewardGp') ?? 0),
      rewardCoins: Number(formData.get('rewardCoins') ?? 0),
    }
    try {
      if (editingId === null) {
        await onCreate(input)
        setMessage(copy.sessionCreated)
      } else {
        await onEdit(editingId, input)
        setMessage(copy.communitySessionSaved)
        setEditingId(null)
      }
      setFormOpen(false)
    } catch {
      setError(copy.activityError)
    } finally {
      setSaving(false)
    }
  }

  async function openAttendance(sessionId: number) {
    setAttendance({ sessionId, people: [] })
    try {
      const people = await getCommunityAttendance(sessionId)
      setAttendance({ sessionId, people })
    } catch {
      setAttendance(null)
    }
  }

  const upcoming = sessions.filter((session) => !session.cancelled || session.myAttendanceStatus !== null)

  return (
    <div className="page-stack">
      <header className="community-hero">
        <div className="community-hero-copy">
          <span className="community-hero-badge"><Handshake aria-hidden="true" />{copy.communityLiveTitle}</span>
          <h1>{copy.communityTitle}</h1>
          <p>{copy.communityLiveSubhead}</p>
        </div>
        <div className="community-shapes" aria-hidden="true">
          <span className="community-shape shape-a" />
          <span className="community-shape shape-b" />
          <span className="community-shape shape-c" />
        </div>
      </header>

      {isAdmin && (
        <section className="community-admin-panel">
          <header className="panel-heading">
            <h2><Trophy aria-hidden="true" />{copy.adminPanel}</h2>
            <div className="community-admin-card-actions">
              <button className="secondary-button" onClick={() => { setFormOpen((open) => !open); setEditingId(null) }}><CalendarClock aria-hidden="true" />{copy.createActivity}</button>
              <button className="secondary-button" onClick={async () => {
                setSaving(true)
                setError('')
                try {
                  await onGenerateSchedule()
                  setMessage(copy.dailyScheduleGenerated)
                } catch {
                  setError(copy.activityError)
                } finally {
                  setSaving(false)
                }
              }} disabled={saving}><RefreshCcw aria-hidden="true" />{copy.generateDailySchedule}</button>
            </div>
          </header>
          <p className="community-admin-message">{copy.adminFirstAccount}</p>
          {message && <p className="community-result community-result-complete">{message}</p>}
          {error && <p role="alert" className="form-error">{error}</p>}
          {formOpen && (
            <form className="community-session-form" onSubmit={submitSession}>
              <label className="field-label">{copy.sessionTitle}<input name="title" required minLength={3} maxLength={90} /></label>
              <label className="field-label">{copy.sessionDescription}<textarea name="description" maxLength={500} rows={2} /></label>
              <div className="form-row">
                <label className="field-label">{copy.dateAndTime}<input name="startsAt" type="datetime-local" required /></label>
                <label className="field-label">{copy.durationMinutes}<input name="durationMinutes" type="number" min={5} max={240} step={5} defaultValue={25} className="estimate-input" /></label>
              </div>
              <div className="community-reward-fields">
                <label className="field-label">{copy.rewardGpLabel}<input name="rewardGp" type="number" min={0} max={1000} defaultValue={20} className="estimate-input" /></label>
                <label className="field-label">{copy.rewardCoinsLabel}<input name="rewardCoins" type="number" min={0} max={1000} defaultValue={10} className="estimate-input" /></label>
              </div>
              <div className="dialog-actions">
                <button type="button" className="secondary-button" onClick={() => { setFormOpen(false); setEditingId(null) }}>{copy.cancel}</button>
                <button className="primary-button" type="submit" disabled={saving}>{saving ? copy.saving : copy.saveActivity}</button>
              </div>
            </form>
          )}
        </section>
      )}

      <section className="community-sessions-section">
        <h2 className="community-section-heading"><UsersRound aria-hidden="true" />{copy.upcomingSessions}</h2>
        {upcoming.length === 0 ? (
          <div className="community-empty">
            <span className="community-empty-icon"><UsersRound aria-hidden="true" /></span>
            <p>{copy.noScheduledSessions}</p>
          </div>
        ) : (
          <div className="community-session-grid">
            {upcoming.map((session) => {
              const status = sessionStatus(session)
              const joined = session.myAttendanceStatus === 'joined'
              const settled = session.myAttendanceStatus === 'completed' || session.myAttendanceStatus === 'left-early'
              const joinable = status === 'join-open' && !joined && !settled
              return (
                <article key={session.id} className={`community-session-card${status === 'in-progress' ? ' community-session-live' : ''}${session.cancelled ? ' community-session-cancelled' : ''}`}>
                  <div className="community-session-top">
                    <h3>{session.title}</h3>
                    <span className={`community-session-status community-status-${status}`}>{statusLabels[status]}</span>
                  </div>
                  {session.description && <p className="community-session-description">{session.description}</p>}
                  <div className="community-session-facts">
                    <span><CalendarClock aria-hidden="true" />{new Date(session.startsAt).toLocaleString(language === 'ru' ? 'ru-RU' : language === 'uz' ? 'uz-UZ' : 'en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                    <span><Clock3 aria-hidden="true" />{session.durationMinutes} {copy.minutesShort}</span>
                    <span><Gem aria-hidden="true" />+{session.rewardGp} GP</span>
                    <span><Coins aria-hidden="true" />+{session.rewardCoins}</span>
                  </div>
                  <div className="community-admin-card-actions">
                    {joined && status !== 'cancelled' && status !== 'completed' && (
                      <>
                        <span className="community-attendance-state"><CheckCircle2 aria-hidden="true" />{copy.joinedSession}</span>
                        <button className="community-leave-button" onClick={async () => { if (window.confirm(copy.leaveEarlyConfirm)) await onLeave(session.id) }}>{copy.leaveEarly}</button>
                      </>
                    )}
                    {joinable && <button className="community-join-button" onClick={() => onJoin(session.id)}>{copy.joinNow}</button>}
                    {settled && (
                      <span className={`community-result ${session.myAttendanceStatus === 'completed' ? 'community-result-complete' : 'community-result-penalty'}`}>
                        {session.myAttendanceStatus === 'completed' ? copy.attendanceCompleted : copy.attendanceLeftEarly}
                      </span>
                    )}
                    {isAdmin && (
                      <>
                        <button className="community-small-action" onClick={() => { setEditingId(session.id); setFormOpen(true) }}><Pencil aria-hidden="true" />{copy.editActivity}</button>
                        <button className="community-cancel-action" onClick={async () => { if (window.confirm(copy.cancelActivityConfirm)) await onCancel(session.id) }}><XCircle aria-hidden="true" />{copy.cancelActivity}</button>
                        <button className="community-small-action" onClick={() => openAttendance(session.id)}><UsersRound aria-hidden="true" />{copy.seeAttendance}</button>
                      </>
                    )}
                  </div>
                  {attendance?.sessionId === session.id && (
                    <div className="attendance-list">
                      <strong>{copy.participants} ({attendance.people.length})</strong>
                      {attendance.people.length === 0 ? <p>{copy.noParticipants}</p> : attendance.people.map((person, index) => (
                        <div key={`${person.name}-${index}`} className="attendance-person">
                          <span className="attendance-avatar">{person.name.slice(0, 1).toUpperCase()}</span>
                          <span>{person.name}</span>
                          <span className={`attendance-status ${person.status === 'completed' ? 'attendance-completed' : person.status === 'left-early' ? 'attendance-left-early' : ''}`}>
                            {person.status === 'completed' ? copy.attendanceCompleted : person.status === 'left-early' ? copy.attendanceLeftEarly : copy.activeSession}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
        <p className="community-timezone-note">{copy.localTimeNote} {copy.earlyExitPenalty}</p>
      </section>
    </div>
  )
}

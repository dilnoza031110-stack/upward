'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, Clock3, Pause, Play, RotateCcw, Sparkles, Square, Timer } from 'lucide-react'
import type { ActiveFocusRecord, Copy, FocusRecord, TaskRecord } from '@/lib/types'

type FocusViewProps = {
  copy: Copy
  language: string
  tasks: TaskRecord[]
  sessions: FocusRecord[]
  activeFocus: ActiveFocusRecord | null
  selectedTaskId: number | null
  onTaskSelect: (taskId: number | null) => void
  goalMinutes: number
  saving: boolean
  error: string
  onGoalChange: (minutes: number) => void
  onStart: () => void
  onPause: (sessionId: string) => void
  onResume: (sessionId: string) => void
  onReset: (sessionId: string) => void
  onComplete: (sessionId: string) => void
}

const goalOptions = [15, 20, 25, 45, 60]

function formatClock(totalSeconds: number) {
  const safe = Math.max(0, totalSeconds)
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function FocusView({ copy, tasks, sessions, activeFocus, selectedTaskId, onTaskSelect, goalMinutes, saving, error, onGoalChange, onStart, onPause, onResume, onReset, onComplete }: FocusViewProps) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!activeFocus) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [activeFocus])

  const openTasks = useMemo(() => tasks.filter((task) => !task.completed), [tasks])
  const selectedTask = openTasks.find((task) => task.id === selectedTaskId) ?? null

  const running = activeFocus !== null && activeFocus.pausedAt === null
  const elapsedSeconds = useMemo(() => {
    if (!activeFocus) return 0
    const started = new Date(activeFocus.startedAt).getTime()
    const pausedBonus = activeFocus.pausedAt ? Math.floor((new Date(activeFocus.pausedAt).getTime() - started) / 1000) : Math.floor((now - started) / 1000)
    return Math.max(0, pausedBonus - activeFocus.pausedSeconds)
  }, [activeFocus, now])
  const goalSeconds = goalMinutes * 60
  const remainingSeconds = Math.max(0, goalSeconds - elapsedSeconds)
  const progress = Math.min(100, (elapsedSeconds / goalSeconds) * 100)

  return (
    <div className="page-stack focus-page">
      <header className="page-title-block">
        <span className="eyebrow">{copy.makeSpace}<i className="eyebrow-line" /></span>
        <h1>{copy.focusRoom}</h1>
        <p>{copy.focusSubhead}</p>
      </header>

      <div className="focus-layout">
        <section className="focus-timer-card" aria-live="polite">
          <div className="timer-card-top">
            <span className="timer-mode">{activeFocus ? (running ? copy.inFocus : copy.paused) : copy.readyWhenYouAre}</span>
            <span className="timer-label">{copy.focusGoal}: {goalMinutes} {copy.minutes}</span>
          </div>
          <div className="timer-wrap">
            <svg className="timer-progress" viewBox="0 0 120 120" aria-hidden="true">
              <circle className="timer-progress-track" cx="60" cy="60" r="54" />
              <circle className="timer-progress-bar" cx="60" cy="60" r="54" strokeDasharray={`${(progress * 3.39).toFixed(2)} 339.29`} />
            </svg>
            <div className="timer-face">
              {activeFocus ? (
                <strong className="timer-time">{formatClock(remainingSeconds)}</strong>
              ) : (
                <strong className="timer-time">{goalMinutes}:00</strong>
              )}
              <span>{activeFocus ? copy.timeLeft : copy.focusGoal}</span>
            </div>
          </div>
          <div className="timer-controls">
            {!activeFocus && (
              <button className="timer-main-button primary-button" onClick={onStart} disabled={saving}><Play aria-hidden="true" />{copy.start}</button>
            )}
            {activeFocus && running && (
              <button className="timer-main-button secondary-button" onClick={() => onPause(activeFocus.id)} disabled={saving}><Pause aria-hidden="true" />{copy.pause}</button>
            )}
            {activeFocus && !running && (
              <button className="timer-main-button primary-button" onClick={() => onResume(activeFocus.id)} disabled={saving}><Play aria-hidden="true" />{copy.resume}</button>
            )}
            {activeFocus && (
              <>
                <button className="finish-button primary-button" onClick={() => onComplete(activeFocus.id)} disabled={saving || !running || elapsedSeconds + 3 < goalSeconds}><Check aria-hidden="true" />{copy.finish}</button>
                <button className="text-button" onClick={() => { if (window.confirm(copy.resetConfirm)) onReset(activeFocus.id) }} disabled={saving}><RotateCcw aria-hidden="true" />{copy.reset}</button>
              </>
            )}
          </div>
          {error && <p role="alert" className="form-error">{error}</p>}
          {selectedTask && <p className="focus-tip"><Sparkles aria-hidden="true" />{copy.focusOnTask}: {selectedTask.title} · {copy.autoCompleteNote}</p>}
        </section>

        <aside className="focus-side page-stack">
          <div className="panel goal-setting">
            <h2 className="panel-heading"><Timer aria-hidden="true" />{copy.focusGoal}</h2>
            <div className="goal-options" role="radiogroup" aria-label={copy.focusGoalLabel}>
              {goalOptions.map((option) => (
                <button key={option} className={option === goalMinutes ? 'goal-option goal-option-active' : 'goal-option'} role="radio" aria-checked={option === goalMinutes} disabled={activeFocus !== null} onClick={() => onGoalChange(option)}>
                  {option}<small>{copy.minutesShort}</small>
                </button>
              ))}
            </div>
            <label className="field-label focus-task-select">{copy.currentTask}
              <select value={selectedTaskId ?? ''} disabled={activeFocus !== null} onChange={(event) => onTaskSelect(event.target.value === '' ? null : Number(event.target.value))}>
                <option value="">{copy.focusWithoutTask}</option>
                {openTasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
              </select>
            </label>
          </div>

          <div className="panel">
            <h2 className="panel-heading"><Clock3 aria-hidden="true" />{copy.sessions}</h2>
            {sessions.length === 0 ? (
              <p className="no-session">{copy.noSessions}</p>
            ) : (
              <ul className="session-list">
                {sessions.slice(0, 8).map((session) => (
                  <li key={session.id} className="session-row">
                    <span className="session-date">{new Date(session.startedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                    <span className="session-check"><Check aria-hidden="true" />{session.goalMinutes} {copy.minutesShort}</span>
                    <span className="session-count">+{session.rewardCoins}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

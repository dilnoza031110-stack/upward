'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowUpRight, Check, Clock3, Gem, ListChecks, Plus, Timer, Trash2, TrendingUp } from 'lucide-react'
import { createTask } from '@/app/actions'
import type { Copy, Language, TaskRecord, WalletRecord } from '@/lib/types'

type HomeViewProps = {
  name: string
  tasks: TaskRecord[]
  focusMinutes: number
  completedThisWeek: number
  wallet: WalletRecord
  language: Language
  copy: Copy
  onOpenFocus: (taskId: number | null) => void
  onTaskCreated: (task: TaskRecord) => void
  onTaskDeleted: (taskId: number) => void
  onOpenLeaderboard: () => void
}

const categories = ['Study', 'Personal', 'Health', 'Work'] as const

export function HomeView({ name, tasks, focusMinutes, completedThisWeek, wallet, language, copy, onOpenFocus, onTaskCreated, onTaskDeleted, onOpenLeaderboard }: HomeViewProps) {
  const [formOpen, setFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const hour = new Date().getHours()
  const greeting = hour < 12 ? copy.greeting : copy.goodMorning
  const todaysTasks = tasks.filter((task) => {
    const today = new Date().toISOString().slice(0, 10)
    return (task.scheduledDate ?? task.dueAt?.slice(0, 10) ?? '') <= today
  })
  const openTasks = todaysTasks.filter((task) => !task.completed)
  const doneCount = todaysTasks.length - openTasks.length

  async function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaving(true)
    const formData = new FormData(event.currentTarget)
    try {
      const created = await createTask({
        title: String(formData.get('title') ?? ''),
        category: String(formData.get('category') ?? 'Study'),
        priority: String(formData.get('priority') ?? 'medium'),
        scheduledDate: String(formData.get('scheduledDate') ?? new Date().toISOString().slice(0, 10)),
        estimatedMinutes: Number(formData.get('estimatedMinutes') ?? 25),
      })
      onTaskCreated(created)
      setFormOpen(false)
    } catch {
      setError(copy.taskError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-stack">
      <header className="page-title-block">
        <span className="eyebrow">{copy.yourDay}<i className="eyebrow-line" /></span>
        <div className="welcome-row">
          <h1>{greeting}, {name.split(' ')[0]}</h1>
          <span className="welcome-stamp"><Clock3 aria-hidden="true" />{new Date().toLocaleDateString(language === 'en' ? 'en-US' : language === 'ru' ? 'ru-RU' : 'uz-UZ', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        </div>
        <p>{copy.dashboardIntro}</p>
      </header>

      <section className="stat-grid" aria-label={copy.balances}>
        <button className="balance-card" onClick={onOpenLeaderboard}>
          <span className="balance-icon"><Gem aria-hidden="true" /></span>
          <span className="balance-copy">
            <small>{copy.growingPoints}</small>
            <strong className="balance-gp">{wallet.weeklyGp}</strong>
            <span className="balance-note">{copy.weeklyResetHint}</span>
          </span>
          <span className="balance-open-hint"><ArrowUpRight aria-hidden="true" /></span>
        </button>
        <div className="balance-card balance-coin">
          <span className="balance-icon"><TrendingUp aria-hidden="true" /></span>
          <span className="balance-copy">
            <small>{copy.coins}</small>
            <strong>{wallet.coins}</strong>
            <span className="balance-note">{copy.coinsStay}</span>
          </span>
        </div>
      </section>

      <section className="home-columns">
        <div className="panel">
          <header className="panel-heading">
            <h2><ListChecks aria-hidden="true" />{copy.todayPlan}</h2>
            <button className="text-button" onClick={() => setFormOpen((open) => !open)}>{formOpen ? copy.cancel : copy.addTask}<Plus aria-hidden="true" /></button>
          </header>
          {formOpen && (
            <form className="task-form" onSubmit={submitTask}>
              <label className="field-label">{copy.taskTitle}
                <input name="title" required minLength={2} maxLength={120} placeholder={copy.taskPlaceholder} />
              </label>
              <div className="form-row">
                <label className="field-label">{copy.category}
                  <select name="category" defaultValue="Study">
                    {categories.map((category) => <option key={category} value={category}>{copy[category.toLowerCase() as 'study' | 'personal' | 'health' | 'work']}</option>)}
                  </select>
                </label>
                <label className="field-label">{copy.priority}
                  <select name="priority" defaultValue="medium">
                    <option value="low">{copy.low}</option>
                    <option value="medium">{copy.medium}</option>
                    <option value="high">{copy.high}</option>
                  </select>
                </label>
              </div>
              <div className="form-row">
                <label className="field-label">{copy.dueDate}
                  <input name="scheduledDate" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
                </label>
                <label className="field-label">{copy.estimate}
                  <input name="estimatedMinutes" type="number" min={5} max={480} step={5} defaultValue={25} className="estimate-input" />
                </label>
              </div>
              {error && <p role="alert" className="form-error">{error}</p>}
              <button className="primary-button" type="submit" disabled={saving}>{saving ? copy.saving : copy.saveTask}</button>
            </form>
          )}
          {todaysTasks.length === 0 ? (
            <div className="empty-plan">
              <span className="empty-illustration"><Check aria-hidden="true" /></span>
              <h3>{copy.noTasks}</h3>
              <p>{copy.addFirstTask}</p>
            </div>
          ) : (
            <ul className="task-list">
              {todaysTasks.map((task) => (
                <li key={task.id} className={task.completed ? 'task-row task-row-done' : 'task-row'}>
                  <div className="task-main">
                    <strong>{task.title}</strong>
                    <span className="task-meta">
                      <i className={`task-category category-${task.category.toLowerCase()}`}>{task.category}</i>
                      <i className={`priority-dot priority-${task.priority}`} aria-hidden="true" />
                      <span>{task.estimatedMinutes} {copy.minutesShort}</span>
                      {task.completed && <span className="task-complete-label"><Check aria-hidden="true" />{copy.done}</span>}
                    </span>
                  </div>
                  <div className="task-actions">
                    {!task.completed && <button className="task-open" onClick={() => onOpenFocus(task.id)} aria-label={copy.focusOnTask}><Timer aria-hidden="true" /></button>}
                    <button className="task-delete" onClick={() => { if (window.confirm(copy.deleteConfirm)) onTaskDeleted(task.id) }} aria-label={copy.deleteTask}><Trash2 aria-hidden="true" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="page-stack">
          <div className="reflection-card">
            <span className="eyebrow">{copy.oneThing}<i className="eyebrow-line" /></span>
            <p>{copy.focusEncouragement}</p>
            <div className="focus-today-stats">
              <div><strong>{focusMinutes}</strong><span>{copy.focusedToday}</span></div>
              <div><strong>{doneCount}</strong><span>{copy.completedTasks}</span></div>
              <div><strong>{openTasks.length}</strong><span>{copy.left}</span></div>
            </div>
            <button className="primary-button" onClick={() => onOpenFocus(null)}><Timer aria-hidden="true" />{copy.startFocus}</button>
          </div>
          <div className="reflection-card story-note">
            <span className="eyebrow">{copy.aNoteToSelf}<i className="eyebrow-line" /></span>
            <p>{copy.smallSteps}</p>
            <span className="story-dot" aria-hidden="true" />
          </div>
        </aside>
      </section>
    </div>
  )
}

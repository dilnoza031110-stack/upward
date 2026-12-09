'use client'

import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, CirclePieChart, LineChart as LineChartIcon, Plus, Target, TrendingUp } from 'lucide-react'
import { CartesianGrid, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { createTask } from '@/app/actions'
import { formatLocalDate } from '@/lib/date-utils'
import type { Copy, FocusRecord, TaskRecord } from '@/lib/types'

type ProgressViewProps = {
  copy: Copy
  sessions: FocusRecord[]
  tasks: TaskRecord[]
  language: string
  onTaskCreated: (task: TaskRecord) => void
}

type ReportPeriod = 'daily' | 'weekly' | 'monthly'
type ChartMode = 'line' | 'pie'

export function ProgressView({ copy, sessions, tasks, language, onTaskCreated }: ProgressViewProps) {
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('weekly')
  const [chartMode, setChartMode] = useState<ChartMode>('line')
  const [cursorDate, setCursorDate] = useState(() => new Date())
  const [selectedDate, setSelectedDate] = useState(() => formatLocalDate(new Date()))
  const [formOpen, setFormOpen] = useState(false)
  const [error, setError] = useState('')

  const locale = language === 'ru' ? 'ru-RU' : language === 'uz' ? 'uz-UZ' : 'en-US'

  const periodStart = useMemo(() => {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    if (reportPeriod === 'weekly') start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
    if (reportPeriod === 'monthly') start.setDate(1)
    return start
  }, [reportPeriod])

  const periodSessions = useMemo(() => sessions.filter((session) => new Date(session.startedAt) >= periodStart), [sessions, periodStart])
  const periodTasks = useMemo(() => tasks.filter((task) => task.completedAt && new Date(task.completedAt) >= periodStart), [tasks, periodStart])
  const periodMinutes = Math.round(periodSessions.reduce((sum, session) => sum + session.durationSeconds, 0) / 60)

  const activityData = useMemo(() => {
    const buckets = new Map<string, number>()
    const dayCount = reportPeriod === 'daily' ? 1 : reportPeriod === 'weekly' ? 7 : 30
    for (let offset = dayCount - 1; offset >= 0; offset -= 1) {
      const day = new Date()
      day.setDate(day.getDate() - offset)
      buckets.set(formatLocalDate(day), 0)
    }
    sessions.forEach((session) => {
      const key = formatLocalDate(new Date(session.startedAt))
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + Math.round(session.durationSeconds / 60))
    })
    return [...buckets.entries()].map(([day, minutes]) => ({
      day: new Date(`${day}T00:00:00`).toLocaleDateString(locale, { weekday: 'short' }),
      minutes,
    }))
  }, [sessions, reportPeriod, locale])

  const completionData = useMemo(() => {
    const completed = periodTasks.length
    const remaining = tasks.length - tasks.filter((task) => task.completed).length
    return [
      { name: copy.done, value: completed, fill: '#0c2bf7' },
      { name: copy.left, value: Math.max(0, remaining), fill: '#bdd0ff' },
    ].filter((slice) => slice.value > 0)
  }, [tasks, periodTasks, copy])

  const completionRate = tasks.length === 0 ? 0 : Math.round((tasks.filter((task) => task.completed).length / tasks.length) * 100)

  const monthCells = useMemo(() => {
    const first = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1)
    const startOffset = (first.getDay() + 6) % 7
    const cells: Array<{ date: string | null; day: number | null }> = []
    for (let blank = 0; blank < startOffset; blank += 1) cells.push({ date: null, day: null })
    const daysInMonth = new Date(cursorDate.getFullYear(), cursorDate.getMonth() + 1, 0).getDate()
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), day)
      cells.push({ date: formatLocalDate(date), day })
    }
    return cells
  }, [cursorDate])

  const daySessions = sessions.filter((session) => formatLocalDate(new Date(session.startedAt)) === selectedDate)
  const dayTasks = tasks.filter((task) => (task.scheduledDate ?? task.dueAt?.slice(0, 10) ?? '') === selectedDate)
  const dayMinutes = Math.round(daySessions.reduce((sum, session) => sum + session.durationSeconds, 0) / 60)

  async function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const formData = new FormData(event.currentTarget)
    try {
      const created = await createTask({
        title: String(formData.get('title') ?? ''),
        category: String(formData.get('category') ?? 'Study'),
        priority: String(formData.get('priority') ?? 'medium'),
        scheduledDate: selectedDate,
        estimatedMinutes: Number(formData.get('estimatedMinutes') ?? 25),
      })
      onTaskCreated(created)
      setFormOpen(false)
    } catch {
      setError(copy.taskError)
    }
  }

  return (
    <div className="page-stack">
      <header className="page-title-block">
        <span className="eyebrow">{copy.aDayAtATime}<i className="eyebrow-line" /></span>
        <h1>{copy.progressTitle}</h1>
        <p>{copy.progressSubhead}</p>
      </header>

      <section className="progress-summary" aria-label={copy.reportPeriod}>
        <div className="chart-mode-toggle period-toggle" role="radiogroup" aria-label={copy.reportPeriod}>
          {(['daily', 'weekly', 'monthly'] as ReportPeriod[]).map((option) => (
            <button key={option} role="radio" aria-checked={reportPeriod === option} className={reportPeriod === option ? 'active' : ''} onClick={() => setReportPeriod(option)}>{copy[option]}</button>
          ))}
        </div>
        <div className="progress-summary-card">
          <div>
            <span className="summary-label">{copy.totalFocus}</span>
            <strong className="progress-summary-primary">{periodMinutes}<small> {copy.minutesShort}</small></strong>
          </div>
          <div>
            <span className="summary-label">{copy.completedTasks}</span>
            <strong className="progress-summary-primary">{periodTasks.length}</strong>
          </div>
          <div>
            <span className="summary-label">{copy.completion}</span>
            <strong className="progress-summary-primary">{completionRate}%</strong>
          </div>
        </div>
        <p className="chart-period-total">{reportPeriod === 'daily' ? copy.dailyReport : reportPeriod === 'weekly' ? copy.weeklyReport : copy.monthlyReport} · {copy.earnedOnSelectedDay}: {periodSessions.reduce((sum, session) => sum + session.rewardGp, 0)} GP</p>
      </section>

      <section className="panel chart-panel">
        <header className="panel-heading progress-chart-controls">
          <h2><TrendingUp aria-hidden="true" />{copy.activity}</h2>
          <div className="chart-mode-toggle" role="radiogroup" aria-label={copy.chartType}>
            <button role="radio" aria-checked={chartMode === 'line'} className={chartMode === 'line' ? 'active' : ''} onClick={() => setChartMode('line')}><LineChartIcon aria-hidden="true" />{copy.lineChart}</button>
            <button role="radio" aria-checked={chartMode === 'pie'} className={chartMode === 'pie' ? 'active' : ''} onClick={() => setChartMode('pie')}><CirclePieChart aria-hidden="true" />{copy.pieChart}</button>
          </div>
        </header>
        {sessions.length === 0 && periodTasks.length === 0 ? (
          <p className="chart-empty"><span className="chart-empty-mark"><Target aria-hidden="true" /></span>{copy.noProgress}</p>
        ) : chartMode === 'line' ? (
          <div className="productivity-chart" aria-label={copy.activity}>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={activityData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border, #e8ecf5)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip formatter={(value) => [`${value} ${copy.minutesShort}`, copy.focusTime]} />
                <Line type="monotone" dataKey="minutes" stroke="var(--primary, #0c2bf7)" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="productivity-chart productivity-chart-pie" aria-label={copy.completion}>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={completionData} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={4}>
                  {completionData.map((slice) => <circle key={slice.name} fill={slice.fill} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="panel calendar-panel">
        <header className="calendar-controls">
          <h2 className="calendar-heading"><CalendarDays aria-hidden="true" />{copy.planAhead}</h2>
          <div className="calendar-controls">
            <button className="icon-button" onClick={() => setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() - 1, 1))} aria-label={copy.previousMonth}><ChevronLeft aria-hidden="true" /></button>
            <span>{cursorDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</span>
            <button className="icon-button" onClick={() => setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() + 1, 1))} aria-label={copy.nextMonth}><ChevronRight aria-hidden="true" /></button>
          </div>
        </header>
        <div className="month-calendar" role="grid" aria-label={copy.scheduledTasks}>
          {copy.weekDays.map((weekday) => <span key={weekday} className="calendar-weekdays">{weekday}</span>)}
          {monthCells.map((cell, index) => {
            if (!cell.date) return <span key={`blank-${index}`} />
            const dayTasksForCell = tasks.filter((task) => (task.scheduledDate ?? task.dueAt?.slice(0, 10) ?? '') === cell.date)
            const daySessionsForCell = sessions.filter((session) => formatLocalDate(new Date(session.startedAt)) === cell.date)
            return (
              <button key={cell.date} role="gridcell" className={cell.date === selectedDate ? 'calendar-day active' : 'calendar-day'} onClick={() => setSelectedDate(cell.date!)}>
                <span>{cell.day}</span>
                <span className="calendar-markers">
                  {dayTasksForCell.length > 0 && <i className="calendar-legend-task" aria-hidden="true" />}
                  {daySessionsForCell.length > 0 && <i className="calendar-legend-focus" aria-hidden="true" />}
                </span>
              </button>
            )
          })}
        </div>
        <div className="calendar-legend">
          <span><i className="calendar-legend-task" aria-hidden="true" />{copy.scheduled}</span>
          <span><i className="calendar-legend-focus" aria-hidden="true" />{copy.focusTime}</span>
        </div>

        <div className="selected-day-summary">
          <div className="selected-day-icon"><CalendarDays aria-hidden="true" /></div>
          <div className="selected-day-tasks">
            <strong>{new Date(`${selectedDate}T00:00:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}</strong>
            <span>{dayMinutes} {copy.minutesShort} · {copy.focusTime} · {dayTasks.length} {copy.taskUnit}</span>
            {dayTasks.length === 0 && <p className="calendar-empty-note">{copy.noTasksForDate}</p>}
            <ul className="scheduled-task-list">
              {dayTasks.map((task) => (
                <li key={task.id} className={task.completed ? 'scheduled-task-row scheduled-task-done' : 'scheduled-task-row'}>
                  <span>{task.title}</span>
                  <span className="scheduled-task-state">{task.completed ? copy.done : task.priority}</span>
                </li>
              ))}
            </ul>
          </div>
          <button className="selected-day-action secondary-button" onClick={() => setFormOpen((open) => !open)}><Plus aria-hidden="true" />{copy.addTaskForDate}</button>
        </div>
        {formOpen && (
          <form className="task-form" onSubmit={submitTask}>
            <label className="field-label">{copy.taskTitle}
              <input name="title" required minLength={2} maxLength={120} placeholder={copy.taskPlaceholder} />
            </label>
            <div className="form-row">
              <label className="field-label">{copy.category}
                <select name="category" defaultValue="Study">
                  <option value="Study">{copy.study}</option>
                  <option value="Personal">{copy.personal}</option>
                  <option value="Health">{copy.health}</option>
                  <option value="Work">{copy.work}</option>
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
            <input type="hidden" name="scheduledDate" value={selectedDate} />
            <label className="field-label">{copy.estimate}
              <input name="estimatedMinutes" type="number" min={5} max={480} step={5} defaultValue={25} className="estimate-input" />
            </label>
            {error && <p role="alert" className="form-error">{error}</p>}
            <button className="primary-button" type="submit">{copy.saveTask}</button>
          </form>
        )}
      </section>
    </div>
  )
}

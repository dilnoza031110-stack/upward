'use client'

import { Crown, Gem, Medal, Trophy, X } from 'lucide-react'
import type { Copy, LeaderboardEntry, LeaderboardPeriod, WalletRecord } from '@/lib/types'

type LeaderboardDialogProps = {
  entries: LeaderboardEntry[]
  loading: boolean
  error: string
  period: LeaderboardPeriod
  wallet: WalletRecord
  copy: Copy
  onClose: () => void
  onPeriodChange: (period: LeaderboardPeriod) => void
  onVisibilityChange: (visible: boolean) => Promise<WalletRecord>
}

export function LeaderboardDialog({ entries, loading, error, period, wallet, copy, onClose, onPeriodChange, onVisibilityChange }: LeaderboardDialogProps) {
  const podium = entries.slice(0, 3)
  const rest = entries.slice(3)
  const podiumIcons = [Crown, Medal, Trophy]

  return (
    <div className="leaderboard-backdrop" role="presentation" onClick={onClose}>
      <section className="leaderboard-dialog" role="dialog" aria-modal="true" aria-label={copy.leaderboard} onClick={(event) => event.stopPropagation()}>
        <header className="leaderboard-header">
          <span className="ranking-kicker">{copy.globalRanking}</span>
          <h2><Trophy aria-hidden="true" />{copy.leaderboard}</h2>
          <button className="ranking-close icon-button" onClick={onClose} aria-label={copy.close}><X aria-hidden="true" /></button>
        </header>

        <div className="ranking-period-tabs" role="radiogroup" aria-label={copy.reportPeriod}>
          <button role="radio" aria-checked={period === 'weekly'} className={period === 'weekly' ? 'active' : ''} onClick={() => onPeriodChange('weekly')}>{copy.weekly}</button>
          <button role="radio" aria-checked={period === 'lifetime'} className={period === 'lifetime' ? 'active' : ''} onClick={() => onPeriodChange('lifetime')}>{copy.lifetime}</button>
        </div>

        <div className="leaderboard-join">
          <div className="setting-copy">
            <strong>{wallet.showOnLeaderboard ? copy.joinedLeaderboard : copy.joinLeaderboard}</strong>
            <small>{wallet.showOnLeaderboard ? copy.leaderboardOptedIn : copy.leaderboardOptInHint}</small>
          </div>
          <button
            role="switch"
            aria-checked={wallet.showOnLeaderboard}
            className={wallet.showOnLeaderboard ? 'setting-switch setting-switch-on' : 'setting-switch'}
            onClick={() => onVisibilityChange(!wallet.showOnLeaderboard)}
          >
            <span className="setting-status" />
          </button>
        </div>

        {loading && <p className="leaderboard-empty">{copy.loadingLeaderboard}</p>}
        {error && <p role="alert" className="form-error">{error}</p>}
        {!loading && !error && entries.length === 0 && (
          <p className="leaderboard-empty"><span className="leaderboard-empty-icon"><Trophy aria-hidden="true" /></span>{copy.noLeaderboard}</p>
        )}

        {!loading && entries.length > 0 && (
          <div className="leaderboard-list">
            <div className="ranking-podium">
              {podium.map((entry, index) => {
                const Icon = podiumIcons[index]
                return (
                  <div key={`${entry.name}-${index}`} className={`podium-card podium-place-${index + 1}${entry.isCurrentUser ? ' leaderboard-entry-current' : ''}`}>
                    <span className="podium-crown"><Icon aria-hidden="true" /></span>
                    <span className="podium-avatar">{entry.name.slice(0, 1).toUpperCase()}</span>
                    <strong className="leaderboard-name">{entry.name}</strong>
                    <span className="podium-score"><Gem aria-hidden="true" />{period === 'weekly' ? entry.weeklyGp : entry.lifetimeGp}</span>
                    <span className="podium-rank">#{index + 1}</span>
                  </div>
                )
              })}
            </div>
            {rest.length > 0 && <h3 className="ranking-section-title">{copy.morePlayers}</h3>}
            <ul className="ranking-list">
              {rest.map((entry, index) => (
                <li key={`${entry.name}-${index}`} className={entry.isCurrentUser ? 'ranking-row ranking-row-current' : 'ranking-row'}>
                  <span className="ranking-number">#{index + 4}</span>
                  <span className="ranking-avatar">{entry.name.slice(0, 1).toUpperCase()}</span>
                  <span className="ranking-name">{entry.name}</span>
                  <span className="podium-score"><Gem aria-hidden="true" />{period === 'weekly' ? entry.weeklyGp : entry.lifetimeGp}</span>
                </li>
              ))}
            </ul>
            <p className="ranking-trend">{period === 'weekly' ? copy.weeklyResetHint : copy.lifetimeResetHint}</p>
          </div>
        )}
      </section>
    </div>
  )
}

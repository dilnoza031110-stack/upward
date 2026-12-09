'use client'

import { useState } from 'react'
import { Check, Gem, Globe2, LogOut, Moon, Palette, Pencil, ShieldCheck, Sun, UserRound, Wallet } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { avatarCatalog } from '@/lib/avatar-catalog'
import { languages } from '@/lib/i18n'
import type { Copy, FocusRecord, Language, ProfilePreferences, WalletRecord } from '@/lib/types'

type ProfileViewProps = {
  copy: Copy
  name: string
  email: string
  sessions: FocusRecord[]
  language: Language
  wallet: WalletRecord
  preferences: ProfilePreferences
  unlockedAvatars: string[]
  onLanguageChange: (language: Language) => void
  onNameSave: (name: string) => Promise<string>
  onThemeChange: (theme: 'light' | 'dark') => Promise<void>
  onAvatarSelect: (avatarKey: string) => Promise<void>
  onAvatarPurchase: (avatarKey: string) => Promise<WalletRecord>
  onLeaderboardChange: (visible: boolean) => Promise<WalletRecord>
}

export function ProfileView({ copy, name, email, sessions, language, wallet, preferences, unlockedAvatars, onLanguageChange, onNameSave, onThemeChange, onAvatarSelect, onAvatarPurchase, onLeaderboardChange }: ProfileViewProps) {
  const [editingName, setEditingName] = useState(false)
  const [nameValue, setNameValue] = useState(name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const totalMinutes = Math.round(sessions.reduce((sum, session) => sum + session.durationSeconds, 0) / 60)

  async function saveName() {
    setSaving(true)
    setError('')
    try {
      await onNameSave(nameValue)
      setEditingName(false)
      setNotice(copy.communitySessionSaved)
    } catch {
      setError(copy.profileError)
    } finally {
      setSaving(false)
    }
  }

  async function chooseAvatar(avatarKey: string) {
    setError('')
    setSaving(true)
    try {
      const owned = avatarCatalog.find((avatar) => avatar.key === avatarKey)?.cost === 0 || unlockedAvatars.includes(avatarKey)
      if (owned) {
        await onAvatarSelect(avatarKey)
      } else {
        try {
          await onAvatarPurchase(avatarKey)
        } catch {
          setError(copy.notEnoughCoins)
        }
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-stack">
      <header className="page-title-block">
        <span className="eyebrow">{copy.yourSpace}<i className="eyebrow-line" /></span>
        <h1>{copy.profileTitle}</h1>
        <p>{copy.profileIntro}</p>
      </header>

      <section className="profile-card">
        <div className="profile-identity">
          <span className={`profile-avatar avatar-tone-${preferences.avatarKey}`}><UserRound aria-hidden="true" /></span>
          <div>
            <strong>{name}</strong>
            <span>{email}</span>
            <span className="profile-badge">@{preferences.username}</span>
          </div>
          {!editingName && <button className="profile-edit-button secondary-button" onClick={() => setEditingName(true)}><Pencil aria-hidden="true" />{copy.editName}</button>}
        </div>
        {editingName && (
          <div className="profile-name-form">
            <label className="field-label">{copy.name}
              <input value={nameValue} onChange={(event) => setNameValue(event.target.value)} minLength={2} maxLength={60} />
            </label>
            <div className="dialog-actions">
              <button className="profile-cancel-button secondary-button" onClick={() => { setEditingName(false); setNameValue(name) }}>{copy.cancel}</button>
              <button className="profile-save-button primary-button" onClick={saveName} disabled={saving}>{saving ? copy.saving : copy.save}</button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="form-error profile-error">{error}</p>}
        {notice && !error && <p className="community-result community-result-complete">{notice}</p>}
        <div className="profile-stats">
          <div><Gem aria-hidden="true" /><strong>{wallet.lifetimeGp}</strong><span>{copy.growingPoints}</span></div>
          <div><Wallet aria-hidden="true" /><strong>{wallet.coins}</strong><span>{copy.coins}</span></div>
          <div><Check aria-hidden="true" /><strong>{totalMinutes}</strong><span>{copy.totalFocusTime}</span></div>
        </div>
      </section>

      <section className="panel settings-panel">
        <h2 className="panel-heading"><ShieldCheck aria-hidden="true" />{copy.account}</h2>

        <div className="setting-row">
          <span className="setting-icon"><Globe2 aria-hidden="true" /></span>
          <div className="setting-copy">
            <strong>{copy.language}</strong>
            <small>{copy.languageHint}</small>
          </div>
          <div className="language-choices">
            {languages.map((item) => (
              <button key={item.code} className={language === item.code ? 'language-choice language-choice-active' : 'language-choice'} onClick={() => onLanguageChange(item.code)}>{item.native}</button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <span className="setting-icon"><Palette aria-hidden="true" /></span>
          <div className="setting-copy">
            <strong>{copy.appearance}</strong>
            <small>{copy.makeItYours}</small>
          </div>
          <div className="theme-switch">
            <button className={preferences.theme === 'light' ? 'theme-choice theme-choice-active' : 'theme-choice'} onClick={() => onThemeChange('light')}><Sun aria-hidden="true" />{copy.lightTheme}</button>
            <button className={preferences.theme === 'dark' ? 'theme-choice theme-choice-active' : 'theme-choice'} onClick={() => onThemeChange('dark')}><Moon aria-hidden="true" />{copy.darkTheme}</button>
          </div>
        </div>

        <div className="setting-row">
          <span className="setting-icon"><Gem aria-hidden="true" /></span>
          <div className="setting-copy">
            <strong>{copy.weeklyLeaderboard}</strong>
            <small>{wallet.showOnLeaderboard ? copy.leaderboardOptedIn : copy.leaderboardOptInHint}</small>
          </div>
          <button
            role="switch"
            aria-checked={wallet.showOnLeaderboard}
            className={wallet.showOnLeaderboard ? 'setting-switch setting-switch-on' : 'setting-switch'}
            onClick={() => onLeaderboardChange(!wallet.showOnLeaderboard)}
          >
            <span className="setting-status" />
          </button>
        </div>

        <div className="setting-row setting-footer">
          <span className="setting-icon setting-icon-muted"><LogOut aria-hidden="true" /></span>
          <div className="setting-copy"><strong>{copy.signOut}</strong></div>
          <button className="signout-button secondary-button" onClick={async () => { await authClient.signOut(); window.location.href = '/sign-in' }}>{copy.signOut}</button>
        </div>
      </section>

      <section className="panel avatar-shop-panel">
        <h2 className="panel-heading"><Palette aria-hidden="true" />{copy.avatarCollection}</h2>
        <p className="avatar-shop-intro">{copy.avatarShopDescription}</p>
        <p className="avatar-shop-balance">{copy.coins}: <strong>{wallet.coins}</strong></p>
        <div className="avatar-grid">
          {avatarCatalog.map((avatar) => {
            const owned = avatar.cost === 0 || unlockedAvatars.includes(avatar.key)
            const selected = preferences.avatarKey === avatar.key
            return (
              <button key={avatar.key} className={selected ? 'avatar-option avatar-option-selected' : 'avatar-option'} onClick={() => chooseAvatar(avatar.key)} disabled={saving}>
                <span className={`avatar-art avatar-tone-${avatar.key}`}><Check className="avatar-selected-check" aria-hidden="true" /></span>
                <strong>{copy[`avatar${avatar.label.replace(/[^a-z]/gi, '') as 'avatarSprout'}` as keyof typeof copy] ?? avatar.label}</strong>
                <span>{selected ? copy.selected : owned ? copy.chooseAvatar : `${avatar.cost}`}</span>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

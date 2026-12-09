'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react'
import { authClient } from '@/lib/auth-client'

type AuthFormProps = { mode: 'sign-in' | 'sign-up' }

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get('email') ?? '').trim()
    const password = String(formData.get('password') ?? '')
    const name = String(formData.get('name') ?? '').trim()

    const result = mode === 'sign-up'
      ? await authClient.signUp.email({ name, email, password })
      : await authClient.signIn.email({ email, password })

    setPending(false)
    if (result.error) {
      setError('We couldn’t complete that request. Check your details and try again.')
      return
    }
    router.push('/')
    router.refresh()
  }

  return (
    <div className="auth-card">
      <div className="auth-card-top">
        <span className="auth-eyebrow">{mode === 'sign-up' ? 'YOUR NEXT CHAPTER' : 'WELCOME BACK'}</span>
        <h1>{mode === 'sign-up' ? 'Create your account' : 'Sign in to Upward'}</h1>
        <p>{mode === 'sign-up' ? 'A little more focus. A little more you.' : 'Pick up where your progress left off.'}</p>
      </div>
      <form className="auth-form" onSubmit={onSubmit}>
        {mode === 'sign-up' && <label className="field-label">Your name<input name="name" autoComplete="name" placeholder="Alex Morgan" required minLength={2} maxLength={80} /></label>}
        <label className="field-label">Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
        <label className="field-label">Password<span className="password-input"><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} placeholder="At least 8 characters" required minLength={8} /><button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff /> : <Eye />}</button></span></label>
        {error && <p role="alert" className="form-error">{error}</p>}
        <button className="primary-button auth-submit" type="submit" disabled={pending}>{pending ? 'Please wait…' : mode === 'sign-up' ? 'Create account' : 'Sign in'} <ArrowRight aria-hidden="true" /></button>
      </form>
      <p className="auth-switch">{mode === 'sign-up' ? 'Already have an account?' : 'New to Upward?'} <Link href={mode === 'sign-up' ? '/sign-in' : '/sign-up'}>{mode === 'sign-up' ? 'Sign in' : 'Create an account'}</Link></p>
      <div className="auth-note"><Sparkles aria-hidden="true" /><span>Your goals and progress are private to your account.</span></div>
    </div>
  )
}

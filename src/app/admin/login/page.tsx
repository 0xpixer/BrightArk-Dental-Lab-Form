'use client'

import { useEffect, useState, Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import { ArrowUpRight, CircleUserRound, ExternalLink, Eye, EyeOff, UserPlus } from 'lucide'
import { getSafeLoginCallback } from '@/lib/siteRouting'
import { OpenAIPixel } from '@/components/analytics/OpenAIPixel'
import { PasswordResetForm } from '@/components/auth/PasswordResetForm'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { LanguageSelect } from '@/components/i18n/LanguageSelect'
import { useT } from '@/lib/i18n/client'

function LoginForm() {
  const t = useT()
  const searchParams = useSearchParams()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loginFailed, setLoginFailed] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  // Already signed in (e.g. the home-screen app reopening on this page): skip the form.
  useEffect(() => {
    let cancelled = false
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((session) => {
        if (cancelled || !session?.user) return
        // Full page load, so the pixel on this page does not stay active inside the portal.
        window.location.replace(getSafeLoginCallback(searchParams.get('callbackUrl'), window.location.host))
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setLoading(true)

    const result = await signIn('credentials', {
      username,
      password,
      redirect: false,
    })

    setLoading(false)

    if (result?.error) {
      setError(t('Invalid username or password.'))
      setLoginFailed(true)
      return
    }

    const callbackUrl = getSafeLoginCallback(searchParams.get('callbackUrl'), window.location.host)
    window.location.replace(callbackUrl)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg p-4">
      <OpenAIPixel />
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8">
        <div className="mb-6 flex flex-col items-center">
          <Image src="/Logo-SVG.svg" alt={t('BrightArk')} width={160} height={48} className="mb-4 h-12 w-auto" />
          <h1 className="text-xl font-semibold text-text">{t('BrightArk Portal')}</h1>
        </div>

        {resetOpen ? <PasswordResetForm
          initialEmail={username}
          onCancel={() => setResetOpen(false)}
          onComplete={(email) => {
            setUsername(email)
            setPassword('')
            setError(null)
            setLoginFailed(false)
            setResetOpen(false)
            setNotice(t('Password updated. Sign in with your new password.'))
          }}
        /> : <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1 block text-xs font-medium text-text">
              {t('Email or Username')}
            </label>
            <input
              id="username"
              type="text"
              autoFocus
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-card border border-border bg-grey-input px-3 py-2.5 text-sm outline-none focus:border-text focus:ring-2 focus:ring-text/10"
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-text">
              {t('Password')}
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-card border border-border bg-grey-input px-3 py-2.5 pr-10 text-sm outline-none focus:border-text focus:ring-2 focus:ring-text/10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted"
                aria-label={showPassword ? t('Hide password') : t('Show password')}
              >
                <MorphIcon icon={showPassword ? EyeOff : Eye} className="h-4 w-4" />
              </button>
            </div>
          </div>

          {error && (<p role="alert" className="text-sm text-red-600">
              {error}
            </p>)}

          {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-card bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-[#e06d15] disabled:opacity-60"
          >
            {loading ? t('Signing in…') : t('Sign In')}
          </button>
          {loginFailed && <button type="button" onClick={() => setResetOpen(true)} className="w-full text-sm font-medium text-text underline underline-offset-2">{t('Forgot your password?')}</button>}
        </form>}

        {!resetOpen && <div className="mt-6 border-t border-border pt-5">
          <div className="rounded-card border border-[#f6b978] bg-[#fff7ed] p-4 text-left">
            <p className="text-sm font-semibold text-text">{t('New to BrightArk?')}</p>
            <p className="mt-1 text-xs leading-5 text-text-muted">{t('Create an account to submit cases and manage your orders.')}</p>
            <Link href="/register" className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-[#e06d15]">
              <MorphIcon icon={UserPlus} hoverIcon={CircleUserRound} className="h-4 w-4" />
              {t('Create Account')}
            </Link>
          </div>
          <p className="mt-4 text-center text-xs text-text-muted">
            {t('Still using the previous iDesign workflow?')}{' '}
            <a href="https://thebrightark.com/pages/idesign" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-text hover:underline">
              {t('Open the legacy iDesign portal')}
              <MorphIcon icon={ExternalLink} hoverIcon={ArrowUpRight} className="h-3.5 w-3.5" />
            </a>
          </p>
        </div>}
        <LanguageSelect className="mt-5 text-center" />
      </div>
    </div>
  )
}

export default function AdminLoginPage() {
  const t = useT()
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-bg">{t('Loading…')}</div>}>
      <LoginForm />
    </Suspense>
  )
}

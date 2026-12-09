import { useRef, useState } from 'react'
import { GraduationCap, Lock, Mail, User } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { api, getApiErrorMessage } from '../services/api.js'

const inputClass = 'h-12 w-full min-w-0 rounded-md border border-forest/25 py-2 pl-10 pr-3 text-base'
const iconClass = 'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink'

export default function Signup() {
  const [passwordError, setPasswordError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting.current) return

    setError('')
    const fields = event.currentTarget.elements

    if (fields.password.value !== fields.confirmPassword.value) {
      setPasswordError('Passwords must match.')
      fields.confirmPassword.focus()
      return
    }

    submitting.current = true
    setIsSubmitting(true)

    try {
      const { data } = await api.post('/auth/signup', {
        name: fields.fullName.value,
        email: fields.email.value,
        password: fields.password.value,
      })
      navigate('/login', { replace: true, state: { message: data.message } })
    } catch (error) {
      setError(getApiErrorMessage(error, 'Unable to sign up. Please try again.'))
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <section aria-labelledby="signup-title" className="flex flex-1 items-center justify-center px-4 py-8">
      <div className="w-full min-w-0 max-w-[440px] rounded-xl border border-forest/15 bg-white p-8 shadow-sm">
        <div className="text-center">
          <GraduationCap size={28} aria-hidden="true" className="mx-auto mb-3" />
          <h1 id="signup-title" className="text-2xl font-bold">Create Your Account</h1>
          <p className="mt-2 text-sm text-ink">Sign up to get started with ScholarSetu.</p>
        </div>

        <form onSubmit={handleSubmit} onChange={() => setError('')} aria-busy={isSubmitting} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="signup-name" className="block text-sm font-semibold">Full name</label>
            <div className="relative">
              <User size={18} aria-hidden="true" className={iconClass} />
              <input id="signup-name" name="fullName" autoComplete="name" placeholder="Your full name" pattern=".*\S.*" title="Enter your full name." required className={inputClass} />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-email" className="block text-sm font-semibold">Email</label>
            <div className="relative">
              <Mail size={18} aria-hidden="true" className={iconClass} />
              <input id="signup-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required className={inputClass} />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-password" className="block text-sm font-semibold">Password</label>
            <div className="relative">
              <Lock size={18} aria-hidden="true" className={iconClass} />
              <input
                id="signup-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                minLength={8}
                required
                aria-describedby="password-hint"
                onChange={() => setPasswordError('')}
                className={inputClass}
              />
              <span id="password-hint" className="sr-only">Use at least 8 characters.</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-confirm-password" className="block text-sm font-semibold">Confirm password</label>
            <div className="relative">
              <Lock size={18} aria-hidden="true" className={iconClass} />
              <input
                id="signup-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat your password"
                required
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? 'password-error' : undefined}
                onChange={() => setPasswordError('')}
                className={inputClass}
              />
            </div>
            {passwordError && <p id="password-error" role="alert" className="text-sm text-red-700">{passwordError}</p>}
          </div>

          <button type="submit" disabled={isSubmitting} className="disabled:opacity-60 h-12 w-full rounded-md bg-forest px-4 py-2 text-base font-semibold text-white hover:bg-forest/90">
            {isSubmitting ? 'Creating account...' : 'Create Account'}
          </button>
          {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
        </form>

        <p className="mt-5 text-center text-sm text-ink">
          Already have an account? <Link to="/login" className="font-semibold text-forest underline underline-offset-4">Login</Link>
        </p>
      </div>
    </section>
  )
}

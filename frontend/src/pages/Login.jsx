import { useRef, useState } from 'react'
import { GraduationCap, Lock, Mail } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { getApiErrorMessage } from '../services/api.js'
import { dashboardPath } from '../utils/dashboardPath.js'
import { scholarships } from '../data/scholarships.js'

const inputClass = 'h-12 w-full min-w-0 rounded-md border border-forest/25 py-2 pl-10 text-base'
const iconClass = 'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink'

export default function Login() {
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const { login } = useAuth()
  const { state } = useLocation()
  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting.current) return

    const fields = event.currentTarget.elements
    submitting.current = true
    setIsSubmitting(true)
    setError('')

    try {
      const { user, message } = await login({ email: fields.email.value, password: fields.password.value })
      const scholarshipPath = user.role === 'student' &&
        scholarships.some(({ id }) => state?.returnTo === `/scholarships/${id}`)
      navigate(scholarshipPath ? state.returnTo : dashboardPath(user.role), {
        replace: true, state: { message: message || 'Logged in successfully.' },
      })
    } catch (error) {
      setError(getApiErrorMessage(error, 'Unable to log in. Please try again.'))
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <section aria-labelledby="login-title" className="flex flex-1 items-center justify-center px-4 py-8">
      <div className="w-full min-w-0 max-w-[440px] rounded-xl border border-forest/15 bg-white p-8 shadow-sm">
        <div className="text-center">
          <GraduationCap size={28} aria-hidden="true" className="mx-auto mb-3" />
          <h1 id="login-title" className="text-2xl font-bold">Welcome Back!</h1>
          <p className="mt-2 text-sm text-ink">Log in to your ScholarSetu account.</p>
        </div>

        <form onSubmit={handleSubmit} onChange={() => setError('')} aria-busy={isSubmitting} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-sm font-semibold">Email</label>
            <div className="relative">
              <Mail size={18} aria-hidden="true" className={iconClass} />
              <input id="login-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required className={`${inputClass} pr-3`} />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="block text-sm font-semibold">Password</label>
            <div className="relative">
              <Lock size={18} aria-hidden="true" className={iconClass} />
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Your password"
                required
                className={`${inputClass} pr-16`}
              />
              <button
                type="button"
                aria-controls="login-password"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-1 right-1 rounded px-2 text-sm font-semibold hover:bg-cream"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" disabled={isSubmitting} className="disabled:opacity-60 h-12 w-full rounded-md bg-forest px-4 py-2 text-base font-semibold text-white hover:bg-forest/90">
            {isSubmitting ? 'Logging in...' : 'Login'}
          </button>
          {error ? (
            <p role="alert" className="text-center text-sm text-red-700">{error}</p>
          ) : state?.message && (
            <p role="status" className="text-center text-sm text-forest">{state.message}</p>
          )}
        </form>

        <p className="mt-5 text-center text-sm text-ink">
          Need an account? <Link to="/signup" className="font-semibold text-forest underline underline-offset-4">Sign up</Link>
        </p>
      </div>
    </section>
  )
}

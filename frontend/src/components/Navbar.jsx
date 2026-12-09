import { useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, Menu, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { useDataSaver } from '../context/useLowInternet.js'
import { dashboardPath } from '../utils/dashboardPath.js'
import ReminderBell from './ReminderBell.jsx'

const pendingLinks = ['How It Works', 'About']
const navLinkClass = 'inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline aria-[current=page]:font-bold'

function DataSaverToggle() {
  const { dataSaver, setDataSaver } = useDataSaver()
  return (
    <button type="button" aria-pressed={dataSaver} onClick={() => setDataSaver(!dataSaver)}
      className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md border border-forest/20 px-3 text-sm font-semibold text-forest aria-pressed:border-gold aria-pressed:bg-gold/25">
      Data Saver <span aria-hidden="true" className="text-xs">{dataSaver ? 'On' : 'Off'}</span>
    </button>
  )
}

function NavigationLinks({ onNavigate }) {
  return (
    <>
      <NavLink to="/" end onClick={onNavigate} className={navLinkClass}>Home</NavLink>
      <NavLink to="/scholarships" onClick={onNavigate} className={navLinkClass}>Scholarships</NavLink>
      {pendingLinks.map((label) => (
        <button key={label} type="button" disabled title="Coming soon" className="min-h-11 cursor-not-allowed whitespace-nowrap text-left font-semibold text-ink">
          {label}<span className="sr-only"> (coming soon)</span>
        </button>
      ))}
    </>
  )
}

function AccountActions({ onNavigate }) {
  const { user, isCheckingSession, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    onNavigate?.()
    navigate('/login', { replace: true })
  }

  if (isCheckingSession) return null

  if (user) {
    return (
      <>
        <NavLink to={dashboardPath(user.role)} onClick={onNavigate} className="inline-flex min-h-13 items-center rounded-md px-5 py-3 font-semibold hover:bg-forest/5 xl:px-3 2xl:px-5">
          {user.role === 'admin' ? 'Admin Dashboard' : 'Dashboard'}
        </NavLink>
        {user.role === 'student' && (
          <>
            <NavLink to="/jago" onClick={onNavigate} className="inline-flex min-h-13 items-center rounded-md px-3 py-3 font-semibold hover:bg-forest/5 aria-[current=page]:bg-forest/8 xl:px-2 2xl:px-3">
              JAGO
            </NavLink>
            <NavLink to="/profile" onClick={onNavigate} className="inline-flex min-h-13 items-center whitespace-nowrap rounded-md px-3 py-3 font-semibold hover:bg-forest/5 xl:px-2 2xl:px-3">
              My Profile
            </NavLink>
            <NavLink to="/documents" onClick={onNavigate} className="inline-flex min-h-13 items-center whitespace-nowrap rounded-md px-3 py-3 font-semibold hover:bg-forest/5 xl:px-2 2xl:px-3">
              Document Wallet
            </NavLink>
          </>
        )}
        <button type="button" onClick={handleLogout} className="inline-flex min-h-13 items-center rounded-md bg-forest px-5 py-3 font-semibold text-white hover:bg-forest/90 xl:px-3 2xl:px-5">
          Logout
        </button>
      </>
    )
  }

  return (
    <>
      <Link to="/login" onClick={onNavigate} className="inline-flex min-h-13 items-center rounded-md px-5 py-3 font-semibold hover:bg-forest/5">
        Login
      </Link>
      <Link to="/signup" onClick={onNavigate} className="inline-flex min-h-13 items-center gap-2 rounded-md bg-forest px-5 py-3 font-semibold text-white hover:bg-forest/90">
        Get Started <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </>
  )
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef(null)

  function handleKeyDown(event) {
    if (event.key === 'Escape' && menuOpen) {
      setMenuOpen(false)
      menuButton.current?.focus()
    }
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header onKeyDown={handleKeyDown} className="border-b border-forest/12 bg-cream">
      <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-2 px-4 py-4 sm:gap-6 sm:px-8 xl:gap-3 xl:px-6 2xl:gap-6 2xl:px-8">
        <Link to="/" onClick={closeMenu} className="inline-flex items-center gap-2.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-forest text-gold">
            <BookOpen size={23} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span className="font-display text-[1.5rem] font-semibold tracking-tight sm:text-[1.7rem] lg:text-[1.85rem]">ScholarSetu</span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-3 whitespace-nowrap xl:flex 2xl:gap-6 2xl:text-lg">
          <NavigationLinks />
        </nav>

        <div className="hidden items-center gap-1 whitespace-nowrap xl:flex 2xl:gap-2 2xl:text-lg">
          <DataSaverToggle />
          <ReminderBell />
          <AccountActions />
        </div>

        <div className="flex items-center gap-2 sm:gap-3 xl:hidden">
          <ReminderBell onNavigate={closeMenu} />
          <button
            ref={menuButton}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            onClick={() => setMenuOpen((open) => !open)}
            className="grid size-12 shrink-0 place-items-center rounded-md border border-forest/20"
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      <nav id="mobile-navigation" aria-label="Mobile navigation" hidden={!menuOpen} className="border-t border-forest/12 px-5 pb-6 pt-4 text-[1.0625rem] sm:px-8 xl:hidden">
        <div className="grid justify-items-start gap-1 pb-5">
          <NavigationLinks onNavigate={closeMenu} />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-forest/12 pt-4">
          <DataSaverToggle />
          <AccountActions onNavigate={closeMenu} />
        </div>
      </nav>
    </header>
  )
}

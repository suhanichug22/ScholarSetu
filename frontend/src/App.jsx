import { lazy, Suspense, useLayoutEffect, useRef } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import ConnectivityBanner from './components/ConnectivityBanner.jsx'
import PublicScholarshipPage from './components/PublicScholarshipPage.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AdminApplicationDetails from './pages/AdminApplicationDetails.jsx'
import AdminApplications from './pages/AdminApplications.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import AdminSilentStudents from './pages/AdminSilentStudents.jsx'
import ApplicationDetails from './pages/ApplicationDetails.jsx'
import DocumentWallet from './pages/DocumentWallet.jsx'
import Eligibility from './pages/Eligibility.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import MyApplications from './pages/MyApplications.jsx'
import ScholarshipDetails from './pages/ScholarshipDetails.jsx'
import Scholarships from './pages/Scholarships.jsx'
import Signup from './pages/Signup.jsx'
import StudentDashboard from './pages/StudentDashboard.jsx'
import StudentProfile from './pages/StudentProfile.jsx'
import SmartReminders from './pages/SmartReminders.jsx'

const Jago = lazy(() => import('./pages/Jago.jsx'))

export default function App() {
  const { pathname } = useLocation()
  const fillsViewport = pathname === '/' || /^\/(login|signup)\/?$/i.test(pathname)
  const previousPath = useRef(pathname)
  const main = useRef(null)

  useLayoutEffect(() => {
    const previousSetting = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = previousSetting
    }
  }, [])

  useLayoutEffect(() => {
    if (previousPath.current !== pathname) {
      main.current?.focus({ preventScroll: true })
      previousPath.current = pathname
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <div className={fillsViewport ? 'flex min-h-dvh flex-col' : undefined}>
      <Navbar />
      <ConnectivityBanner />
      <main ref={main} tabIndex={-1} className={fillsViewport ? 'flex min-w-0 flex-1 flex-col' : undefined}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/scholarships" element={<PublicScholarshipPage><Scholarships /></PublicScholarshipPage>} />
          <Route path="/scholarships/:id" element={<PublicScholarshipPage><ScholarshipDetails /></PublicScholarshipPage>} />
          <Route path="/eligibility" element={<Eligibility />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/profile" element={<ProtectedRoute role="student"><StudentProfile /></ProtectedRoute>} />
          <Route path="/documents" element={<ProtectedRoute role="student"><DocumentWallet /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute role="student"><StudentDashboard /></ProtectedRoute>} />
          <Route path="/reminders" element={<ProtectedRoute role="student"><SmartReminders /></ProtectedRoute>} />
          <Route path="/jago" element={
            <ProtectedRoute role="student">
              <Suspense fallback={<p role="status" className="p-6 text-center">Loading JAGO…</p>}><Jago /></Suspense>
            </ProtectedRoute>
          } />
          <Route path="/applications" element={<ProtectedRoute role="student"><MyApplications /></ProtectedRoute>} />
          <Route path="/applications/:id" element={<ProtectedRoute role="student"><ApplicationDetails /></ProtectedRoute>} />
          <Route path="/admin/dashboard" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/silent-students" element={<ProtectedRoute role="admin"><AdminSilentStudents /></ProtectedRoute>} />
          <Route path="/admin/applications" element={<ProtectedRoute role="admin"><AdminApplications /></ProtectedRoute>} />
          <Route path="/admin/applications/:id" element={<ProtectedRoute role="admin"><AdminApplicationDetails /></ProtectedRoute>} />
        </Routes>
      </main>
    </div>
  )
}

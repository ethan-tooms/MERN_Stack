import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { AuthProvider, useAuth } from './context/AuthContext'
import { LoginPage } from './pages/LoginPage'

// Every page except sign-in loads on demand, so the first visit downloads less.
const page = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })))

const RegisterPage = page(() => import('./pages/RegisterPage'), 'RegisterPage')
const VerifyEmailPage = page(() => import('./pages/VerifyEmailPage'), 'VerifyEmailPage')
const ForgotPasswordPage = page(() => import('./pages/ForgotPasswordPage'), 'ForgotPasswordPage')
const DashboardPage = page(() => import('./pages/DashboardPage'), 'DashboardPage')
const RoundPage = page(() => import('./pages/RoundPage'), 'RoundPage')
const RoundDetailPage = page(() => import('./pages/RoundDetailPage'), 'RoundDetailPage')
const StatsPage = page(() => import('./pages/StatsPage'), 'StatsPage')
const CoursesPage = page(() => import('./pages/CoursesPage'), 'CoursesPage')
const CourseDetailPage = page(() => import('./pages/CourseDetailPage'), 'CourseDetailPage')
const ProfilePage = page(() => import('./pages/ProfilePage'), 'ProfilePage')
// Design tweaks panel: development only, never part of the production bundle.
const TweakPanel = import.meta.env.DEV ? lazy(() => import('./dev/TweakPanel')) : null

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="min-h-screen bg-canvas" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen bg-canvas" />
  if (user) return <Navigate to="/" replace />
  return children
}

const Blank = () => <div className="min-h-[60vh]" />

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
          <Routes>
            <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
            <Route path="/verify-email" element={<GuestOnly><VerifyEmailPage /></GuestOnly>} />
            <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
            <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
              <Route index element={<Suspense fallback={<Blank />}><DashboardPage /></Suspense>} />
              <Route path="play/:courseId" element={<Suspense fallback={<Blank />}><RoundPage /></Suspense>} />
              <Route path="rounds/:id" element={<Suspense fallback={<Blank />}><RoundDetailPage /></Suspense>} />
              <Route path="stats" element={<Suspense fallback={<Blank />}><StatsPage /></Suspense>} />
              <Route path="courses" element={<Suspense fallback={<Blank />}><CoursesPage /></Suspense>} />
              <Route path="courses/:id" element={<Suspense fallback={<Blank />}><CourseDetailPage /></Suspense>} />
              <Route path="profile" element={<Suspense fallback={<Blank />}><ProfilePage /></Suspense>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        {TweakPanel && (
          <Suspense fallback={null}>
            <TweakPanel />
          </Suspense>
        )}
      </BrowserRouter>
    </AuthProvider>
  )
}

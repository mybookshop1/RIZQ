import { Suspense, lazy, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import AppShell from './components/AppShell'
import Login from './pages/Login'
import { useCurrentUser } from './store/useStore'
import type { Role } from './types'

// Публичные страницы
const NicheBoard = lazy(() => import('./pages/public/NicheBoard'))
const NichePassport = lazy(() => import('./pages/public/NichePassport'))
const Apply = lazy(() => import('./pages/public/Apply'))
const Analytics = lazy(() => import('./pages/public/Analytics'))
// Кабинет модератора
const ModeratorHome = lazy(() => import('./pages/moderator/ModeratorHome'))
const OutletSurveyForm = lazy(() => import('./pages/moderator/OutletSurveyForm'))
const ProducerSurveyForm = lazy(() => import('./pages/moderator/ProducerSurveyForm'))
// Кабинет админа
const AdminQueue = lazy(() => import('./pages/admin/AdminQueue'))
const AdminReview = lazy(() => import('./pages/admin/AdminReview'))
const AdminRegistry = lazy(() => import('./pages/admin/AdminRegistry'))
const AdminCatalogs = lazy(() => import('./pages/admin/AdminCatalogs'))
const AdminQuality = lazy(() => import('./pages/admin/AdminQuality'))
const AdminApplications = lazy(() => import('./pages/admin/AdminApplications'))
// Руководство
const ExecDashboard = lazy(() => import('./pages/exec/ExecDashboard'))
// Viloyat / область
const RegionDashboard = lazy(() => import('./pages/region/RegionDashboard'))
const RegionDistricts = lazy(() => import('./pages/region/RegionDistricts'))
const RegionNiches = lazy(() => import('./pages/region/RegionNiches'))
// Biznes-reja / бизнес-план
const PlanWizard = lazy(() => import('./pages/plan/PlanWizard'))

function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const user = useCurrentUser()
  if (!user || !roles.includes(user.role)) return <Navigate to="/login" replace />
  return <>{children}</>
}

const Fallback = () => (
  <div className="flex items-center justify-center py-24 text-slate-400">
    <Loader2 className="h-6 w-6 animate-spin" aria-label="Загрузка" />
  </div>
)

export default function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route element={<AppShell />}>
          {/* Публичный контур */}
          <Route index element={<NicheBoard />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="niche/:nicheType/:categoryId" element={<NichePassport />} />
          <Route path="apply/:nicheType/:categoryId" element={<Apply />} />
          <Route path="login" element={<Login />} />
          <Route path="plan" element={<PlanWizard />} />

          {/* Viloyat darajasi / уровень области */}
          <Route
            path="region"
            element={
              <RequireRole roles={['region', 'admin']}>
                <RegionDashboard />
              </RequireRole>
            }
          />
          <Route
            path="region/districts"
            element={
              <RequireRole roles={['region', 'admin']}>
                <RegionDistricts />
              </RequireRole>
            }
          />
          <Route
            path="region/niches"
            element={
              <RequireRole roles={['region', 'admin']}>
                <RegionNiches />
              </RequireRole>
            }
          />

          {/* Модератор (и админ) */}
          <Route
            path="moderator"
            element={
              <RequireRole roles={['moderator', 'admin']}>
                <ModeratorHome />
              </RequireRole>
            }
          />
          <Route
            path="moderator/survey/outlet/:surveyId"
            element={
              <RequireRole roles={['moderator', 'admin']}>
                <OutletSurveyForm />
              </RequireRole>
            }
          />
          <Route
            path="moderator/survey/producer/:surveyId"
            element={
              <RequireRole roles={['moderator', 'admin']}>
                <ProducerSurveyForm />
              </RequireRole>
            }
          />

          {/* Админ */}
          <Route
            path="admin"
            element={
              <RequireRole roles={['admin']}>
                <AdminQueue />
              </RequireRole>
            }
          />
          <Route
            path="admin/review/:kind/:surveyId"
            element={
              <RequireRole roles={['admin']}>
                <AdminReview />
              </RequireRole>
            }
          />
          <Route
            path="admin/registry"
            element={
              <RequireRole roles={['admin']}>
                <AdminRegistry />
              </RequireRole>
            }
          />
          <Route
            path="admin/catalogs"
            element={
              <RequireRole roles={['admin']}>
                <AdminCatalogs />
              </RequireRole>
            }
          />
          <Route
            path="admin/quality"
            element={
              <RequireRole roles={['admin']}>
                <AdminQuality />
              </RequireRole>
            }
          />
          <Route
            path="admin/applications"
            element={
              <RequireRole roles={['admin']}>
                <AdminApplications />
              </RequireRole>
            }
          />

          {/* Руководство */}
          <Route
            path="exec"
            element={
              <RequireRole roles={['exec', 'admin']}>
                <ExecDashboard />
              </RequireRole>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

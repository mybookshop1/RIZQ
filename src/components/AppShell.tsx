import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Radar,
  LayoutDashboard,
  ClipboardList,
  ShieldCheck,
  LineChart,
  LogOut,
  LogIn,
  Building2,
  Landmark,
} from 'lucide-react'
import { useCurrentUser, useStore, useI18n, userOrg } from '../store/useStore'
import { LANG_OPTIONS } from '../lib/i18n'

/** Tuman almashtirgich — viloyat roli uchun / переключатель района для роли области. */
function DistrictSwitch() {
  const { t, lang } = useI18n()
  const districts = useStore((s) => s.districts)
  const activeDistrictId = useStore((s) => s.activeDistrictId)
  const setActiveDistrict = useStore((s) => s.setActiveDistrict)
  return (
    <select
      value={activeDistrictId}
      onChange={(e) => setActiveDistrict(e.target.value)}
      aria-label={t('Tumanni tanlash', 'Выбор района')}
      className="hidden md:block max-w-[190px] cursor-pointer rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-700"
    >
      {districts.map((d) => (
        <option key={d.id} value={d.id}>
          {lang === 'ru' ? (d.nameRu ?? d.name) : d.name}
        </option>
      ))}
    </select>
  )
}

interface NavItem {
  to: string
  label: string
  icon: React.ReactNode
  end?: boolean
}

function LangSwitch() {
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  return (
    <div
      className="flex shrink-0 items-center rounded-lg bg-slate-100 p-0.5"
      role="group"
      aria-label="Til / Язык"
    >
      {LANG_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => setLang(opt.value)}
          aria-pressed={lang === opt.value}
          className={`min-h-[32px] cursor-pointer rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
            lang === opt.value
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {opt.short}
        </button>
      ))}
    </div>
  )
}

export default function AppShell() {
  const user = useCurrentUser()
  const logout = useStore((s) => s.logout)
  const navigate = useNavigate()
  const { t } = useI18n()

  const items: NavItem[] = [
    {
      to: '/',
      label: t('Tuman nishalari', 'Ниши района'),
      icon: <LayoutDashboard className="h-4 w-4" />,
      end: true,
    },
    {
      to: '/analytics',
      label: t('Talab va taklif', 'Спрос и предложение'),
      icon: <LineChart className="h-4 w-4" />,
    },
  ]
  if (user?.role === 'moderator') {
    items.push({
      to: '/moderator',
      label: t("Mening so'rovlarim", 'Мои опросы'),
      icon: <ClipboardList className="h-4 w-4" />,
    })
  }
  if (user?.role === 'admin') {
    items.push(
      {
        to: '/moderator',
        label: t("So'rovnomalar", 'Опросы'),
        icon: <ClipboardList className="h-4 w-4" />,
      },
      {
        to: '/admin',
        label: t('Boshqaruv', 'Администрирование'),
        icon: <ShieldCheck className="h-4 w-4" />,
      },
    )
  }
  if (user?.role === 'exec' || user?.role === 'admin') {
    items.push({
      to: '/exec',
      label: t('Rahbariyatga', 'Руководству'),
      icon: <Building2 className="h-4 w-4" />,
    })
  }
  if (user?.role === 'region' || user?.role === 'admin') {
    items.push({
      to: '/region',
      label: t('Viloyat', 'Область'),
      icon: <Landmark className="h-4 w-4" />,
    })
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-2 sm:gap-4 px-3 sm:px-6 h-14">
          <NavLink
            to="/"
            className="flex items-center gap-2 shrink-0"
            aria-label={t('Rizq — bosh sahifa', 'Rizq — на главную')}
          >
            <span className="rounded-lg bg-brand-600 p-1.5 text-white">
              <Radar className="h-4 w-4" />
            </span>
            <span className="font-bold text-slate-900 hidden xs:inline sm:inline">
              Riz<span className="text-brand-600">q</span>
            </span>
          </NavLink>

          <nav
            className="flex flex-1 items-center gap-1 overflow-x-auto scrollbar-thin"
            aria-label={t('Asosiy navigatsiya', 'Основная навигация')}
          >
            {items.map((item) => (
              <NavLink
                key={`${item.to}-${item.label}`}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors min-h-[40px] ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {(user?.role === 'region' || user?.role === 'admin') && <DistrictSwitch />}
          <LangSwitch />

          {user ? (
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:block text-right leading-tight">
                <div className="text-sm font-medium text-slate-900">{user.name}</div>
                <div className="text-xs text-slate-500">{userOrg(user)}</div>
              </div>
              <button
                onClick={() => {
                  logout()
                  navigate('/login')
                }}
                aria-label={t('Chiqish', 'Выйти')}
                title={t('Chiqish', 'Выйти')}
                className="rounded-lg p-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <NavLink
              to="/login"
              className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 shrink-0"
            >
              <LogIn className="h-4 w-4" />
              <span>{t('Kirish', 'Войти')}</span>
            </NavLink>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 sm:px-6 py-5 sm:py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 text-xs text-slate-400">
          {t(
            "Rizq — Muborak tumani biznes imkoniyatlari bazasi · demo versiya (ma'lumotlar shartli) · tuman hokimligi · Yoshlar ishlari agentligi",
            'Rizq — база бизнес-возможностей Мубарекского района · демо-версия (данные условные) · хокимият района · Агентство по делам молодёжи',
          )}
        </div>
      </footer>
    </div>
  )
}

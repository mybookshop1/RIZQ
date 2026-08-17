import { NavLink } from 'react-router-dom'
import { Inbox, Store, BookOpen, Gauge, Users } from 'lucide-react'
import { useStore, useI18n } from '../store/useStore'

const cx = (...p: (string | false)[]) => p.filter(Boolean).join(' ')

/** Boshqaruv bo'limi menyusi / Подменю раздела администрирования. */
export default function AdminNav() {
  const { t } = useI18n()
  const pendingCount = useStore(
    (s) =>
      s.outletSurveys.filter((x) => x.status === 'submitted').length +
      s.producerSurveys.filter((x) => x.status === 'submitted').length,
  )
  const newApps = useStore((s) => s.applications.filter((a) => a.status === 'new').length)

  const items = [
    {
      to: '/admin',
      label: t('Tekshiruv navbati', 'Очередь проверки'),
      icon: <Inbox className="h-4 w-4" />,
      badge: pendingCount,
      end: true,
    },
    { to: '/admin/registry', label: t('Reyestr', 'Реестр'), icon: <Store className="h-4 w-4" /> },
    {
      to: '/admin/catalogs',
      label: t('Ma’lumotnomalar', 'Справочники'),
      icon: <BookOpen className="h-4 w-4" />,
    },
    {
      to: '/admin/quality',
      label: t('Ma’lumot sifati', 'Качество данных'),
      icon: <Gauge className="h-4 w-4" />,
    },
    {
      to: '/admin/applications',
      label: t('Yoshlar arizalari', 'Заявки молодёжи'),
      icon: <Users className="h-4 w-4" />,
      badge: newApps,
    },
  ]

  return (
    <nav
      aria-label={t('Boshqaruv bo’limlari', 'Разделы администрирования')}
      className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-card scrollbar-thin"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cx(
              'flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors min-h-[40px]',
              isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100',
            )
          }
        >
          {item.icon}
          <span>{item.label}</span>
          {item.badge != null && item.badge > 0 && (
            <span className="ml-0.5 rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tnum">
              {item.badge}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

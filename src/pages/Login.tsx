// Demo kirish sahifasi / Страница демо-входа (маршрут /login).

import { useNavigate } from 'react-router-dom'
import {
  Radar,
  ShieldCheck,
  ClipboardList,
  Sparkles,
  Building2,
  Landmark,
  ChevronRight,
} from 'lucide-react'
import { useI18n, useStore, userOrg } from '../store/useStore'
import type { LocalizedText } from '../lib/i18n'
import { Card } from '../components/ui'
import type { Role } from '../types'

const ROLE_META: Record<
  Role,
  { label: LocalizedText; icon: React.ReactNode; tone: string; home: string }
> = {
  admin: {
    label: { uz: 'Tuman administratori', ru: 'Администратор района' },
    icon: <ShieldCheck className="h-5 w-5" />,
    tone: 'bg-brand-50 text-brand-700',
    home: '/admin',
  },
  moderator: {
    label: { uz: 'Moderator', ru: 'Модератор' },
    icon: <ClipboardList className="h-5 w-5" />,
    tone: 'bg-emerald-50 text-emerald-700',
    home: '/moderator',
  },
  youth: {
    label: { uz: 'Yosh tadbirkor', ru: 'Молодой предприниматель' },
    icon: <Sparkles className="h-5 w-5" />,
    tone: 'bg-violet-50 text-violet-700',
    home: '/',
  },
  exec: {
    label: { uz: 'Rahbariyat', ru: 'Руководство' },
    icon: <Building2 className="h-5 w-5" />,
    tone: 'bg-amber-50 text-amber-700',
    home: '/exec',
  },
  region: {
    label: { uz: 'Viloyat hokimligi', ru: 'Хокимият области' },
    icon: <Landmark className="h-5 w-5" />,
    tone: 'bg-sky-50 text-sky-700',
    home: '/region',
  },
  guest: { label: { uz: 'Mehmon', ru: 'Гость' }, icon: null, tone: '', home: '/' },
}

export default function Login() {
  const users = useStore((s) => s.users)
  const login = useStore((s) => s.login)
  const navigate = useNavigate()
  const { t, tl } = useI18n()

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 inline-flex rounded-2xl bg-brand-600 p-4 text-white shadow-lg">
          <Radar className="h-8 w-8" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Riz<span className="text-brand-600">q</span>
        </h1>
        <p className="mx-auto mt-2 max-w-md text-slate-500">
          {t(
            "Muborak tumani biznes imkoniyatlari bazasi. Demo kirish — rolni tanlang, parol talab qilinmaydi.",
            'База бизнес-возможностей Муборакского района. Демо-вход — выберите роль, пароль не требуется.',
          )}
        </p>
      </div>

      <div className="grid gap-3">
        {users.map((user) => {
          const meta = ROLE_META[user.role]
          return (
            <Card
              key={user.id}
              onClick={() => {
                login(user.id)
                navigate(meta.home)
              }}
              className="p-4"
            >
              <div className="flex items-center gap-4">
                <div className={`rounded-xl p-3 ${meta.tone}`} aria-hidden>
                  {meta.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">{user.name}</div>
                  <div className="text-sm text-slate-500">
                    {tl(meta.label)} · {userOrg(user)}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
              </div>
            </Card>
          )
        })}
      </div>

      <p className="mt-6 text-center text-xs text-slate-400">
        {t('Nishalar vitrinasi kirishsiz ham ochiq —', 'Витрина ниш доступна и без входа —')}{' '}
        <button
          onClick={() => navigate('/')}
          className="font-medium text-brand-600 hover:underline cursor-pointer"
        >
          {t("nishalarni mehmon sifatida ko'rish", 'смотреть как гость')}
        </button>
      </p>
    </div>
  )
}

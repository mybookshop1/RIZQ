// Yoshlar arizalari — /admin/applications: holatlar va toifa bo'yicha oldindan buyurtmalar banki.
// Заявки молодёжи — /admin/applications: статусы и банк предзаказов по категории.

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  ChevronUp,
  Handshake,
  Phone,
  ShieldAlert,
  Users,
} from 'lucide-react'
import AdminNav from '../../components/AdminNav'
import {
  useStore,
  useI18n,
  categoryName,
  categoryUnit,
  mahallaName,
} from '../../store/useStore'
import { fmtDateShort } from '../../lib/i18n'
import { fmtNum } from '../../lib/calc'
import { APP_STATUS_LABELS, READINESS_LABELS, unitLabel } from '../../lib/labels'
import {
  Button,
  Card,
  EmptyState,
  Field,
  NicheTypeBadge,
  PageHeader,
  Select,
} from '../../components/ui'
import type { Application, ApplicationStatus, Readiness, Unit } from '../../types'

/** Ruscha «год / года / лет» / Русские формы слова «год». */
function pluralYears(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'год'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'года'
  return 'лет'
}

interface PreorderRow {
  key: string
  buyerName: string
  mahallaId?: string
  volume: number
  unit: Unit
  readiness: Readiness
}

export default function AdminApplications() {
  const navigate = useNavigate()
  const { t, tl } = useI18n()
  const state = useStore()
  const {
    applications,
    outletSurveys,
    producerSurveys,
    outlets,
    producers,
    setApplicationStatus,
  } = state

  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const sorted = [...applications].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  /** Ariza toifasi bo'yicha oldindan buyurtmalar banki: kontaktga rozilik bergan tekshirilgan anketa qatorlari.
   *  Банк предзаказов по категории заявки: строки проверенных анкет с согласием на контакт. */
  const preordersFor = (app: Application): PreorderRow[] => {
    const rows: PreorderRow[] = []
    if (app.nicheType === 'b2c') {
      for (const survey of outletSurveys) {
        if (survey.status !== 'verified') continue
        const outlet = outlets.find((o) => o.id === survey.outletId)
        for (const line of survey.lines) {
          if (line.categoryId !== app.categoryId || !line.consentShareContact) continue
          rows.push({
            key: `${survey.id}-${line.id}`,
            buyerName: outlet?.name ?? survey.outletId,
            mahallaId: outlet?.mahallaId,
            volume: line.desiredLocalVolume ?? line.monthlyVolume,
            unit: line.unit,
            readiness: line.readyToBuyLocal,
          })
        }
      }
    } else {
      for (const survey of producerSurveys) {
        if (survey.status !== 'verified') continue
        const producer = producers.find((p) => p.id === survey.producerId)
        for (const line of survey.inputs) {
          if (line.categoryId !== app.categoryId || !line.consentShareContact) continue
          rows.push({
            key: `${survey.id}-${line.id}`,
            buyerName: producer?.name ?? survey.producerId,
            mahallaId: producer?.mahallaId,
            volume: line.desiredLocalVolume ?? line.monthlyVolume,
            unit: line.unit,
            readiness: line.wantLocalSupplier,
          })
        }
      }
    }
    return rows.sort((a, b) => b.volume - a.volume)
  }

  return (
    <div>
      <AdminNav />

      <PageHeader
        title={t('Yoshlar arizalari', 'Заявки молодёжи')}
        subtitle={t(
          "Arizalarni holatlar bo'yicha yuriting va arizachilarga oldindan buyurtmalar bankini — nishasi bo'yicha tasdiqlangan talabni ko'rsating.",
          'Ведите заявки по статусам и показывайте заявителям банк предзаказов — подтверждённый спрос по их нише.',
        )}
      />

      {sorted.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title={t("Hozircha arizalar yo'q", 'Заявок пока нет')}
          description={t(
            "Nishalar vitrinasidan kelgan arizalar shu yerda paydo bo'ladi: yoshlar nishani tanlab, kontaktlarini qoldiradi.",
            'Заявки с витрины ниш появятся здесь: молодёжь выбирает нишу и оставляет контакты.',
          )}
          action={
            <Button variant="secondary" onClick={() => navigate('/')}>
              {t('Nishalar vitrinasini ochish', 'Открыть витрину ниш')}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {sorted.map((app) => {
            const unit = categoryUnit(state, app.categoryId)
            const preorders = preordersFor(app)
            const isOpen = expanded[app.id] ?? false
            const deducts = app.status === 'launching' || app.status === 'working'
            return (
              <Card key={app.id} className="p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="text-base font-semibold text-slate-900">{app.name}</span>
                      {app.age != null && (
                        <span className="text-sm text-slate-500">
                          <span className="tnum">{app.age}</span> {t('yosh', pluralYears(app.age))}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                      <a
                        href={`tel:${app.phone.replace(/[^+\d]/g, '')}`}
                        className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden />
                        <span className="tnum">{app.phone}</span>
                      </a>
                      <span>
                        {t('mahalla', 'махалля')} {mahallaName(state, app.mahallaId)}
                      </span>
                      <span>
                        {t('ariza sanasi ', 'заявка от ')}
                        <span className="tnum">{fmtDateShort(app.createdAt)}</span>
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                      <NicheTypeBadge type={app.nicheType} />
                      <span className="font-medium text-slate-800">
                        {categoryName(state, app.categoryId)}
                      </span>
                      {app.plannedVolume != null && (
                        <span className="text-slate-500">
                          {t('rejalashtirilgan hajm: ', 'план: ')}
                          <span className="tnum">{fmtNum(app.plannedVolume)}</span> {unit}
                          {t('/oy', '/мес')}
                        </span>
                      )}
                    </div>
                    {app.experience && (
                      <p className="mt-2 text-sm text-slate-500">
                        {t('Tajriba: ', 'Опыт: ')}
                        {app.experience}
                      </p>
                    )}
                  </div>

                  <div className="w-full shrink-0 sm:w-60">
                    <Field
                      label={t('Ariza holati', 'Статус заявки')}
                      hint={
                        deducts
                          ? t(
                              "hajm keyingi qayta hisoblashda nisha qoldig'idan ayiriladi",
                              'Объём будет вычтен из остатка ниши при следующем пересчёте.',
                            )
                          : undefined
                      }
                    >
                      <Select
                        value={app.status}
                        onChange={(e) =>
                          setApplicationStatus(app.id, e.target.value as ApplicationStatus)
                        }
                      >
                        {(Object.keys(APP_STATUS_LABELS) as ApplicationStatus[]).map((status) => (
                          <option key={status} value={status}>
                            {tl(APP_STATUS_LABELS[status])}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                </div>

                <div className="mt-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-expanded={isOpen}
                    onClick={() => setExpanded((prev) => ({ ...prev, [app.id]: !isOpen }))}
                  >
                    <Handshake className="h-4 w-4" aria-hidden />
                    {t('Oldindan buyurtmalar banki', 'Банк предзаказов')} (
                    <span className="tnum">{preorders.length}</span>)
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" aria-hidden />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden />
                    )}
                  </Button>
                </div>

                {isOpen && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
                    <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      {t(
                        'Kontaktlarni faqat ariza tasdiqlangandan keyin bering — jurnalga yoziladi',
                        'Передавайте контакты только после одобрения заявки — фиксируется в журнале.',
                      )}
                    </div>
                    {preorders.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        {t('«', 'По категории «')}
                        {categoryName(state, app.categoryId)}
                        {t(
                          "» toifasi bo'yicha tekshirilgan anketalar orasida kontaktga rozilik bergan xaridorlar hozircha yo'q.",
                          '» пока нет покупателей с согласием на контакт среди проверенных анкет.',
                        )}
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[560px]">
                          <thead>
                            <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                              <th className="px-3 py-2">
                                {app.nicheType === 'b2b'
                                  ? t('Ishlab chiqaruvchi', 'Производитель')
                                  : t('Nuqta', 'Точка')}
                              </th>
                              <th className="px-3 py-2">{t('Mahalla', 'Махалля')}</th>
                              <th className="px-3 py-2">{t('Istalgan hajm', 'Желаемый объём')}</th>
                              <th className="px-3 py-2">{t('Shart', 'Условие')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/70">
                            {preorders.map((row) => (
                              <tr key={row.key}>
                                <td className="px-3 py-2.5 text-sm font-medium text-slate-800">
                                  {row.buyerName}
                                </td>
                                <td className="px-3 py-2.5 text-sm text-slate-600">
                                  {mahallaName(state, row.mahallaId)}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5 text-sm text-slate-700">
                                  <span className="tnum">{fmtNum(row.volume)}</span>{' '}
                                  {unitLabel(row.unit)}
                                  {t('/oy', '/мес')}
                                </td>
                                <td className="px-3 py-2.5 text-sm text-slate-600">
                                  {tl(READINESS_LABELS[row.readiness])}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

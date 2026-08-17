// Ma'lumot sifati: so'rov qamrovi, S₁/S₂ solishtiruvi, so'rovnomalar to'liqligi, moderatorlar.
// Качество данных: покрытие опросом, сверка источников S₁/S₂, полнота анкет, модераторы.

import { useMemo } from 'react'
import { CheckCircle2, Factory, Flag, Inbox, Store, Undo2 } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import AdminNav from '../../components/AdminNav'
import { Badge, Card, EmptyState, PageHeader, StatCard, type BadgeTone } from '../../components/ui'
import {
  categoryName,
  categoryUnit,
  outletTypeName,
  useI18n,
  userOrg,
  useStore,
} from '../../store/useStore'
import { producerSurveyFlags } from '../../lib/flags'
import { fmtNum, fmtPct } from '../../lib/calc'
import { SURVEY_STATUS_LABELS } from '../../lib/labels'
import type { LocalizedText } from '../../lib/i18n'
import type { RegistryStatus } from '../../types'

const coverageTone = (value: number): BadgeTone =>
  value >= 0.6 ? 'green' : value >= 0.3 ? 'amber' : 'red'

const isSurveyable = (status: RegistryStatus) =>
  status === 'active' || status === 'confirmedInField'

const shortenTick = (name: string) => (name.length > 16 ? `${name.slice(0, 15)}…` : name)

export default function AdminQuality() {
  const { t, tl, lang } = useI18n()
  const outlets = useStore((s) => s.outlets)
  const producers = useStore((s) => s.producers)
  const outletTypes = useStore((s) => s.outletTypes)
  const categories = useStore((s) => s.categories)
  const users = useStore((s) => s.users)
  const outletSurveys = useStore((s) => s.outletSurveys)
  const producerSurveys = useStore((s) => s.producerSurveys)
  const period = useStore((s) => s.settings.period)

  /** Avtobayroq matni joriy tilda / Текст автофлага на текущем языке. */
  const flagText = (flag: string | LocalizedText): string =>
    typeof flag === 'string' ? flag : tl(flag)

  // ── Проверенные анкеты за период ────────────────────────────────────────────
  const verifiedOutletSurveys = useMemo(
    () => outletSurveys.filter((s) => s.status === 'verified' && s.period === period),
    [outletSurveys, period],
  )
  const verifiedProducerSurveys = useMemo(
    () => producerSurveys.filter((s) => s.status === 'verified' && s.period === period),
    [producerSurveys, period],
  )

  // ── Покрытие по типам точек ─────────────────────────────────────────────────
  const typeStats = useMemo(() => {
    const surveyedIds = new Set(verifiedOutletSurveys.map((s) => s.outletId))
    return outletTypes.map((ot) => {
      const list = outlets.filter((o) => o.outletTypeId === ot.id && isSurveyable(o.status))
      const surveyed = list.filter((o) => surveyedIds.has(o.id)).length
      const total = list.length
      return {
        name: outletTypeName({ outletTypes }, ot.id),
        surveyed,
        total,
        value: total > 0 ? surveyed / total : 0,
        pct: total > 0 ? Math.round((surveyed / total) * 100) : 0,
      }
    })
    // lang — nomlar joriy tilda / названия на текущем языке
  }, [outletTypes, outlets, verifiedOutletSurveys, lang])

  const retail = useMemo(() => {
    const total = typeStats.reduce((sum, x) => sum + x.total, 0)
    const surveyed = typeStats.reduce((sum, x) => sum + x.surveyed, 0)
    return { surveyed, total, value: total > 0 ? surveyed / total : 0 }
  }, [typeStats])

  const census = useMemo(() => {
    const surveyedIds = new Set(verifiedProducerSurveys.map((s) => s.producerId))
    const list = producers.filter((p) => isSurveyable(p.status))
    const surveyed = list.filter((p) => surveyedIds.has(p.id)).length
    return { surveyed, total: list.length, value: list.length > 0 ? surveyed / list.length : 0 }
  }, [producers, verifiedProducerSurveys])

  const pendingCount =
    outletSurveys.filter((s) => s.status === 'submitted').length +
    producerSurveys.filter((s) => s.status === 'submitted').length
  const returnedCount =
    outletSurveys.filter((s) => s.status === 'returned').length +
    producerSurveys.filter((s) => s.status === 'returned').length

  // ── Сверка S₁/S₂: местное производство глазами точек и производителей ──────
  const reconciliation = useMemo(() => {
    const s1 = new Map<string, number>()
    for (const survey of verifiedOutletSurveys) {
      for (const line of survey.lines) {
        const localShare = line.sources
          .filter((x) => x.type === 'local')
          .reduce((sum, x) => sum + x.share, 0)
        const volume = line.monthlyVolume * localShare
        if (volume > 0) s1.set(line.categoryId, (s1.get(line.categoryId) ?? 0) + volume)
      }
    }
    const s2 = new Map<string, number>()
    for (const survey of verifiedProducerSurveys) {
      for (const line of survey.lines) {
        const volume = line.actualOutput * line.inDistrictShare
        if (volume > 0) s2.set(line.categoryId, (s2.get(line.categoryId) ?? 0) + volume)
      }
    }
    const rows: { categoryId: string; s1: number; s2: number; diff: number }[] = []
    for (const [categoryId, v1] of s1) {
      const v2 = s2.get(categoryId)
      if (!v2) continue
      rows.push({ categoryId, s1: v1, s2: v2, diff: Math.abs(v1 - v2) / Math.max(v1, v2) })
    }
    return rows.sort((a, b) => b.diff - a.diff)
  }, [verifiedOutletSurveys, verifiedProducerSurveys])

  // ── Полнота анкет производителей ────────────────────────────────────────────
  const flaggedProducerSurveys = useMemo(
    () =>
      producerSurveys
        .filter((s) => s.status !== 'draft')
        .map((survey) => ({ survey, flags: producerSurveyFlags(survey) }))
        .filter((x) => x.flags.length > 0),
    [producerSurveys],
  )

  // ── Статистика модераторов ──────────────────────────────────────────────────
  const moderatorStats = useMemo(
    () =>
      users
        .filter((u) => u.role === 'moderator')
        .map((u) => {
          const own = [
            ...outletSurveys.filter((s) => s.moderatorId === u.id),
            ...producerSurveys.filter((s) => s.moderatorId === u.id),
          ]
          const sent = own.filter((s) => s.status !== 'draft').length
          const verified = own.filter((s) => s.status === 'verified').length
          const returned = own.filter((s) => s.status === 'returned').length
          return {
            id: u.id,
            name: u.name,
            org: userOrg(u) || '—',
            sent,
            verified,
            returned,
            returnShare: sent > 0 ? returned / sent : 0,
          }
        }),
    // lang — tashkilot nomi joriy tilda / организация на текущем языке
    [users, outletSurveys, producerSurveys, lang],
  )

  const producerName = (id: string) => producers.find((p) => p.id === id)?.name ?? id

  return (
    <div>
      <AdminNav />
      <PageHeader
        title={t("Ma'lumot sifati", 'Качество данных')}
        subtitle={t(
          `Nishalar reytingining ishonchliligi bevosita so'rov qamroviga va so'rovnomalar sifatiga bog'liq. Davr: ${period}.`,
          `Достоверность рейтинга ниш напрямую зависит от покрытия опросом и качества анкет. Период: ${period}.`,
        )}
      />

      {/* ── Сводка ── */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t('Chakana qamrovi', 'Покрытие розницы')}
          value={fmtPct(retail.value)}
          sub={t(
            `${fmtNum(retail.total)} nuqtadan ${fmtNum(retail.surveyed)} tasi so'ralgan`,
            `опрошено ${fmtNum(retail.surveyed)} из ${fmtNum(retail.total)} точек`,
          )}
          icon={<Store className="h-5 w-5" />}
          tone={coverageTone(retail.value)}
        />
        <StatCard
          label={t("Ishlab chiqaruvchilar ro'yxati", 'Перепись производителей')}
          value={fmtPct(census.value)}
          sub={t(
            `${fmtNum(census.total)} tadan ${fmtNum(census.surveyed)} tasi so'ralgan`,
            `опрошено ${fmtNum(census.surveyed)} из ${fmtNum(census.total)}`,
          )}
          icon={<Factory className="h-5 w-5" />}
          tone={coverageTone(census.value)}
        />
        <StatCard
          label={t("Tekshiruvdagi so'rovnomalar", 'Анкет на проверке')}
          value={fmtNum(pendingCount)}
          sub={t("ma'mur qarorini kutmoqda", 'ожидают решения администратора')}
          icon={<Inbox className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label={t("Qaytarilgan so'rovnomalar", 'Возвращённых анкет')}
          value={fmtNum(returnedCount)}
          sub={t('moderatorlar tuzatishini kutmoqda', 'ждут исправления модераторами')}
          icon={<Undo2 className="h-5 w-5" />}
          tone={returnedCount > 0 ? 'amber' : 'slate'}
        />
      </div>

      {/* ── График покрытия по типам точек ── */}
      <Card className="mb-8 p-4 sm:p-5">
        <h2 className="text-base font-semibold text-slate-900">
          {t("Nuqta turlari bo'yicha qamrov", 'Покрытие по типам точек')}
        </h2>
        <p className="mb-4 text-sm text-slate-500">
          {t(
            "Har bir tur bo'yicha so'ralgan nuqtalar ulushi. Maqsad — har bir tur uchun 60%.",
            'Доля опрошенных точек по каждому типу. Цель — 60% по каждому типу.',
          )}
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={typeStats} margin={{ top: 20, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="name"
                interval={0}
                tickFormatter={shortenTick}
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 20, 40, 60, 80, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                formatter={(value) => [`${String(value)}%`, t('Qamrov', 'Покрытие')]}
              />
              <ReferenceLine
                y={60}
                stroke="#d97706"
                strokeDasharray="6 4"
                label={{
                  value: t('maqsad — 60%', 'цель 60%'),
                  position: 'insideTopRight',
                  fill: '#b45309',
                  fontSize: 12,
                }}
              />
              <Bar
                dataKey="pct"
                name={t('Qamrov', 'Покрытие')}
                fill="#2563eb"
                radius={[6, 6, 0, 0]}
                maxBarSize={72}
              >
                <LabelList
                  dataKey="pct"
                  position="top"
                  formatter={(label: unknown) => `${String(label)}%`}
                  fill="#334155"
                  fontSize={12}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* ── Сверка S₁/S₂ ── */}
      <section className="mb-8">
        <h2 className="text-base font-semibold text-slate-900">
          {t('S₁/S₂ solishtiruvi', 'Сверка S₁/S₂')}
        </h2>
        <p className="mb-3 mt-1 text-sm text-slate-500">
          {t(
            "Mahalliy ishlab chiqarishga ikki mustaqil qarash: do'konlar ko'zi bilan (S₁) — nuqtalar qancha mahalliy tovar sotadi, ishlab chiqaruvchilar ko'zi bilan (S₂) — ishlab chiqaruvchilar tuman ichida qancha jo'natadi. Katta farq — so'rovnomalarni qayta tekshirish uchun asos.",
            'Два независимых взгляда на местное производство: S₁ — сколько местного товара продают точки, S₂ — сколько производители отгружают внутри района. Большое расхождение — повод перепроверить анкеты.',
          )}
        </p>
        {reconciliation.length === 0 ? (
          <EmptyState
            title={t("Hozircha solishtiradigan narsa yo'q", 'Пока нечего сверять')}
            description={t(
              "Juftliklar bir xil toifa bo'yicha ham nuqtalarning, ham ishlab chiqaruvchilarning tekshirilgan so'rovnomalari paydo bo'lganda ko'rinadi.",
              'Пары появятся, когда по одной и той же категории будут проверенные анкеты и точек, и производителей.',
            )}
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3 font-medium">{t('Toifa', 'Категория')}</th>
                    <th className="px-4 py-3 text-right font-medium">
                      {t("S₁ — do'konlar ko'zi bilan", 'S₁ — взгляд точек')}
                    </th>
                    <th className="px-4 py-3 text-right font-medium">
                      {t("S₂ — ishlab chiqaruvchilar ko'zi bilan", 'S₂ — взгляд производителей')}
                    </th>
                    <th className="px-4 py-3 text-right font-medium">
                      {t('Farq', 'Расхождение')}
                    </th>
                    <th className="px-4 py-3 font-medium">{t('Baho', 'Оценка')}</th>
                  </tr>
                </thead>
                <tbody>
                  {reconciliation.map((row) => (
                    <tr key={row.categoryId} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {categoryName({ categories }, row.categoryId)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-700 tnum">
                        {fmtNum(row.s1)} {categoryUnit({ categories }, row.categoryId)}
                        {t('/oy', '/мес')}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-700 tnum">
                        {fmtNum(row.s2)} {categoryUnit({ categories }, row.categoryId)}
                        {t('/oy', '/мес')}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-slate-900 tnum">
                        {fmtPct(row.diff)}
                      </td>
                      <td className="px-4 py-2.5">
                        {row.diff > 0.4 ? (
                          <Badge tone="red">{t('tekshirish kerak', 'проверить')}</Badge>
                        ) : (
                          <Badge tone="green">{t('mos keladi', 'согласовано')}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>

      {/* ── Полнота анкет производителей ── */}
      <section className="mb-8">
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          {t(
            "Ishlab chiqaruvchi so'rovnomalarining to'liqligi",
            'Полнота анкет производителей',
          )}
        </h2>
        {flaggedProducerSurveys.length === 0 ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
            <span>
              {t(
                "Barcha so'rovnomalarda ham mahsulot, ham xom ashyo to'ldirilgan.",
                'Во всех анкетах заполнены и продукция, и сырьё.',
              )}
            </span>
          </div>
        ) : (
          <Card className="divide-y divide-slate-100">
            {flaggedProducerSurveys.map(({ survey, flags }) => (
              <div key={survey.id} className="flex flex-wrap items-start gap-x-3 gap-y-1.5 px-4 py-3">
                <Flag className="mt-0.5 h-4 w-4 shrink-0 text-red-500" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {producerName(survey.producerId)}
                    </span>
                    <Badge tone={survey.status === 'verified' ? 'green' : 'slate'}>
                      {tl(SURVEY_STATUS_LABELS[survey.status])}
                    </Badge>
                  </div>
                  <ul className="mt-1 grid gap-0.5 text-sm text-red-700">
                    {flags.map((flag) => (
                      <li key={flagText(flag)}>{flagText(flag)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>

      {/* ── Модераторы ── */}
      <section className="mb-4">
        <h2 className="text-base font-semibold text-slate-900">
          {t('Moderatorlar', 'Модераторы')}
        </h2>
        <p className="mb-3 mt-1 text-sm text-slate-500">
          {t(
            "Dala moderatorlarining faolligi va ish sifati: qaytarish ulushi yuqori bo'lsa — qo'shimcha yo'riqnoma berish kerak.",
            'Активность и качество работы полевых модераторов: высокая доля возвратов — повод для дополнительного инструктажа.',
          )}
        </p>
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-medium">{t('Ism', 'Имя')}</th>
                  <th className="px-4 py-3 font-medium">{t('Tashkilot', 'Организация')}</th>
                  <th className="px-4 py-3 text-right font-medium">
                    {t('Yuborilgan', 'Отправлено')}
                  </th>
                  <th className="px-4 py-3 text-right font-medium">
                    {t('Tekshirilgan', 'Проверено')}
                  </th>
                  <th className="px-4 py-3 text-right font-medium">
                    {t('Qaytarilgan', 'Возвращено')}
                  </th>
                  <th className="px-4 py-3 text-right font-medium">
                    {t('Qaytarish ulushi', 'Доля возвратов')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {moderatorStats.map((m) => (
                  <tr key={m.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{m.name}</td>
                    <td className="px-4 py-2.5 text-slate-600">{m.org}</td>
                    <td className="px-4 py-2.5 text-right text-slate-700 tnum">{fmtNum(m.sent)}</td>
                    <td className="px-4 py-2.5 text-right text-slate-700 tnum">
                      {fmtNum(m.verified)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-700 tnum">
                      {fmtNum(m.returned)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {m.sent === 0 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <Badge tone={m.returnShare > 0.2 ? 'red' : 'green'}>
                          {fmtPct(m.returnShare)}
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </div>
  )
}

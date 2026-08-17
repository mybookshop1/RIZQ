// Viloyat paneli (/region): barcha tumanlar bo'yicha yig'ma manzara.
// Панель области: сводная картина по всем районам.

import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Boxes,
  Coins,
  Handshake,
  Landmark,
  MapPinned,
  Target,
  TrendingDown,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { categoryName, districtName, sectorName, useI18n, useStore } from '../../store/useStore'
import { fmtMoney, fmtNum, fmtPct, summarizeDistricts } from '../../lib/calc'
import { fmtDateShort } from '../../lib/i18n'
import {
  Badge,
  Button,
  Card,
  ConfidenceBadge,
  EmptyState,
  NicheTypeBadge,
  PageHeader,
  ProgressBar,
  scoreTone,
  StatCard,
} from '../../components/ui'
import { REGION_NAME } from '../../data/districts'

const SECTOR_COLORS = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#dc2626']

const short = (name: string) => (name.length > 26 ? `${name.slice(0, 25)}…` : name)

export default function RegionDashboard() {
  const { t, tl, lang } = useI18n()
  const navigate = useNavigate()
  const calc = useStore((s) => s.calc)
  const districts = useStore((s) => s.districts)
  const categories = useStore((s) => s.categories)
  const sectors = useStore((s) => s.sectors)
  const applications = useStore((s) => s.applications)
  const setActiveDistrict = useStore((s) => s.setActiveDistrict)

  const byDistrict = calc?.byDistrict ?? {}
  const regionRows = calc?.region ?? []

  const summaries = useMemo(() => {
    const populations = Object.fromEntries(districts.map((d) => [d.id, d.population]))
    return summarizeDistricts(byDistrict, populations).sort((a, b) => b.gapMoney - a.gapMoney)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calc, districts])

  const stats = useMemo(() => {
    const withData = summaries.filter((s) => s.gapMoney > 0)
    return {
      totalGap: summaries.reduce((s, d) => s + d.gapMoney, 0),
      totalAvailable: summaries.reduce((s, d) => s + d.availableMoney, 0),
      regionalNiches: regionRows.filter((r) => r.isRegionalOpportunity).length,
      activeNiches: summaries.reduce((s, d) => s + d.nicheCount, 0),
      preorders: summaries.reduce((s, d) => s + d.preorders, 0),
      coveredDistricts: withData.length,
    }
  }, [summaries, regionRows])

  const topDistricts = useMemo(
    () =>
      summaries
        .filter((s) => s.gapMoney > 0)
        .slice(0, 10)
        .map((s) => ({ name: short(districtName({ districts }, s.districtId)), mln: s.gapMoney / 1e6 })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [summaries, districts, lang],
  )

  const sectorData = useMemo(() => {
    const bySector = new Map<string, number>()
    for (const row of regionRows) {
      const sectorId = categories.find((c) => c.id === row.categoryId)?.sectorId
      if (!sectorId) continue
      bySector.set(sectorId, (bySector.get(sectorId) ?? 0) + row.gapMoney)
    }
    return [...bySector.entries()]
      .filter(([, m]) => m > 0)
      .map(([id, money]) => ({ name: sectorName({ sectors }, id), money }))
      .sort((a, b) => b.money - a.money)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionRows, categories, sectors, lang])

  const regionalOpportunities = useMemo(
    () => regionRows.filter((r) => r.isRegionalOpportunity).slice(0, 10),
    [regionRows],
  )

  const openDistrict = (districtId: string) => {
    setActiveDistrict(districtId)
    navigate('/')
  }

  if (!calc || regionRows.length === 0) {
    return (
      <div>
        <PageHeader title={tl(REGION_NAME)} />
        <EmptyState
          title={t("Hisob-kitob hali e'lon qilinmagan", 'Расчёт ещё не опубликован')}
          description={t(
            "Viloyat manzarasi tumanlar bo'yicha so'rovnomalar tekshirilgach shakllanadi.",
            'Картина по области формируется после проверки анкет по районам.',
          )}
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={t(
          `${REGION_NAME.uz} — biznes imkoniyatlari`,
          `${REGION_NAME.ru} — бизнес-возможности`,
        )}
        subtitle={t(
          `${calc.period} davri · hisob versiyasi ${calc.version} · e'lon qilingan: ${fmtDateShort(calc.publishedAt)} · ${districts.length} ta tuman`,
          `Период ${calc.period} · версия ${calc.version} · опубликовано ${fmtDateShort(calc.publishedAt)} · ${districts.length} районов`,
        )}
        actions={
          <Button variant="secondary" onClick={() => navigate('/region/niches')}>
            <Boxes className="h-4 w-4" aria-hidden />
            {t('Viloyat nishalari', 'Ниши области')}
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard
          tone="red"
          icon={<TrendingDown className="h-5 w-5" />}
          label={t('Aniqlangan chetdan keltirish', 'Выявленный завоз')}
          value={fmtMoney(stats.totalGap)}
          sub={t('viloyat bo’yicha, oyiga', 'по области, в месяц')}
        />
        <StatCard
          tone="green"
          icon={<Coins className="h-5 w-5" />}
          label={t('Yoshlar uchun mavjud bozor', 'Доступный рынок для молодёжи')}
          value={fmtMoney(stats.totalAvailable)}
          sub={t('oyiga', 'в месяц')}
        />
        <StatCard
          tone="violet"
          icon={<Landmark className="h-5 w-5" />}
          label={t('Viloyat miqyosidagi nishalar', 'Ниши областного масштаба')}
          value={fmtNum(stats.regionalNiches)}
          sub={t('bir nechta tumanda bo’sh', 'свободны в нескольких районах')}
        />
        <StatCard
          tone="blue"
          icon={<Target className="h-5 w-5" />}
          label={t('Jami faol nishalar', 'Всего активных ниш')}
          value={fmtNum(stats.activeNiches)}
        />
        <StatCard
          tone="amber"
          icon={<Handshake className="h-5 w-5" />}
          label={t("So'rov o'tkazilgan tumanlar", 'Районов охвачено')}
          value={`${stats.coveredDistricts} / ${districts.length}`}
          sub={t(`${fmtNum(stats.preorders)} oldindan buyurtma`, `${fmtNum(stats.preorders)} предзаказов`)}
        />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <h2 className="font-semibold text-slate-900">
            {t('Tumanlar bo’yicha chetdan keltirish', 'Завоз по районам')}
          </h2>
          <p className="mb-3 text-sm text-slate-500">
            {t("mln so'm/oy — eng katta oqim yuqorida", 'млн сум/мес — наибольший отток сверху')}
          </p>
          <ResponsiveContainer width="100%" height={340}>
            <BarChart data={topDistricts} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 12 }} />
              <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => fmtMoney(v * 1e6)} />
              <Bar dataKey="mln" fill="#2563eb" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-4 sm:p-5">
          <h2 className="font-semibold text-slate-900">
            {t('Sohalar bo’yicha tuzilma', 'Структура по секторам')}
          </h2>
          <p className="mb-3 text-sm text-slate-500">
            {t('viloyatdan chiqib ketayotgan mablag‘', 'отток средств из области')}
          </p>
          <ResponsiveContainer width="100%" height={340}>
            <PieChart>
              <Pie
                data={sectorData}
                dataKey="money"
                nameKey="name"
                innerRadius={70}
                outerRadius={110}
                paddingAngle={2}
                isAnimationActive={false}
              >
                {sectorData.map((entry, i) => (
                  <Cell key={entry.name} fill={SECTOR_COLORS[i % SECTOR_COLORS.length]} />
                ))}
              </Pie>
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Tooltip formatter={(v: number) => fmtMoney(v)} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* ── Viloyat miqyosidagi nishalar ── */}
      <Card className="mb-6 p-4 sm:p-5">
        <h2 className="font-semibold text-slate-900">
          {t('Viloyat miqyosidagi nishalar', 'Ниши областного масштаба')}
        </h2>
        <p className="mb-4 text-sm text-slate-500">
          {t(
            "Bir xil nisha bir nechta tumanda bo'sh — bitta yirik ishlab chiqarish bilan yopish mumkin",
            'Одна и та же ниша свободна в нескольких районах — можно закрыть одним крупным производством',
          )}
        </p>
        {regionalOpportunities.length === 0 ? (
          <EmptyState
            title={t('Hozircha bunday nisha yo‘q', 'Пока таких ниш нет')}
            description={t(
              "So'rov qamrovi kengaygach, tumanlararo nishalar paydo bo'ladi.",
              'Межрайонные ниши появятся при расширении охвата опроса.',
            )}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <th className="py-2 pr-3">{t('Toifa', 'Категория')}</th>
                  <th className="py-2 pr-3">{t('Turi', 'Тип')}</th>
                  <th className="py-2 pr-3 text-right">{t('Tumanlar', 'Районов')}</th>
                  <th className="py-2 pr-3 text-right">{t('Mavjud bozor', 'Доступный рынок')}</th>
                  <th className="py-2 pr-3 text-right">{t('Indeks', 'Индекс')}</th>
                  <th className="py-2 pr-3">{t('Ishonchlilik', 'Достоверность')}</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {regionalOpportunities.map((row) => (
                  <tr key={`${row.nicheType}-${row.categoryId}`} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-medium text-slate-900">
                      {categoryName({ categories }, row.categoryId)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <NicheTypeBadge type={row.nicheType} />
                    </td>
                    <td className="py-2.5 pr-3 text-right tnum">{row.districtIds.length}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold tnum">
                      {fmtMoney(row.availableMoney)}
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      <Badge tone={scoreTone(row.score)}>{row.score}</Badge>
                    </td>
                    <td className="py-2.5 pr-3">
                      <ConfidenceBadge level={row.confidence} />
                    </td>
                    <td className="py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          navigate(
                            `/plan?scope=region&category=${row.categoryId}&type=${row.nicheType}`,
                          )
                        }
                      >
                        {t('Biznes-reja', 'Бизнес-план')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ── Tumanlar holati ── */}
      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-slate-900">
              {t('Tumanlar bo’yicha holat', 'Состояние по районам')}
            </h2>
            <p className="text-sm text-slate-500">
              {t(
                'Tumanni tanlang — uning kesimidagi nishalar ochiladi',
                'Выберите район — откроется его срез ниш',
              )}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/region/districts')}>
            <MapPinned className="h-4 w-4" aria-hidden />
            {t('Batafsil taqqoslash', 'Подробное сравнение')}
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summaries.map((s) => {
            const hasData = s.gapMoney > 0
            return (
              <Card
                key={s.districtId}
                onClick={hasData ? () => openDistrict(s.districtId) : undefined}
                className={`p-4 ${hasData ? '' : 'opacity-60'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">
                      {districtName({ districts }, s.districtId)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {hasData
                        ? t(`${fmtNum(s.nicheCount)} ta faol nisha`, `${fmtNum(s.nicheCount)} активных ниш`)
                        : t("so'rov o'tkazilmagan", 'опрос не проводился')}
                    </div>
                  </div>
                  {hasData && <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />}
                </div>
                {hasData && (
                  <>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-xs text-slate-500">
                        {t('Chetdan keltirish', 'Завоз')}
                      </span>
                      <span className="font-semibold tnum">{fmtMoney(s.gapMoney)}</span>
                    </div>
                    <div className="mt-2">
                      <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                        <span>{t('Qamrov', 'Покрытие')}</span>
                        <span className="tnum">{fmtPct(s.coverage)}</span>
                      </div>
                      <ProgressBar
                        value={s.coverage}
                        tone={s.coverage >= 0.6 ? 'green' : s.coverage >= 0.3 ? 'amber' : 'red'}
                      />
                    </div>
                  </>
                )}
              </Card>
            )
          })}
        </div>
      </Card>
    </div>
  )
}

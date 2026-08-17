// Tuman rahbariyati uchun yig'ma boshqaruv paneli (/exec): aniqlangan chetdan
// keltirish, nishalar, sohalar bo'yicha bozor tuzilmasi va dasturning yoshlar
// uchun samarasi.
// Сводный дашборд руководства района (/exec): выявленный завоз, ниши,
// структура рынка по секторам и эффект программы для молодёжи.

import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Coins,
  Factory,
  Hammer,
  Handshake,
  Printer,
  Rocket,
  Target,
  TrendingDown,
  Users,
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
import { categoryName, sectorName, useActiveRows, useI18n, useStore } from '../../store/useStore'
import { fmtMoney, fmtNum } from '../../lib/calc'
import { fmtDateShort } from '../../lib/i18n'
import { APP_STATUS_LABELS, NICHE_STATUS_LABELS } from '../../lib/labels'
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  ConfidenceBadge,
  EmptyState,
  NicheTypeBadge,
  PageHeader,
  scoreTone,
  StatCard,
} from '../../components/ui'
import type { NicheRow, NicheStatus } from '../../types'

const SECTOR_COLORS = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#dc2626']

const STATUS_TONES: Record<NicheStatus, BadgeTone> = {
  free: 'green',
  inProgress: 'amber',
  closed: 'slate',
}

/** Diagramma o'qlari uchun uzun toifa nomlarini qisqartirish.
 *  Обрезка длинных названий категорий для осей графиков. */
function shortName(name: string): string {
  return name.length > 30 ? `${name.slice(0, 29)}…` : name
}

export default function ExecDashboard() {
  const calc = useStore((s) => s.calc)
  const categories = useStore((s) => s.categories)
  const sectors = useStore((s) => s.sectors)
  const applications = useStore((s) => s.applications)
  const settings = useStore((s) => s.settings)
  const navigate = useNavigate()
  const { t, tl, lang } = useI18n()

  const rows = useActiveRows()

  /** Hisob qatori bo'yicha birlik xarid narxi.
   *  Закупочная цена единицы по строке расчёта. */
  const purchasePrice = (row: NicheRow): number =>
    row.nicheType === 'b2c' ? row.medianPrice * settings.purchaseCoef : row.medianPrice

  const catName = (id: string) => categoryName({ categories }, id)

  // ── Yig'ma ko'rsatkichlar / Сводные показатели ─────────────────────────────
  const stats = useMemo(() => {
    const totalGapMoney = rows.reduce((sum, r) => sum + r.gapMoney, 0)
    const activeNiches = rows.filter((r) => r.isNiche && r.status !== 'closed').length
    const inProgress = rows.filter((r) => r.status === 'inProgress').length
    const newApps = applications.filter((a) => a.status === 'new').length
    const preorders = rows.reduce((sum, r) => sum + r.preordersCount, 0)
    return { totalGapMoney, activeNiches, inProgress, newApps, preorders }
  }, [rows, applications])

  // ── 1-diagramma: mavjud bozor bo'yicha top-8 nisha ─────────────────────────
  const topAvailable = useMemo(
    () =>
      rows
        .filter((r) => r.isNiche)
        .slice()
        .sort((a, b) => b.availableMoney - a.availableMoney)
        .slice(0, 8)
        .map((r) => ({
          name: shortName(catName(r.categoryId)),
          mln: r.availableMoney / 1e6,
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, categories, lang],
  )

  // ── 2-diagramma: sohalar bo'yicha chetdan keltirish ────────────────────────
  const sectorData = useMemo(() => {
    const bySector = new Map<string, number>()
    for (const r of rows) {
      const sectorId = categories.find((c) => c.id === r.categoryId)?.sectorId
      if (!sectorId) continue
      bySector.set(sectorId, (bySector.get(sectorId) ?? 0) + r.gapMoney)
    }
    return [...bySector.entries()]
      .filter(([, money]) => money > 0)
      .map(([sectorId, money]) => ({
        name: sectorName({ sectors }, sectorId),
        money,
        mln: money / 1e6,
      }))
      .sort((a, b) => b.money - a.money)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, categories, sectors, lang])

  // ── 3-diagramma: top-8 toifa, mahalliy ishlab chiqarish va chetdan keltirish
  const localVsGap = useMemo(
    () =>
      rows
        .slice()
        .sort((a, b) => b.gapMoney - a.gapMoney)
        .slice(0, 8)
        .map((r) => ({
          name: shortName(catName(r.categoryId)),
          local: (r.supply * purchasePrice(r)) / 1e6,
          gap: r.gapMoney / 1e6,
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, categories, settings.purchaseCoef, lang],
  )

  // ── Dastur samarasi / Эффект программы ─────────────────────────────────────
  const effect = useMemo(() => {
    const launching = applications.filter((a) => a.status === 'launching')
    const working = applications.filter((a) => a.status === 'working')
    const rowByKey = new Map(rows.map((r) => [`${r.nicheType}:${r.categoryId}`, r]))
    const returnedMarket = [...launching, ...working].reduce((sum, a) => {
      const row = rowByKey.get(`${a.nicheType}:${a.categoryId}`)
      if (!row || !a.plannedVolume) return sum
      return sum + a.plannedVolume * purchasePrice(row)
    }, 0)
    return { launching: launching.length, working: working.length, returnedMarket }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applications, rows, settings.purchaseCoef])

  const top10 = useMemo(() => rows.filter((r) => r.isNiche).slice(0, 10), [rows])

  if (!calc || rows.length === 0) {
    return (
      <div>
        <PageHeader
          title={t(
            'Tuman iqtisodiyoti: talab, chetdan keltirish, nishalar',
            'Экономика района: спрос, завоз, ниши',
          )}
          subtitle={t(
            "Tuman rahbariyati uchun yig'ma hisobot",
            'Сводный отчёт для руководства района',
          )}
        />
        <EmptyState
          title={t("Nishalar hisobi hali e'lon qilinmagan", 'Расчёт ниш ещё не опубликован')}
          description={t(
            "Ko'rsatkichlar so'rovnomalar tekshirilib, platforma administratori hisobni e'lon qilgandan keyin paydo bo'ladi.",
            'Показатели появятся после проверки анкет и публикации расчёта администратором платформы.',
          )}
          action={
            <Button variant="secondary" onClick={() => navigate('/')}>
              {t('Nishalar vitrinasini ochish', 'Открыть витрину ниш')}
            </Button>
          }
        />
      </div>
    )
  }

  const publishedAt = fmtDateShort(calc.publishedAt)

  return (
    <div>
      <PageHeader
        title={t(
          'Tuman iqtisodiyoti: talab, chetdan keltirish, nishalar',
          'Экономика района: спрос, завоз, ниши',
        )}
        subtitle={t(
          `${calc.period} davri · hisob versiyasi ${calc.version} · e'lon qilingan: ${publishedAt}`,
          `Период ${calc.period} · версия расчёта ${calc.version} · опубликовано ${publishedAt}`,
        )}
        actions={
          <Button variant="secondary" className="print:hidden" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden />
            {t('Hisobotni chop etish', 'Печать отчёта')}
          </Button>
        }
      />

      {/* ── Yig'ma ko'rsatkichlar / Сводные показатели ── */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard
          label={t('Aniqlangan chetdan keltirish', 'Выявленный завоз')}
          value={`${fmtMoney(stats.totalGapMoney)}/${t('oy', 'мес')}`}
          sub={t(
            "barcha toifalar bo'yicha, xarid narxlarida",
            'по всем категориям, в закупочных ценах',
          )}
          icon={<TrendingDown className="h-5 w-5" />}
          tone="red"
        />
        <StatCard
          label={t('Faol nishalar', 'Активных ниш')}
          value={fmtNum(stats.activeNiches)}
          sub={t("bo'sh va o'zlashtirilayotgan", 'свободные и осваиваемые')}
          icon={<Target className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label={t("O'zlashtirilayotgan nishalar", 'Ниши осваиваются')}
          value={fmtNum(stats.inProgress)}
          sub={t(
            'ishga tushirilayotgan yoki ishlayotgan bizneslar bor',
            'есть бизнесы в запуске или работе',
          )}
          icon={<Rocket className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label={t('Yoshlar arizalari', 'Заявок молодёжи')}
          value={fmtNum(applications.length)}
          sub={t(
            `shundan yangi — ${fmtNum(stats.newApps)}`,
            `из них новых — ${fmtNum(stats.newApps)}`,
          )}
          icon={<Users className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label={t('Biznesdan oldindan buyurtmalar', 'Предзаказов от бизнеса')}
          value={fmtNum(stats.preorders)}
          sub={t('aloqaga tayyor xaridorlar', 'покупатели, готовые к контакту')}
          icon={<Handshake className="h-5 w-5" />}
          tone="green"
        />
      </div>

      {/* ── 1- va 2-diagrammalar / Графики 1 и 2 ── */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <h2 className="font-semibold text-slate-900">
            {t("Mavjud bozor bo'yicha top-8 nisha", 'Топ-8 ниш по доступному рынку')}
          </h2>
          <p className="mb-4 mt-0.5 text-xs text-slate-500">
            {t("mln so'm/oy", 'млн сум в месяц')}
          </p>
          {topAvailable.length === 0 ? (
            <EmptyState
              title={t('Nishalar aniqlanmadi', 'Ниши не выявлены')}
              description={t(
                "Hech bir toifa ahamiyatlilik chegaralaridan o'tmadi.",
                'Ни одна категория не прошла пороги значимости.',
              )}
            />
          ) : (
            <ResponsiveContainer width="100%" height={360}>
              <BarChart
                data={topAvailable}
                layout="vertical"
                margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => fmtNum(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={150}
                  interval={0}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  formatter={(value) => fmtMoney(Number(value) * 1e6)}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }}
                />
                <Bar
                  dataKey="mln"
                  name={t('Mavjud bozor', 'Доступный рынок')}
                  fill="#2563eb"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <h2 className="font-semibold text-slate-900">
            {t("Sohalar bo'yicha chetdan keltirish", 'Завоз по секторам')}
          </h2>
          <p className="mb-4 mt-0.5 text-xs text-slate-500">
            {t(
              "tumandan chiqib ketayotgan mablag', xarid narxlarida",
              'деньги, уходящие из района, в закупочных ценах',
            )}
          </p>
          {sectorData.length === 0 ? (
            <EmptyState
              title={t('Chetdan keltirish qayd etilmagan', 'Завоз не зафиксирован')}
              description={t(
                "Tekshirilgan so'rovnomalarda tumandan tashqaridan keltiriladigan toifalar yo'q.",
                'В проверенных анкетах нет категорий с завозом извне района.',
              )}
            />
          ) : sectorData.length <= 5 ? (
            <ResponsiveContainer width="100%" height={360}>
              <PieChart>
                <Pie
                  data={sectorData}
                  dataKey="money"
                  nameKey="name"
                  innerRadius={70}
                  outerRadius={110}
                  paddingAngle={2}
                  // StrictMode'da Pie animatsiyasi qotib qoladi / в StrictMode анимация Pie зависает
                  isAnimationActive={false}
                >
                  {sectorData.map((entry, i) => (
                    <Cell key={entry.name} fill={SECTOR_COLORS[i % SECTOR_COLORS.length]} />
                  ))}
                </Pie>
                <Legend wrapperStyle={{ fontSize: 13 }} />
                <Tooltip
                  formatter={(value) => fmtMoney(Number(value))}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height={360}>
              <BarChart
                data={sectorData}
                layout="vertical"
                margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => fmtNum(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={150}
                  interval={0}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  formatter={(value) => fmtMoney(Number(value) * 1e6)}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }}
                />
                <Bar
                  dataKey="mln"
                  name={t('Chetdan keltirish', 'Завоз')}
                  radius={[0, 4, 4, 0]}
                >
                  {sectorData.map((entry, i) => (
                    <Cell key={entry.name} fill={SECTOR_COLORS[i % SECTOR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* ── 3-diagramma: mahalliy ishlab chiqarish va chetdan keltirish ── */}
      <Card className="mb-6 p-4 sm:p-5">
        <h2 className="font-semibold text-slate-900">
          {t(
            'Mahalliy ishlab chiqarish va chetdan keltirish: top-8 toifa',
            'Местное производство и завоз: топ-8 категорий',
          )}
        </h2>
        <p className="mb-4 mt-0.5 text-xs text-slate-500">
          {t("mln so'm/oy, xarid narxlarida", 'млн сум в месяц, в закупочных ценах')}
        </p>
        {localVsGap.length === 0 ? (
          <EmptyState
            title={t("Toifalar bo'yicha ma'lumot yo'q", 'Нет данных по категориям')}
            description={t(
              "Hisobda chetdan keltirish qayd etilgan toifalar yo'q.",
              'В расчёте нет категорий с зафиксированным завозом.',
            )}
          />
        ) : (
          <ResponsiveContainer width="100%" height={360}>
            <BarChart
              data={localVsGap}
              layout="vertical"
              margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => fmtNum(Number(v))}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={150}
                interval={0}
                tick={{ fontSize: 12, fill: '#475569' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                formatter={(value) => fmtMoney(Number(value) * 1e6)}
                contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }}
              />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Bar
                dataKey="local"
                name={t('Mahalliy ishlab chiqarish', 'Местное производство')}
                stackId="market"
                fill="#059669"
              />
              <Bar
                dataKey="gap"
                name={t('Chetdan keltirish', 'Завоз')}
                stackId="market"
                fill="#2563eb"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* ── Dastur samarasi / Эффект программы ── */}
      <section className="mb-6">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          {t('Dastur samarasi', 'Эффект программы')}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <StatCard
            label={t('Ishga tushirilayotgan bizneslar', 'Бизнесы в стадии запуска')}
            value={fmtNum(effect.launching)}
            sub={t(
              `«${tl(APP_STATUS_LABELS.launching)}» holatidagi arizalar`,
              `заявки со статусом «${tl(APP_STATUS_LABELS.launching)}»`,
            )}
            icon={<Hammer className="h-5 w-5" />}
            tone="amber"
          />
          <StatCard
            label={t('Ishlayotgan bizneslar', 'Работающие бизнесы')}
            value={fmtNum(effect.working)}
            sub={t(
              `«${tl(APP_STATUS_LABELS.working)}» holatidagi arizalar`,
              `заявки со статусом «${tl(APP_STATUS_LABELS.working)}»`,
            )}
            icon={<Factory className="h-5 w-5" />}
            tone="green"
          />
          <StatCard
            label={t('Tumanga qaytarilayotgan bozor', 'Возвращаемый рынок')}
            value={`${fmtMoney(effect.returnedMarket)}/${t('oy', 'мес')}`}
            sub={t(
              'ishga tushirilayotgan va ishlayotgan bizneslarning rejalashtirilgan hajmlari, xarid narxlarida',
              'планируемые объёмы запускаемых и работающих бизнесов в закупочных ценах',
            )}
            icon={<Coins className="h-5 w-5" />}
            tone="blue"
          />
        </div>
      </section>

      {/* ── Top-10 nisha jadvali / Таблица топ-10 ниш ── */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-4 sm:px-5">
          <h2 className="font-semibold text-slate-900">{t('Top-10 nisha', 'Топ-10 ниш')}</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {t("Imkoniyat indeksi bo'yicha", 'по Индексу возможностей')}
          </p>
        </div>
        {top10.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              title={t('Nishalar aniqlanmadi', 'Ниши не выявлены')}
              description={t(
                "Hech bir toifa hisobning ahamiyatlilik chegaralaridan o'tmadi.",
                'Ни одна категория не прошла пороги значимости расчёта.',
              )}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 sm:px-5">№</th>
                  <th className="px-4 py-3 sm:px-5">{t('Toifa', 'Категория')}</th>
                  <th className="px-4 py-3 sm:px-5">{t('Turi', 'Тип')}</th>
                  <th className="px-4 py-3 sm:px-5">{t('Indeks', 'Индекс')}</th>
                  <th className="px-4 py-3 sm:px-5">{t('Mavjud bozor', 'Доступный рынок')}</th>
                  <th className="px-4 py-3 sm:px-5">
                    {t('Oldindan buyurtmalar', 'Предзаказы')}
                  </th>
                  <th className="px-4 py-3 sm:px-5">{t('Ishonchlilik', 'Достоверность')}</th>
                  <th className="px-4 py-3 sm:px-5">{t('Holat', 'Статус')}</th>
                </tr>
              </thead>
              <tbody>
                {top10.map((r, i) => (
                  <tr
                    key={`${r.nicheType}-${r.categoryId}`}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="px-4 py-3 text-slate-500 tnum sm:px-5">{i + 1}</td>
                    <td className="px-4 py-3 font-medium text-slate-900 sm:px-5">
                      {catName(r.categoryId)}
                    </td>
                    <td className="px-4 py-3 sm:px-5">
                      <NicheTypeBadge type={r.nicheType} />
                    </td>
                    <td className="px-4 py-3 sm:px-5">
                      <Badge tone={scoreTone(r.score)} className="tnum">
                        {r.score}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700 tnum sm:px-5">
                      {fmtMoney(r.availableMoney)}/{t('oy', 'мес')}
                    </td>
                    <td className="px-4 py-3 text-slate-700 tnum sm:px-5">
                      {fmtNum(r.preordersCount)}
                    </td>
                    <td className="px-4 py-3 sm:px-5">
                      <ConfidenceBadge level={r.confidence} />
                    </td>
                    <td className="px-4 py-3 sm:px-5">
                      <Badge tone={STATUS_TONES[r.status]}>{tl(NICHE_STATUS_LABELS[r.status])}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

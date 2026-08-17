// Страница «Спрос и предложение» (маршрут /analytics).
// Публичная аналитика: завоз в деньгах, местное производство против завоза,
// полная таблица категорий расчёта с сортировкой.

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpDown, BarChart3, LogIn, SearchX } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { categoryName, categoryUnit, sectorName, useI18n, useStore, useActiveRows } from '../../store/useStore'
import { fmtMoney, fmtNum, fmtPct } from '../../lib/calc'
import {
  Button,
  Card,
  ConfidenceBadge,
  EmptyState,
  Field,
  Input,
  NicheTypeBadge,
  PageHeader,
  Segmented,
  Select,
} from '../../components/ui'
import type { NicheRow, NicheType } from '../../types'

type TypeFilter = 'all' | NicheType
type SortKey = 'gapMoney' | 'demand'

/** Местное предложение в деньгах: для B2C — по закупочным ценам (коэффициент), для B2B цены уже закупочные. */
function localMoney(row: NicheRow, purchaseCoef: number): number {
  const coef = row.nicheType === 'b2c' ? purchaseCoef : 1
  return row.supply * row.medianPrice * coef
}

export default function Analytics() {
  const store = useStore()
  const activeRows = useActiveRows()
  const navigate = useNavigate()
  const { calc, sectors, categories, settings } = store
  const { t, lang } = useI18n()

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [sectorFilter, setSectorFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('gapMoney')
  const [sortDesc, setSortDesc] = useState(true)

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const filtered = useMemo(() => {
    if (!calc) return []
    const q = query.trim().toLowerCase()
    return activeRows.filter((r) => {
      if (typeFilter !== 'all' && r.nicheType !== typeFilter) return false
      const cat = catById.get(r.categoryId)
      if (sectorFilter !== 'all' && cat?.sectorId !== sectorFilter) return false
      // Qidiruv ikkala tildagi nom bo'yicha / Поиск по названию на обоих языках
      const haystack = `${cat?.name ?? r.categoryId} ${cat?.nameRu ?? ''}`.toLowerCase()
      if (q && !haystack.includes(q)) return false
      return true
    })
  }, [calc, catById, typeFilter, sectorFilter, query])

  // Топ-10 по завозу в деньгах — общая база для обоих графиков
  const top10 = useMemo(
    () =>
      [...filtered]
        .filter((r) => r.gapMoney > 0)
        .sort((a, b) => b.gapMoney - a.gapMoney)
        .slice(0, 10),
    [filtered],
  )

  const chartData = useMemo(
    () =>
      top10.map((r) => {
        const name =
          r.nicheType === 'b2b'
            ? `${categoryName(store, r.categoryId)} (${t('xom ashyo', 'сырьё')})`
            : categoryName(store, r.categoryId)
        return {
          name,
          gapM: r.gapMoney / 1e6,
          localM: localMoney(r, settings.purchaseCoef) / 1e6,
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [top10, categories, settings.purchaseCoef, lang],
  )

  const sortedRows = useMemo(() => {
    const rows = [...filtered]
    rows.sort((a, b) => (sortDesc ? b[sortKey] - a[sortKey] : a[sortKey] - b[sortKey]))
    return rows
  }, [filtered, sortKey, sortDesc])

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc((d) => !d)
    } else {
      setSortKey(key)
      setSortDesc(true)
    }
  }

  const resetFilters = () => {
    setTypeFilter('all')
    setSectorFilter('all')
    setQuery('')
  }

  if (!calc) {
    return (
      <div>
        <PageHeader
          title={t('Talab va taklif', 'Спрос и предложение')}
          subtitle={t(
            'Chetdan keltirish va mahalliy ishlab chiqarish tahlili — Muborak tumani',
            'Аналитика завоза и местного производства — Муборакский район',
          )}
        />
        <EmptyState
          title={t("Hisob-kitob hali e'lon qilinmagan", 'Расчёт ещё не опубликован')}
          description={t(
            "Administrator nishalar hisob-kitobini hali e'lon qilmagan — tahlil e'londan keyin paydo bo'ladi.",
            'Администратор ещё не опубликовал расчёт ниш — аналитика появится после публикации.',
          )}
          action={
            <Button variant="secondary" onClick={() => navigate('/login')}>
              <LogIn className="h-4 w-4" aria-hidden />
              {t('Tizimga kirish', 'Войти в систему')}
            </Button>
          }
        />
      </div>
    )
  }

  // '/oy' · '/мес'
  const perMonth = t('/oy', '/мес')
  const importSeries = t('Chetdan keltirish', 'Завоз')
  const localSeries = t('Mahalliy ishlab chiqarish', 'Местное производство')

  const sortHeader = (key: SortKey, label: string) => (
    <button
      onClick={() => toggleSort(key)}
      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 font-semibold text-slate-500 hover:text-slate-800"
      aria-label={t(
        `«${label}» ustuni bo'yicha saralash`,
        `Сортировать по столбцу «${label}»`,
      )}
    >
      {label}
      <ArrowUpDown
        className={`h-3.5 w-3.5 ${sortKey === key ? 'text-brand-600' : 'text-slate-400'}`}
        aria-hidden
      />
    </button>
  )

  return (
    <div>
      <PageHeader
        title={t('Talab va taklif', 'Спрос и предложение')}
        subtitle={t(
          `Tuman nimani sotib oladi va nimani o'zi ishlab chiqaradi · davr ${calc.period} · hisob-kitob versiyasi ${calc.version}`,
          `Что район покупает и что производит сам · период ${calc.period} · версия расчёта ${calc.version}`,
        )}
      />

      {/* Фильтры */}
      <Card className="mb-6 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-3">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              {t('Toifa turi', 'Тип категории')}
            </span>
            <Segmented<TypeFilter>
              options={[
                { value: 'all', label: t('Barchasi', 'Все') },
                { value: 'b2c', label: t('B2C chakana', 'B2C розница') },
                { value: 'b2b', label: t('B2B xom ashyo', 'B2B сырьё') },
              ]}
              value={typeFilter}
              onChange={setTypeFilter}
            />
          </div>
          <Field label={t('Soha', 'Сектор')}>
            <Select value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
              <option value="all">{t('Barcha sohalar', 'Все секторы')}</option>
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {sectorName(store, s.id)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("Nomi bo'yicha qidirish", 'Поиск по названию')}>
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Masalan: sement', 'Например: цемент')}
            />
          </Field>
        </div>
      </Card>

      {chartData.length === 0 ? (
        <div className="mb-6">
          <EmptyState
            icon={<BarChart3 className="h-10 w-10" />}
            title={t("Grafiklar uchun ma'lumot yo'q", 'Нет данных для графиков')}
            description={t(
              "Tanlangan filtrlar bo'yicha chetdan keltiriladigan toifalar yo'q. To'liq manzarani ko'rish uchun filtrlarni tozalang.",
              'По выбранным фильтрам нет категорий с завозом. Сбросьте фильтры, чтобы увидеть полную картину.',
            )}
            action={
              <Button variant="secondary" onClick={resetFilters}>
                {t('Filtrlarni tozalash', 'Сбросить фильтры')}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
          {/* График 1: завоз в деньгах */}
          <Card className="p-4 sm:p-5">
            <h2 className="font-semibold text-slate-900">
              {t("Chetdan keltirish bo'yicha top-10 toifa", 'Топ-10 категорий по завозу')}
            </h2>
            <p className="mb-3 text-sm text-slate-500">
              {t(
                "Har oyda tumandan chiqib ketayotgan mablag', mln so'm/oy",
                'Сколько денег ежемесячно уходит из района на закупки, млн сум/мес',
              )}
            </p>
            <div className="h-[380px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, bottom: 4, left: 0 }}
                >
                  <CartesianGrid stroke="#e2e8f0" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickFormatter={(v) => fmtNum(Number(v))}
                    label={{
                      value: t("mln so'm/oy", 'млн сум/мес'),
                      position: 'insideBottomRight',
                      offset: -2,
                      fontSize: 12,
                      fill: '#64748b',
                    }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={180}
                    tick={{ fontSize: 12, fill: '#334155' }}
                  />
                  <Tooltip
                    cursor={{ fill: '#f1f5f9' }}
                    formatter={(value) => [
                      `${fmtMoney(Number(value) * 1e6)}${perMonth}`,
                      importSeries,
                    ]}
                  />
                  <Bar dataKey="gapM" name={importSeries} fill="#2563eb" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* График 2: местное производство против завоза */}
          <Card className="p-4 sm:p-5">
            <h2 className="font-semibold text-slate-900">
              {t(
                'Mahalliy ishlab chiqarish va chetdan keltirish',
                'Местное производство и завоз',
              )}
            </h2>
            <p className="mb-3 text-sm text-slate-500">
              {t(
                "O'sha toifalar xarid narxlarida: mahalliy ishlab chiqaruvchilar qanchasini qoplaydi, mln so'm/oy",
                'Те же категории в закупочных ценах: что покрывают местные производители, млн сум/мес',
              )}
            </p>
            <div className="h-[380px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, bottom: 4, left: 0 }}
                >
                  <CartesianGrid stroke="#e2e8f0" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickFormatter={(v) => fmtNum(Number(v))}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={180}
                    tick={{ fontSize: 12, fill: '#334155' }}
                  />
                  <Tooltip
                    cursor={{ fill: '#f1f5f9' }}
                    formatter={(value, name) => [
                      `${fmtMoney(Number(value) * 1e6)}${perMonth}`,
                      name,
                    ]}
                  />
                  <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 13 }} />
                  <Bar dataKey="localM" name={localSeries} stackId="a" fill="#059669" />
                  <Bar
                    dataKey="gapM"
                    name={importSeries}
                    stackId="a"
                    fill="#2563eb"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Таблица всех категорий */}
      <h2 className="mb-3 font-semibold text-slate-900">
        {t('Hisob-kitobdagi barcha toifalar', 'Все категории расчёта')}{' '}
        <span className="tnum text-sm font-normal text-slate-500">({fmtNum(sortedRows.length)})</span>
      </h2>
      {sortedRows.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-10 w-10" />}
          title={t(
            "Tanlangan filtrlar bo'yicha toifa topilmadi",
            'По выбранным фильтрам категорий не найдено',
          )}
          description={t(
            "Qidiruv shartlarini o'zgartiring yoki filtrlarni tozalang.",
            'Измените условия поиска или сбросьте фильтры.',
          )}
          action={
            <Button variant="secondary" onClick={resetFilters}>
              {t('Filtrlarni tozalash', 'Сбросить фильтры')}
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-2 font-semibold">{t('Toifa', 'Категория')}</th>
                  <th className="px-4 py-2 font-semibold">{t('Turi', 'Тип')}</th>
                  <th className="px-4 py-2 text-right">
                    {sortHeader('demand', t('Talab', 'Спрос'))}
                  </th>
                  <th className="px-4 py-2 text-right font-semibold">
                    {t('Mahalliy', 'Местное')}
                  </th>
                  <th className="px-4 py-2 text-right font-semibold">
                    {t('Chetdan keltirish', 'Завоз')}
                  </th>
                  <th className="px-4 py-2 text-right">
                    {sortHeader('gapMoney', t('Pul ifodasida', 'Завоз в деньгах'))}
                  </th>
                  <th className="px-4 py-2 text-right font-semibold">{t('Qamrov', 'Покрытие')}</th>
                  <th className="px-4 py-2 font-semibold">
                    {t('Ishonchlilik', 'Достоверность')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((r) => {
                  const unit = categoryUnit(store, r.categoryId)
                  return (
                    <tr
                      key={`${r.nicheType}-${r.categoryId}`}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {categoryName(store, r.categoryId)}
                      </td>
                      <td className="px-4 py-2.5">
                        <NicheTypeBadge type={r.nicheType} />
                      </td>
                      <td className="tnum px-4 py-2.5 text-right text-slate-700">
                        {fmtNum(r.demand)} {unit}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right text-slate-700">
                        {fmtNum(r.supply)} {unit}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right text-slate-700">
                        {fmtNum(r.gap)} {unit}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right font-semibold text-slate-900">
                        {fmtMoney(r.gapMoney)}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right text-slate-700">
                        {fmtPct(r.coverage)}
                      </td>
                      <td className="px-4 py-2.5">
                        <ConfidenceBadge level={r.confidence} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

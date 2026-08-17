// Главная витрина свободных ниш района (маршрут «/»).
// Публичная страница: рейтинг ниш, фильтры, сводные показатели, полный список категорий.

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Handshake,
  LogIn,
  SearchX,
  Target,
  Users,
  Wallet,
} from 'lucide-react'
import { categoryName, categoryUnit, sectorName, useI18n, useStore, useActiveRows } from '../../store/useStore'
import { fmtMoney, fmtNum, fmtPct } from '../../lib/calc'
import { fmtDate } from '../../lib/i18n'
import { CAPEX_LABELS, NICHE_STATUS_LABELS } from '../../lib/labels'
import {
  Badge,
  Button,
  Card,
  ConfidenceBadge,
  EmptyState,
  Field,
  NicheTypeBadge,
  PageHeader,
  ScoreRing,
  Segmented,
  Select,
  StatCard,
} from '../../components/ui'
import type { BadgeTone } from '../../components/ui'
import type { CapexLevel, NicheStatus, NicheType } from '../../types'

const STATUS_TONES: Record<NicheStatus, BadgeTone> = {
  free: 'green',
  inProgress: 'amber',
  closed: 'slate',
}

/** Русские формы множественного числа: plural(3, 'предзаказ', 'предзаказа', 'предзаказов').
 *  O'zbek tilida ko'plik shakli o'zgarmaydi — faqat ruscha matn uchun. */
function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few
  return many
}

type TypeFilter = 'all' | NicheType
type CapexFilter = 'all' | CapexLevel
type SortBy = 'score' | 'money' | 'preorders'

export default function NicheBoard() {
  const store = useStore()
  const activeRows = useActiveRows()
  const navigate = useNavigate()
  const { calc, sectors, categories, outletSurveys } = store
  const { t, tl, lang } = useI18n()

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [sectorFilter, setSectorFilter] = useState('all')
  const [capexFilter, setCapexFilter] = useState<CapexFilter>('all')
  const [onlyPreorders, setOnlyPreorders] = useState(false)
  const [sortBy, setSortBy] = useState<SortBy>('score')
  const [showAll, setShowAll] = useState(false)

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  // Активные ниши: прошли пороги и не закрыты местным производством
  const nicheRows = useMemo(
    () => (calc ? activeRows.filter((r) => r.isNiche && r.status !== 'closed') : []),
    [calc],
  )
  // Остальные категории расчёта (включая закрытые) — для нижней таблицы
  const restRows = useMemo(
    () => (calc ? activeRows.filter((r) => !(r.isNiche && r.status !== 'closed')) : []),
    [calc],
  )

  const filtered = useMemo(() => {
    const rows = nicheRows.filter((r) => {
      if (typeFilter !== 'all' && r.nicheType !== typeFilter) return false
      const cat = catById.get(r.categoryId)
      if (sectorFilter !== 'all' && cat?.sectorId !== sectorFilter) return false
      if (capexFilter !== 'all' && cat?.capexLevel !== capexFilter) return false
      if (onlyPreorders && r.preordersCount === 0) return false
      return true
    })
    const sorted = [...rows]
    if (sortBy === 'score') sorted.sort((a, b) => b.score - a.score)
    if (sortBy === 'money') sorted.sort((a, b) => b.availableMoney - a.availableMoney)
    if (sortBy === 'preorders') sorted.sort((a, b) => b.preordersCount - a.preordersCount)
    return sorted
  }, [nicheRows, catById, typeFilter, sectorFilter, capexFilter, onlyPreorders, sortBy])

  // «Точек опрошено» — уникальные точки с проверенными анкетами
  const surveyedOutletsCount = useMemo(
    () =>
      new Set(outletSurveys.filter((s) => s.status === 'verified').map((s) => s.outletId)).size,
    [outletSurveys],
  )

  // '/oy' · '/мес'
  const perMonth = t('/oy', '/мес')

  if (!calc) {
    return (
      <div>
        <PageHeader
          title={t("Tuman bo'sh nishalari", 'Свободные ниши района')}
          subtitle={t(
            'Biznes uchun imkoniyatlar vitrinasi — Muborak tumani',
            'Витрина возможностей для бизнеса — Муборакский район',
          )}
        />
        <EmptyState
          title={t("Hisob-kitob hali e'lon qilinmagan", 'Расчёт ещё не опубликован')}
          description={t(
            "Administrator nishalar hisob-kitobini hali e'lon qilmagan. Keyinroq kiring — yoki tizimga kirib, ma'lumot yig'ing va hisob-kitobni ishga tushiring.",
            'Администратор ещё не опубликовал расчёт ниш. Загляните позже — или войдите, чтобы собрать данные и запустить расчёт.',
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

  const totalAvailable = nicheRows.reduce((sum, r) => sum + r.availableMoney, 0)
  const totalPreorders = nicheRows.reduce((sum, r) => sum + r.preordersCount, 0)

  const resetFilters = () => {
    setTypeFilter('all')
    setSectorFilter('all')
    setCapexFilter('all')
    setOnlyPreorders(false)
  }

  const published = fmtDate(calc.publishedAt, lang)

  return (
    <div>
      <PageHeader
        title={t("Tuman bo'sh nishalari", 'Свободные ниши района')}
        subtitle={t(
          `${calc.period} davri · hisob-kitob versiyasi ${calc.version} · e'lon qilingan ${published}`,
          `Период ${calc.period} · версия расчёта ${calc.version} · опубликовано ${published}`,
        )}
      />

      {/* Сводные показатели */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t('Faol nishalar', 'Активных ниш')}
          value={fmtNum(nicheRows.length)}
          sub={t(
            `hisob-kitobdagi ${fmtNum(activeRows.length)} toifadan`,
            `из ${fmtNum(activeRows.length)} категорий расчёта`,
          )}
          icon={<Target className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label={t('Mavjud bozor', 'Доступный рынок')}
          value={`${fmtMoney(totalAvailable)}${perMonth}`}
          sub={t("faol nishalar bo'yicha jami", 'сумма по активным нишам')}
          icon={<Wallet className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label={t('Biznesdan oldindan buyurtmalar', 'Предзаказов от бизнеса')}
          value={fmtNum(totalPreorders)}
          sub={t('aloqaga tayyor xaridorlar', 'покупатели, готовые к контакту')}
          icon={<Handshake className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label={t("So'rov o'tkazilgan nuqtalar", 'Точек опрошено')}
          value={fmtNum(surveyedOutletsCount)}
          sub={t("tekshirilgan so'rovnomalar", 'проверенные анкеты точек')}
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      {/* Фильтры */}
      <Card className="mb-6 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              {t('Nisha turi', 'Тип ниши')}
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
          <Field label={t("Boshlang'ich sarmoya", 'Вложения на старт')}>
            <Select
              value={capexFilter}
              onChange={(e) => setCapexFilter(e.target.value as CapexFilter)}
            >
              <option value="all">{t('Har qanday', 'Любые вложения')}</option>
              <option value="low">{tl(CAPEX_LABELS.low)}</option>
              <option value="mid">{tl(CAPEX_LABELS.mid)}</option>
              <option value="high">{tl(CAPEX_LABELS.high)}</option>
            </Select>
          </Field>
          <Field label={t('Saralash', 'Сортировка')}>
            <Select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)}>
              <option value="score">
                {t("Imkoniyat indeksi bo'yicha", 'По Индексу возможностей')}
              </option>
              <option value="money">{t("Mavjud bozor bo'yicha", 'По доступному рынку')}</option>
              <option value="preorders">
                {t("Oldindan buyurtmalar bo'yicha", 'По предзаказам')}
              </option>
            </Select>
          </Field>
          <div className="flex items-end">
            <label className="flex min-h-[44px] cursor-pointer select-none items-center gap-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={onlyPreorders}
                onChange={(e) => setOnlyPreorders(e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 accent-brand-600"
              />
              {t('faqat oldindan buyurtmasi borlar', 'Только с предзаказами')}
            </label>
          </div>
        </div>
      </Card>

      {/* Карточки ниш */}
      <div className="mb-3 text-sm text-slate-500">
        {t('Topilgan nishalar:', 'Найдено ниш:')}{' '}
        <span className="tnum font-semibold text-slate-700">{fmtNum(filtered.length)}</span>
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-10 w-10" />}
          title={t(
            "Tanlangan filtrlar bo'yicha nisha topilmadi",
            'По выбранным фильтрам ниш не найдено',
          )}
          description={t(
            "Qidiruv shartlarini kengaytiring — filtrlarni tozalab, butun reytingni ko'ring.",
            'Попробуйте расширить условия поиска — сбросьте фильтры и посмотрите весь рейтинг.',
          )}
          action={
            <Button variant="secondary" onClick={resetFilters}>
              {t('Filtrlarni tozalash', 'Сбросить фильтры')}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((row) => {
            const unit = categoryUnit(store, row.categoryId)
            return (
              <Card
                key={`${row.nicheType}-${row.categoryId}`}
                onClick={() => navigate(`/niche/${row.nicheType}/${row.categoryId}`)}
                className="flex flex-col p-4 sm:p-5"
              >
                <div className="flex items-start gap-3">
                  <ScoreRing score={row.score} size={56} />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold leading-snug text-slate-900">
                      {categoryName(store, row.categoryId)}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <NicheTypeBadge type={row.nicheType} />
                      <ConfidenceBadge level={row.confidence} />
                      {row.status === 'inProgress' && (
                        <Badge tone="amber">{tl(NICHE_STATUS_LABELS.inProgress)}</Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-slate-500">{t('Mavjud bozor', 'Доступный рынок')}</span>
                    <span className="tnum font-semibold text-slate-900">
                      {fmtMoney(row.availableMoney)}
                      {perMonth}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-slate-500">
                      {t('Chetdan keltirish', 'Завоз')}
                    </span>
                    <span className="tnum font-medium text-slate-700">
                      {fmtNum(row.gap)} {unit}
                      {perMonth}
                    </span>
                  </div>
                  {row.originTop.length > 0 && (
                    <div className="text-xs text-slate-500">
                      {t('Qayerdan keltiriladi:', 'Возят из:')} {row.originTop.join(', ')}
                    </div>
                  )}
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-slate-100 pt-3">
                  <Badge tone={row.preordersCount > 0 ? 'green' : 'slate'}>
                    <Handshake className="h-3.5 w-3.5" aria-hidden />
                    <span className="tnum">{fmtNum(row.preordersCount)}</span>{' '}
                    {t(
                      'oldindan buyurtma',
                      plural(row.preordersCount, 'предзаказ', 'предзаказа', 'предзаказов'),
                    )}
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Users className="h-3.5 w-3.5" aria-hidden />
                    <span className="tnum">{fmtNum(row.buyersCount)}</span>{' '}
                    {t(
                      'xaridor',
                      plural(row.buyersCount, 'покупатель', 'покупателя', 'покупателей'),
                    )}
                  </span>
                  {row.nicheType === 'b2b' && (row.concentration ?? 0) > 0.5 && (
                    <Badge tone="red">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                      {t('eng yirik xaridor', 'крупнейший покупатель')}{' '}
                      {fmtPct(row.concentration ?? 0)}
                    </Badge>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Остальные категории расчёта */}
      {restRows.length > 0 && (
        <div className="mt-8">
          <Button variant="secondary" onClick={() => setShowAll((v) => !v)}>
            {showAll ? (
              <ChevronUp className="h-4 w-4" aria-hidden />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden />
            )}
            {showAll
              ? t('Qolgan toifalarni yashirish', 'Скрыть остальные категории')
              : t(
                  `Barcha toifalarni ko'rsatish (${fmtNum(restRows.length)})`,
                  `Показать все категории (${fmtNum(restRows.length)})`,
                )}
          </Button>
          {showAll && (
            <Card className="mt-4 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-3 font-semibold">{t('Toifa', 'Категория')}</th>
                      <th className="px-4 py-3 font-semibold">{t('Turi', 'Тип')}</th>
                      <th className="px-4 py-3 text-right font-semibold">{t('Talab', 'Спрос')}</th>
                      <th className="px-4 py-3 text-right font-semibold">
                        {t('Mahalliy', 'Местное')}
                      </th>
                      <th className="px-4 py-3 text-right font-semibold">
                        {t('Chetdan keltirish', 'Завоз')}
                      </th>
                      <th className="px-4 py-3 font-semibold">{t('Holati', 'Статус')}</th>
                      <th className="px-4 py-3 font-semibold">
                        {t('Ishonchlilik', 'Достоверность')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {restRows.map((r) => (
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
                          {fmtNum(r.demand)} {categoryUnit(store, r.categoryId)}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-slate-700">
                          {fmtNum(r.supply)}
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-slate-700">
                          {fmtNum(r.gap)}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge tone={STATUS_TONES[r.status]}>
                            {tl(NICHE_STATUS_LABELS[r.status])}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5">
                          <ConfidenceBadge level={r.confidence} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

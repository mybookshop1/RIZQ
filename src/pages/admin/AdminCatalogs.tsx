// Platforma ma'lumotnomalari (toifalar, nuqta turlari, mahallalar) va nisha hisobi sozlamalari.
// Справочники платформы (категории, типы точек, махалли) и настройки расчёта ниш.

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Store,
} from 'lucide-react'
import AdminNav from '../../components/AdminNav'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
  type BadgeTone,
} from '../../components/ui'
import { useI18n, useStore } from '../../store/useStore'
import { CAPEX_LABELS, FACTOR_LABELS, UNIT_LABELS } from '../../lib/labels'
import { fmtNum } from '../../lib/calc'
import type { CalcSettings, CapexLevel, Unit } from '../../types'

const newId = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

const UNITS: Unit[] = [
  'dona',
  'kg',
  't',
  'l',
  'm',
  'm2',
  'm3',
  'qop',
  'list',
  'rulon',
  'komplekt',
  'xizmat',
]
const CAPEX_KEYS = Object.keys(CAPEX_LABELS) as CapexLevel[]

type FactorKey = 'M' | 'W' | 'C' | 'T' | 'E'
const FACTOR_KEYS: FactorKey[] = ['M', 'W', 'C', 'T', 'E']

const CAPEX_TONE: Record<CapexLevel, BadgeTone> = { low: 'green', mid: 'amber', high: 'red' }

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

const parseNum = (v: string): number | null => {
  if (v.trim() === '') return null
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

type Tab = 'categories' | 'outletTypes' | 'mahallas' | 'settings'

interface CategoryForm {
  name: string
  nameRu: string
  sectorId: string
  unit: Unit
  capexLevel: CapexLevel
  isRawMaterial: boolean
  isService: boolean
}

interface SettingsForm {
  thresholdMln: string
  purchaseCoef: string
  weights: Record<FactorKey, string>
  period: string
}

interface SettingsErrors {
  thresholdMln?: string
  purchaseCoef?: string
  period?: string
  weights: Partial<Record<FactorKey, string>>
}

const settingsToForm = (s: CalcSettings): SettingsForm => ({
  thresholdMln: String(s.nicheMoneyThreshold / 1e6),
  purchaseCoef: String(s.purchaseCoef),
  weights: {
    M: String(s.weights.M),
    W: String(s.weights.W),
    C: String(s.weights.C),
    T: String(s.weights.T),
    E: String(s.weights.E),
  },
  period: s.period,
})

export default function AdminCatalogs() {
  const activeDistrictId = useStore((s) => s.activeDistrictId)
  const { t, tl, lang } = useI18n()
  const sectors = useStore((s) => s.sectors)
  const categories = useStore((s) => s.categories)
  const outletTypes = useStore((s) => s.outletTypes)
  const mahallas = useStore((s) => s.mahallas)
  const outlets = useStore((s) => s.outlets)
  const producers = useStore((s) => s.producers)
  const settings = useStore((s) => s.settings)
  const addCategory = useStore((s) => s.addCategory)
  const updateCategory = useStore((s) => s.updateCategory)
  const addOutletType = useStore((s) => s.addOutletType)
  const addMahalla = useStore((s) => s.addMahalla)
  const updateSettings = useStore((s) => s.updateSettings)
  const resetDemo = useStore((s) => s.resetDemo)

  const [tab, setTab] = useState<Tab>('categories')

  /** Ma'lumotnoma nomi joriy tilda / Название справочника на текущем языке. */
  const localName = (item: { name: string; nameRu?: string }) =>
    lang === 'ru' ? (item.nameRu ?? item.name) : item.name

  // ── Категории: фильтры и модалка ────────────────────────────────────────────
  const [sectorFilter, setSectorFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [catModalOpen, setCatModalOpen] = useState(false)
  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [catForm, setCatForm] = useState<CategoryForm>({
    name: '',
    nameRu: '',
    sectorId: '',
    unit: 'dona',
    capexLevel: 'low',
    isRawMaterial: false,
    isService: false,
  })
  const [catNameError, setCatNameError] = useState<string | undefined>()

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase()
    return categories.filter(
      (c) =>
        (sectorFilter === 'all' || c.sectorId === sectorFilter) &&
        (q === '' || c.name.toLowerCase().includes(q)),
    )
  }, [categories, sectorFilter, search])

  const sectorName = (id: string) => {
    const s = sectors.find((x) => x.id === id)
    return s ? localName(s) : '—'
  }

  const openAddCategory = () => {
    setEditingCatId(null)
    setCatForm({
      name: '',
      nameRu: '',
      sectorId: sectors[0]?.id ?? '',
      unit: 'dona',
      capexLevel: 'low',
      isRawMaterial: false,
      isService: false,
    })
    setCatNameError(undefined)
    setCatModalOpen(true)
  }

  const openEditCategory = (id: string) => {
    const c = categories.find((x) => x.id === id)
    if (!c) return
    setEditingCatId(id)
    setCatForm({
      name: c.name,
      nameRu: c.nameRu ?? '',
      sectorId: c.sectorId,
      unit: c.unit,
      capexLevel: c.capexLevel,
      isRawMaterial: Boolean(c.isRawMaterial),
      isService: Boolean(c.isService),
    })
    setCatNameError(undefined)
    setCatModalOpen(true)
  }

  const submitCategory = () => {
    if (!catForm.name.trim()) {
      setCatNameError(t('Toifa nomini kiriting', 'Укажите название категории'))
      return
    }
    const nameLower = catForm.name.trim().toLowerCase()
    const duplicate = categories.some(
      (c) => c.id !== editingCatId && c.name.trim().toLowerCase() === nameLower,
    )
    if (duplicate) {
      setCatNameError(
        t(
          "Bunday nomli toifa allaqachon mavjud — o'shandan foydalaning, aks holda nisha hisobda ikkiga bo'linib ketadi",
          'Категория с таким названием уже есть — используйте её, иначе ниша раздвоится в расчёте',
        ),
      )
      return
    }
    const payload = {
      name: catForm.name.trim(),
      nameRu: catForm.nameRu.trim() || undefined,
      sectorId: catForm.sectorId,
      unit: catForm.unit,
      capexLevel: catForm.capexLevel,
      isRawMaterial: catForm.isRawMaterial,
      isService: catForm.isService,
    }
    if (editingCatId) {
      updateCategory({ id: editingCatId, ...payload })
    } else {
      addCategory({ id: newId('cat'), ...payload })
    }
    setCatModalOpen(false)
  }

  // ── Типы точек и махалли: простое добавление ────────────────────────────────
  const [newTypeName, setNewTypeName] = useState('')
  const [newTypeNameRu, setNewTypeNameRu] = useState('')
  const [typeError, setTypeError] = useState<string | undefined>()
  const [newMahallaName, setNewMahallaName] = useState('')
  const [newMahallaNameRu, setNewMahallaNameRu] = useState('')
  const [mahallaError, setMahallaError] = useState<string | undefined>()

  const submitType = () => {
    const name = newTypeName.trim()
    if (!name) {
      setTypeError(t('Tur nomini kiriting', 'Укажите название типа'))
      return
    }
    if (outletTypes.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
      setTypeError(
        t(
          "Bunday nuqta turi ma'lumotnomada allaqachon bor",
          'Такой тип точки уже есть в справочнике',
        ),
      )
      return
    }
    addOutletType({ id: newId('t'), name, nameRu: newTypeNameRu.trim() || undefined })
    setNewTypeName('')
    setNewTypeNameRu('')
    setTypeError(undefined)
  }

  const submitMahalla = () => {
    const name = newMahallaName.trim()
    if (!name) {
      setMahallaError(t('Mahalla nomini kiriting', 'Укажите название махалли'))
      return
    }
    if (mahallas.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
      setMahallaError(
        t(
          "Bunday mahalla ma'lumotnomada allaqachon bor",
          'Такая махалля уже есть в справочнике',
        ),
      )
      return
    }
    addMahalla({ districtId: activeDistrictId, id: newId('m'), name, nameRu: newMahallaNameRu.trim() || undefined })
    setNewMahallaName('')
    setNewMahallaNameRu('')
    setMahallaError(undefined)
  }

  // ── Настройки расчёта ───────────────────────────────────────────────────────
  const [settingsForm, setSettingsForm] = useState<SettingsForm>(() => settingsToForm(settings))
  const [settingsErrors, setSettingsErrors] = useState<SettingsErrors>({ weights: {} })
  const [saved, setSaved] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetDone, setResetDone] = useState(false)

  const patchSettingsForm = (patch: Partial<SettingsForm>) => {
    setSettingsForm((f) => ({ ...f, ...patch }))
    setSaved(false)
    setResetDone(false)
  }
  const patchWeight = (k: FactorKey, value: string) => {
    setSettingsForm((f) => ({ ...f, weights: { ...f.weights, [k]: value } }))
    setSaved(false)
    setResetDone(false)
  }

  const parsedWeights = FACTOR_KEYS.map((k) => parseNum(settingsForm.weights[k]))
  const weightSum = parsedWeights.every((n) => n !== null)
    ? (parsedWeights as number[]).reduce((a, b) => a + b, 0)
    : null
  const weightsOff = weightSum !== null && Math.abs(weightSum - 1) > 0.001

  const saveSettings = () => {
    const errs: SettingsErrors = { weights: {} }
    const threshold = parseNum(settingsForm.thresholdMln)
    if (threshold === null || threshold <= 0)
      errs.thresholdMln = t('Musbat son kiriting', 'Укажите положительное число')
    const coef = parseNum(settingsForm.purchaseCoef)
    if (coef === null || coef <= 0 || coef > 1)
      errs.purchaseCoef = t('0 dan 1 gacha son, masalan 0,82', 'Число от 0 до 1, например 0,82')
    const w: Partial<Record<FactorKey, number>> = {}
    for (const k of FACTOR_KEYS) {
      const n = parseNum(settingsForm.weights[k])
      if (n === null || n < 0 || n > 1) errs.weights[k] = t('0 dan 1 gacha son', 'Число от 0 до 1')
      else w[k] = n
    }
    if (!settingsForm.period.trim())
      errs.period = t('Davrni kiriting, masalan 2026-Q3', 'Укажите период, например 2026-Q3')

    const hasErrors =
      Boolean(errs.thresholdMln || errs.purchaseCoef || errs.period) ||
      Object.keys(errs.weights).length > 0
    setSettingsErrors(errs)
    if (hasErrors) return

    updateSettings({
      nicheMoneyThreshold: (threshold as number) * 1e6,
      purchaseCoef: coef as number,
      weights: { M: w.M!, W: w.W!, C: w.C!, T: w.T!, E: w.E! },
      period: settingsForm.period.trim(),
    })
    setSaved(true)
  }

  const confirmReset = () => {
    resetDemo()
    setSettingsForm(settingsToForm(useStore.getState().settings))
    setSettingsErrors({ weights: {} })
    setSaved(false)
    setResetOpen(false)
    setResetDone(true)
  }

  const outletCountByType = (typeId: string) =>
    outlets.filter((o) => o.outletTypeId === typeId).length

  return (
    <div>
      <AdminNav />
      <PageHeader
        title={t("Ma'lumotnomalar", 'Справочники')}
        subtitle={t(
          "Tovar va xom ashyo toifalari, nuqta turlari, mahallalar hamda nishalar reytingini hisoblash parametrlari.",
          'Категории товаров и сырья, типы точек, махалли и параметры расчёта рейтинга ниш.',
        )}
      />

      <div className="mb-5">
        <Segmented<Tab>
          options={[
            { value: 'categories', label: t('Toifalar', 'Категории') },
            { value: 'outletTypes', label: t('Nuqta turlari', 'Типы точек') },
            { value: 'mahallas', label: t('Mahallalar', 'Махалли') },
            { value: 'settings', label: t('Hisob sozlamalari', 'Настройки расчёта') },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {/* ══ Категории ══ */}
      {tab === 'categories' && (
        <section>
          <div className="mb-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-[220px_1fr_auto]">
            <Field label={t('Soha', 'Сектор')}>
              <Select value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
                <option value="all">{t('Barcha sohalar', 'Все секторы')}</option>
                {sectors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {localName(s)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('Qidiruv', 'Поиск')}>
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Toifa nomi', 'Название категории')}
              />
            </Field>
            <Button onClick={openAddCategory}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("Toifa qo'shish", 'Добавить категорию')}
            </Button>
          </div>

          {filteredCategories.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-10 w-10" />}
              title={t('Toifalar topilmadi', 'Категории не найдены')}
              description={t(
                "Filtrlarni o'zgartiring yoki ma'lumotnomaga yangi toifa qo'shing.",
                'Измените фильтры или добавьте новую категорию в справочник.',
              )}
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSectorFilter('all')
                    setSearch('')
                  }}
                >
                  {t('Filtrlarni tozalash', 'Сбросить фильтры')}
                </Button>
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-3 font-medium">{t('Nomi', 'Название')}</th>
                      <th className="px-4 py-3 font-medium">{t('Soha', 'Сектор')}</th>
                      <th className="px-4 py-3 font-medium">{t('Birlik', 'Ед. изм.')}</th>
                      <th className="px-4 py-3 font-medium">{t('Sarmoya', 'Вложения')}</th>
                      <th className="px-4 py-3 font-medium">{t('Belgilar', 'Признаки')}</th>
                      <th className="px-4 py-3 text-right font-medium">
                        {t('Amallar', 'Действия')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCategories.map((c) => (
                      <tr key={c.id} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-2.5 font-medium text-slate-900">{localName(c)}</td>
                        <td className="px-4 py-2.5 text-slate-600">{sectorName(c.sectorId)}</td>
                        <td className="px-4 py-2.5 text-slate-600">{tl(UNIT_LABELS[c.unit])}</td>
                        <td className="px-4 py-2.5">
                          <Badge tone={CAPEX_TONE[c.capexLevel]}>
                            {tl(CAPEX_LABELS[c.capexLevel])}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {c.isRawMaterial && (
                              <Badge tone="violet">{t('xom ashyo', 'сырьё')}</Badge>
                            )}
                            {c.isService && <Badge tone="slate">{t('xizmat', 'услуга')}</Badge>}
                            {!c.isRawMaterial && !c.isService && (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditCategory(c.id)}
                            aria-label={t(
                              `«${localName(c)}» toifasini tahrirlash`,
                              `Редактировать категорию «${localName(c)}»`,
                            )}
                          >
                            <Pencil className="h-4 w-4" aria-hidden />
                            {t("O'zgartirish", 'Изменить')}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </section>
      )}

      {/* ══ Типы точек ══ */}
      {tab === 'outletTypes' && (
        <section className="grid gap-3">
          {outletTypes.map((ot) => {
            const n = outletCountByType(ot.id)
            return (
              <Card
                key={ot.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="flex items-center gap-2.5 font-medium text-slate-900">
                  <Store className="h-4 w-4 text-slate-400" aria-hidden />
                  {localName(ot)}
                </div>
                <span className="text-sm text-slate-500 tnum">
                  {t(
                    `reyestrda ${fmtNum(n)} ta nuqta`,
                    `${fmtNum(n)} ${plural(n, 'точка', 'точки', 'точек')} в реестре`,
                  )}
                </span>
              </Card>
            )
          })}
          <Card className="p-4">
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Field
                label={t("Yangi tur nomi (o'zbekcha)", 'Название нового типа (узб.)')}
                required
                error={typeError}
              >
                <Input
                  value={newTypeName}
                  onChange={(e) => {
                    setNewTypeName(e.target.value)
                    if (typeError) setTypeError(undefined)
                  }}
                  placeholder={t(
                    'Masalan: Qurilish materiallari bozori',
                    'Например: Qurilish materiallari bozori',
                  )}
                  invalid={Boolean(typeError)}
                  required
                />
              </Field>
              <Field label={t('Nomi (ruscha)', 'Название (рус.)')}>
                <Input
                  value={newTypeNameRu}
                  onChange={(e) => setNewTypeNameRu(e.target.value)}
                  placeholder={t(
                    'Masalan: Рынок стройматериалов',
                    'Например: Рынок стройматериалов',
                  )}
                />
              </Field>
              <Button onClick={submitType} className={typeError ? 'sm:mb-6' : undefined}>
                <Plus className="h-4 w-4" aria-hidden />
                {t("Qo'shish", 'Добавить')}
              </Button>
            </div>
          </Card>
        </section>
      )}

      {/* ══ Махалли ══ */}
      {tab === 'mahallas' && (
        <section className="grid gap-3">
          {mahallas.map((m) => {
            const points = outlets.filter((o) => o.mahallaId === m.id).length
            const prods = producers.filter((p) => p.mahallaId === m.id).length
            return (
              <Card
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="flex items-center gap-2.5 font-medium text-slate-900">
                  <MapPin className="h-4 w-4 text-slate-400" aria-hidden />
                  {localName(m)}
                </div>
                <span className="text-sm text-slate-500 tnum">
                  {t(
                    `${fmtNum(points)} ta nuqta · ${fmtNum(prods)} ta ishlab chiqaruvchi`,
                    `${fmtNum(points)} ${plural(points, 'точка', 'точки', 'точек')} · ${fmtNum(prods)} ${plural(prods, 'производитель', 'производителя', 'производителей')}`,
                  )}
                </span>
              </Card>
            )
          })}
          <Card className="p-4">
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Field
                label={t("Yangi mahalla nomi (o'zbekcha)", 'Название новой махалли (узб.)')}
                required
                error={mahallaError}
              >
                <Input
                  value={newMahallaName}
                  onChange={(e) => {
                    setNewMahallaName(e.target.value)
                    if (mahallaError) setMahallaError(undefined)
                  }}
                  placeholder={t('Masalan: Yangi hayot', 'Например: Yangi hayot')}
                  invalid={Boolean(mahallaError)}
                  required
                />
              </Field>
              <Field label={t('Nomi (ruscha)', 'Название (рус.)')}>
                <Input
                  value={newMahallaNameRu}
                  onChange={(e) => setNewMahallaNameRu(e.target.value)}
                  placeholder={t('Masalan: Янги хаёт', 'Например: Янги хаёт')}
                />
              </Field>
              <Button onClick={submitMahalla} className={mahallaError ? 'sm:mb-6' : undefined}>
                <Plus className="h-4 w-4" aria-hidden />
                {t("Qo'shish", 'Добавить')}
              </Button>
            </div>
          </Card>
        </section>
      )}

      {/* ══ Настройки расчёта ══ */}
      {tab === 'settings' && (
        <section className="grid gap-5">
          {saved && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
              <span>
                {t(
                  "Sozlamalar saqlandi. O'zgarishlar keyingi qayta hisoblashda qo'llanadi — uni «Tekshiruv navbati» sahifasida ishga tushiring.",
                  'Настройки сохранены. Изменения применятся при следующем пересчёте ниш — запустите его на странице «Очередь проверки».',
                )}
              </span>
            </div>
          )}
          {resetDone && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
              <span>
                {t(
                  "Barcha ma'lumotlar demo holatiga qaytarildi.",
                  'Все данные сброшены к демо-версии.',
                )}
              </span>
            </div>
          )}

          <Card className="p-4 sm:p-5">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              {t('Chegaralar va koeffitsientlar', 'Пороги и коэффициенты')}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label={t(
                  "Nisha ahamiyatlilik chegarasi, mln so'm/oy",
                  'Порог значимости ниши, млн сум/мес',
                )}
                required
                hint={t(
                  "Chetdan keltirish hajmi chegaradan kam bo'lgan nishalar reytingga tushmaydi",
                  'Ниши с завозом меньше порога не попадают в рейтинг',
                )}
                error={settingsErrors.thresholdMln}
              >
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={settingsForm.thresholdMln}
                  onChange={(e) => patchSettingsForm({ thresholdMln: e.target.value })}
                  invalid={Boolean(settingsErrors.thresholdMln)}
                  className="tnum"
                  required
                />
              </Field>
              <Field
                label={t('Chakana → xarid koeffitsienti', 'Коэффициент розница → закупка')}
                required
                hint={t(
                  'Chakana narx × koeffitsient = taxminiy xarid narxi',
                  'Розничная цена × коэффициент = оценка закупочной цены',
                )}
                error={settingsErrors.purchaseCoef}
              >
                <Input
                  type="number"
                  min={0}
                  max={1}
                  step={0.01}
                  value={settingsForm.purchaseCoef}
                  onChange={(e) => patchSettingsForm({ purchaseCoef: e.target.value })}
                  invalid={Boolean(settingsErrors.purchaseCoef)}
                  className="tnum"
                  required
                />
              </Field>
              <Field
                label={t('Davr', 'Период')}
                required
                hint={t('Masalan: 2026-Q3', 'Например: 2026-Q3')}
                error={settingsErrors.period}
              >
                <Input
                  value={settingsForm.period}
                  onChange={(e) => patchSettingsForm({ period: e.target.value })}
                  invalid={Boolean(settingsErrors.period)}
                  className="tnum"
                  required
                />
              </Field>
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="mb-1 text-base font-semibold text-slate-900">
              {t("Imkoniyat indeksi og'irliklari", 'Веса Индекса возможностей')}
            </h2>
            <p className="mb-4 text-sm text-slate-500">
              {t(
                "Beshta og'irlik yig'indisi 1 ga teng bo'lishi kerak — aks holda Indeks siljib ketadi.",
                'Сумма пяти весов должна равняться 1 — иначе Индекс будет смещён.',
              )}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {FACTOR_KEYS.map((k) => (
                <Field
                  key={k}
                  label={`${tl(FACTOR_LABELS[k])} (${k})`}
                  required
                  error={settingsErrors.weights[k]}
                >
                  <Input
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settingsForm.weights[k]}
                    onChange={(e) => patchWeight(k, e.target.value)}
                    invalid={Boolean(settingsErrors.weights[k])}
                    className="tnum"
                    required
                  />
                </Field>
              ))}
            </div>
            <div className="mt-4 text-sm text-slate-600">
              {t("Og'irliklarning joriy yig'indisi:", 'Текущая сумма весов:')}{' '}
              <span className="font-semibold text-slate-900 tnum">
                {weightSum === null ? '—' : fmtNum(weightSum, 2)}
              </span>
            </div>
            {weightsOff && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  {t("Og'irliklar yig'indisi 1 ga teng emas — hozir", 'Сумма весов равна')}{' '}
                  <span className="tnum">{fmtNum(weightSum ?? 0, 2)}</span>
                  {t(
                    ", qiymatlarni to'g'rilang.",
                    ', а должна быть 1 — скорректируйте значения.',
                  )}
                </span>
              </div>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button onClick={saveSettings}>{t('Saqlash', 'Сохранить')}</Button>
              <span className="text-xs text-slate-500">
                {t(
                  "O'zgarishlar keyingi qayta hisoblashda qo'llanadi",
                  'Изменения применятся при следующем пересчёте',
                )}
              </span>
            </div>
          </Card>

          <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 sm:p-5">
            <h2 className="text-base font-semibold text-red-800">
              {t('Xavfli hudud', 'Опасная зона')}
            </h2>
            <p className="mt-1 mb-4 max-w-2xl text-sm text-red-700">
              {t(
                "To'liq qaytarish pilotning demo ma'lumotlarini tiklaydi: reyestr, so'rovnomalar, arizalar va sozlamalar. Amalni ortga qaytarib bo'lmaydi.",
                'Полный сброс вернёт демо-данные пилота: реестр, анкеты, заявки и настройки. Действие необратимо.',
              )}
            </p>
            <Button variant="danger" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-4 w-4" aria-hidden />
              {t(
                "Barcha ma'lumotlarni demo holatiga qaytarish",
                'Сбросить все данные к демо',
              )}
            </Button>
          </div>
        </section>
      )}

      {/* ── Модалка категории ── */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={
          editingCatId
            ? t('Toifani tahrirlash', 'Редактирование категории')
            : t('Yangi toifa', 'Новая категория')
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setCatModalOpen(false)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button onClick={submitCategory}>
              {editingCatId ? t('Saqlash', 'Сохранить') : t("Qo'shish", 'Добавить')}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <Field
            label={t("Nomi (o'zbekcha)", 'Название (узб.)')}
            required
            error={catNameError}
          >
            <Input
              value={catForm.name}
              onChange={(e) => {
                setCatForm({ ...catForm, name: e.target.value })
                if (catNameError) setCatNameError(undefined)
              }}
              placeholder={t(
                'Masalan: Sement M400 (50 kg qop)',
                'Например: Sement M400 (50 kg qop)',
              )}
              invalid={Boolean(catNameError)}
              required
            />
          </Field>
          <Field label={t('Nomi (ruscha)', 'Название (рус.)')}>
            <Input
              value={catForm.nameRu}
              onChange={(e) => setCatForm({ ...catForm, nameRu: e.target.value })}
              placeholder={t(
                'Masalan: Цемент М400 (мешок 50 кг)',
                'Например: Цемент М400 (мешок 50 кг)',
              )}
            />
          </Field>
          <Field label={t('Soha', 'Сектор')} required>
            <Select
              value={catForm.sectorId}
              onChange={(e) => setCatForm({ ...catForm, sectorId: e.target.value })}
              required
            >
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {localName(s)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t("O'lchov birligi", 'Единица измерения')} required>
              <Select
                value={catForm.unit}
                onChange={(e) => setCatForm({ ...catForm, unit: e.target.value as Unit })}
                required
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {tl(UNIT_LABELS[u])}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('Sarmoya darajasi', 'Уровень вложений')} required>
              <Select
                value={catForm.capexLevel}
                onChange={(e) =>
                  setCatForm({ ...catForm, capexLevel: e.target.value as CapexLevel })
                }
                required
              >
                {CAPEX_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {tl(CAPEX_LABELS[k])}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-1">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 shrink-0 rounded border-slate-300 accent-violet-600"
                checked={catForm.isRawMaterial}
                onChange={(e) => setCatForm({ ...catForm, isRawMaterial: e.target.checked })}
              />
              <span>
                {t(
                  'Xom ashyo / butlovchilar — B2B hisobida qatnashadi',
                  'Сырьё / комплектующие — участвует в B2B-расчёте',
                )}
              </span>
            </label>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 shrink-0 rounded border-slate-300 accent-violet-600"
                checked={catForm.isService}
                onChange={(e) => setCatForm({ ...catForm, isService: e.target.checked })}
              />
              <span>{t('Xizmat (tovar emas)', 'Услуга (не товар)')}</span>
            </label>
          </div>
        </div>
      </Modal>

      {/* ── Модалка подтверждения сброса ── */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={t(
          "Barcha ma'lumotlar demo holatiga qaytarilsinmi?",
          'Сбросить все данные к демо?',
        )}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button variant="danger" onClick={confirmReset}>
              <RotateCcw className="h-4 w-4" aria-hidden />
              {t('Qaytarish', 'Сбросить')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          {t(
            "Kiritilgan barcha so'rovnomalar va o'zgarishlar butunlay o'chiriladi: nuqtalar va ishlab chiqaruvchilar reyestri, so'rovnomalar, yoshlar arizalari, ma'lumotnomalar hamda hisob sozlamalari demo ma'lumotlariga qaytadi.",
            'Все введённые анкеты и изменения будут удалены безвозвратно: реестр точек и производителей, анкеты, заявки молодёжи, справочники и настройки расчёта вернутся к демо-данным.',
          )}
        </p>
      </Modal>
    </div>
  )
}

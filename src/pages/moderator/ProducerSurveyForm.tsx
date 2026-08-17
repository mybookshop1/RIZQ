// Ishlab chiqaruvchi ro'yxati — 4 bosqichli usta (/moderator/survey/producer/:surveyId).
// Перепись производителя — мастер из 4 шагов (/moderator/survey/producer/:surveyId).
// Asosiy tamoyil: «nima ishlab chiqariladi VA NIMADAN» (mahsulot + xom ashyo → B2B nishalar).
// Главный принцип: фиксируем «что производят И ИЗ ЧЕГО» (продукция + сырьё → B2B-ниши).

import { useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Factory,
  Package,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react'
import {
  categoryName,
  mahallaName,
  sectorName,
  useCurrentUser,
  useI18n,
  useStore,
} from '../../store/useStore'
import { fmtMoney, fmtNum, fmtPct } from '../../lib/calc'
import type { LocalizedText } from '../../lib/i18n'
import {
  PRODUCER_PROBLEM_OPTIONS,
  READINESS_LABELS,
  REGISTRY_SOURCE_LABELS,
  REGISTRY_STATUS_LABELS,
  SOURCE_TYPE_LABELS,
  SUPPLY_PROBLEM_OPTIONS,
  SURVEY_STATUS_LABELS,
  UNIT_LABELS,
  problemLabel,
  unitLabel,
} from '../../lib/labels'
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
} from '../../components/ui'
import type {
  InputLine,
  ProducerLine,
  ProducerSurvey,
  Readiness,
  RegistryStatus,
  SourceType,
  SupplySource,
  SurveyStatus,
  Unit,
} from '../../types'

const genId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

const STATUS_TONE: Record<SurveyStatus, BadgeTone> = {
  draft: 'slate',
  submitted: 'blue',
  returned: 'red',
  verified: 'green',
}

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

const FREE_CATEGORY = '__free__'

// ─── Индикатор шагов ─────────────────────────────────────────────────────────

function Steps({
  labels,
  current,
  onSelect,
}: {
  labels: string[]
  current: number
  onSelect: (i: number) => void
}) {
  const { t } = useI18n()
  return (
    <ol className="mb-6 flex items-start" aria-label={t("So'rovnoma bosqichlari", 'Шаги анкеты')}>
      {labels.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'active' : 'todo'
        return (
          <li key={label} className="flex flex-1 items-start last:flex-none">
            <button
              type="button"
              onClick={() => onSelect(i)}
              aria-current={state === 'active' ? 'step' : undefined}
              className="flex min-w-0 cursor-pointer flex-col items-center gap-1"
            >
              <span
                className={
                  'flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition-colors ' +
                  (state === 'done'
                    ? 'bg-emerald-500 text-white'
                    : state === 'active'
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-200 text-slate-500')
                }
              >
                {state === 'done' ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
              </span>
              <span
                className={
                  'text-xs font-medium ' + (state === 'active' ? 'text-brand-700' : 'text-slate-500')
                }
              >
                {label}
              </span>
            </button>
            {i < labels.length - 1 && (
              <span
                aria-hidden
                className={'mx-1.5 mt-[17px] h-0.5 flex-1 rounded ' + (i < current ? 'bg-emerald-500' : 'bg-slate-200')}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}

// ─── Чип-переключатель ───────────────────────────────────────────────────────

function Chip({
  active,
  onClick,
  disabled,
  children,
}: {
  active: boolean
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={
        'min-h-[44px] cursor-pointer rounded-full border px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ' +
        (active
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-slate-300 bg-white text-slate-600 hover:border-brand-400')
      }
    >
      {children}
    </button>
  )
}

// ─── Формы строк ─────────────────────────────────────────────────────────────

interface ProductFormState {
  categoryId: string
  actual: string
  capacity: string
  sharePct: string
  sellsTo: string
}

const emptyProductForm: ProductFormState = {
  categoryId: '',
  actual: '',
  capacity: '',
  sharePct: '',
  sellsTo: '',
}

function productToForm(line: ProducerLine): ProductFormState {
  return {
    categoryId: line.categoryId,
    actual: String(line.actualOutput),
    capacity: String(line.maxCapacity),
    sharePct: String(Math.round(line.inDistrictShare * 100)),
    sellsTo: line.sellsTo ?? '',
  }
}

interface InputFormState {
  categoryId: string // id категории, FREE_CATEGORY или ''
  freeName: string
  unit: Unit
  volume: string
  price: string
  sourceType: SourceType
  origin: string
  problems: string[]
  readiness: Readiness | ''
  desiredVolume: string
  consent: boolean
}

const emptyInputForm: InputFormState = {
  categoryId: '',
  freeName: '',
  unit: 'dona',
  volume: '',
  price: '',
  sourceType: 'otherDistrict',
  origin: '',
  problems: [],
  readiness: '',
  desiredVolume: '',
  consent: false,
}

function inputToForm(line: InputLine): InputFormState {
  const source = line.sources[0]
  return {
    categoryId: line.categoryId ?? FREE_CATEGORY,
    freeName: line.freeName ?? '',
    unit: line.unit,
    volume: String(line.monthlyVolume),
    price: line.approxPrice != null ? String(line.approxPrice) : '',
    sourceType: source?.type ?? 'otherDistrict',
    origin: source?.origin ?? '',
    problems: [...line.supplyProblems],
    readiness: line.wantLocalSupplier,
    desiredVolume: line.desiredLocalVolume != null ? String(line.desiredLocalVolume) : '',
    consent: line.consentShareContact,
  }
}

const STEP_LABELS: LocalizedText[] = [
  { uz: 'Ishlab chiqaruvchi', ru: 'Производитель' },
  { uz: 'Mahsulot', ru: 'Продукция' },
  { uz: 'Xom ashyo', ru: 'Сырьё' },
  { uz: 'Yakun', ru: 'Итог' },
]

// ─── Страница ────────────────────────────────────────────────────────────────

export default function ProducerSurveyForm() {
  const { surveyId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const user = useCurrentUser()
  const { t, tl, lang } = useI18n()

  const producers = useStore((s) => s.producers)
  const categories = useStore((s) => s.categories)
  const sectors = useStore((s) => s.sectors)
  const mahallas = useStore((s) => s.mahallas)
  const period = useStore((s) => s.settings.period)
  const storedSurveys = useStore((s) => s.producerSurveys)
  const saveProducerSurvey = useStore((s) => s.saveProducerSurvey)
  const updateProducer = useStore((s) => s.updateProducer)

  const [survey, setSurvey] = useState<ProducerSurvey | null>(() => {
    if (surveyId === 'new') {
      const producerId = searchParams.get('producer')
      if (!producerId) return null
      // не плодим дубликаты: продолжаем существующий черновик этого производителя за период
      const draft = storedSurveys.find(
        (s) =>
          s.producerId === producerId &&
          s.period === period &&
          (s.status === 'draft' || s.status === 'returned'),
      )
      if (draft) return { ...draft, lines: [...draft.lines], inputs: [...draft.inputs] }
      return {
        id: genId('ps'),
        producerId,
        moderatorId: user?.id ?? '',
        period,
        status: 'draft',
        createdAt: new Date().toISOString().slice(0, 10),
        lines: [],
        inputs: [],
      }
    }
    const existing = storedSurveys.find((s) => s.id === surveyId)
    return existing ? { ...existing, lines: [...existing.lines], inputs: [...existing.inputs] } : null
  })

  const [step, setStep] = useState(0)
  const [pendingProducerStatus, setPendingProducerStatus] = useState<RegistryStatus | null>(null)

  const [productModalOpen, setProductModalOpen] = useState(false)
  const [editingProductId, setEditingProductId] = useState<string | null>(null)
  const [productForm, setProductForm] = useState<ProductFormState>(emptyProductForm)
  const [productErrors, setProductErrors] = useState<Record<string, string>>({})

  const [inputModalOpen, setInputModalOpen] = useState(false)
  const [editingInputId, setEditingInputId] = useState<string | null>(null)
  const [inputForm, setInputForm] = useState<InputFormState>(emptyInputForm)
  const [inputErrors, setInputErrors] = useState<Record<string, string>>({})

  const producer = producers.find((p) => p.id === survey?.producerId)

  if (!survey || !producer) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          title={t("So'rovnoma topilmadi", 'Анкета не найдена')}
          description={t(
            "Ehtimol, u o'chirilgan yoki havola eskirgan.",
            'Возможно, она была удалена или ссылка устарела.',
          )}
          action={
            <Button onClick={() => navigate('/moderator')}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t("So'rovnomalar ro'yxatiga", 'К списку анкет')}
            </Button>
          }
        />
      </div>
    )
  }

  /** Soha nomi joriy tilda / Отрасль на текущем языке. */
  const industryText = lang === 'ru' ? (producer.industryRu ?? producer.industry) : producer.industry

  const readOnly = survey.status === 'submitted' || survey.status === 'verified'

  const persist = (next: ProducerSurvey, status: SurveyStatus = 'draft') => {
    const saved = { ...next, status }
    setSurvey(saved)
    saveProducerSurvey(saved)
    // статус производителя применяется к реестру только вместе с сохранением анкеты
    if (pendingProducerStatus && pendingProducerStatus !== producer.status) {
      updateProducer({ ...producer, status: pendingProducerStatus })
    }
  }

  const leaveToList = () => {
    if (!readOnly) persist(survey)
    navigate('/moderator')
  }

  const goToStep = (n: number) => {
    if (!readOnly) persist(survey)
    setStep(Math.max(0, Math.min(STEP_LABELS.length - 1, n)))
  }

  const finish = (status: SurveyStatus) => {
    persist(survey, status)
    navigate('/moderator')
  }

  // ── Продукция ──────────────────────────────────────────────────────────────
  const openNewProduct = () => {
    setEditingProductId(null)
    setProductForm(emptyProductForm)
    setProductErrors({})
    setProductModalOpen(true)
  }

  const openEditProduct = (line: ProducerLine) => {
    setEditingProductId(line.id)
    setProductForm(productToForm(line))
    setProductErrors({})
    setProductModalOpen(true)
  }

  const removeProduct = (id: string) => {
    persist({ ...survey, lines: survey.lines.filter((l) => l.id !== id) })
  }

  const saveProduct = () => {
    const errs: Record<string, string> = {}
    const category = categories.find((c) => c.id === productForm.categoryId)
    if (!category) errs.categoryId = t('Toifani tanlang', 'Выберите категорию')
    const actual = Number(productForm.actual)
    if (productForm.actual.trim() === '' || !isFinite(actual) || actual < 0)
      errs.actual = t('Haqiqiy ishlab chiqarish hajmini kiriting', 'Укажите фактический выпуск')
    const capacity = Number(productForm.capacity)
    if (productForm.capacity.trim() === '' || !isFinite(capacity) || capacity <= 0)
      errs.capacity = t('Maksimal quvvatni kiriting', 'Укажите максимальную мощность')
    else if (isFinite(actual) && capacity < actual)
      errs.capacity = t(
        "Quvvat ishlab chiqarishdan kam bo'lmasligi kerak",
        'Мощность не может быть меньше фактического выпуска',
      )
    const sharePct = productForm.sharePct.trim() === '' ? 0 : Number(productForm.sharePct)
    if (!isFinite(sharePct) || sharePct < 0 || sharePct > 100)
      errs.sharePct = t('0 dan 100 gacha raqam kiriting', 'Введите число от 0 до 100')
    setProductErrors(errs)
    if (Object.keys(errs).length > 0 || !category) return

    const line: ProducerLine = {
      id: editingProductId ?? genId('pl'),
      categoryId: category.id,
      actualOutput: actual,
      maxCapacity: capacity,
      unit: category.unit,
      inDistrictShare: sharePct / 100,
      sellsTo: productForm.sellsTo.trim() || undefined,
    }
    const lines = editingProductId
      ? survey.lines.map((l) => (l.id === editingProductId ? line : l))
      : [...survey.lines, line]
    persist({ ...survey, lines })
    setProductModalOpen(false)
  }

  // ── Сырьё ──────────────────────────────────────────────────────────────────
  const openNewInput = () => {
    setEditingInputId(null)
    setInputForm(emptyInputForm)
    setInputErrors({})
    setInputModalOpen(true)
  }

  const openEditInput = (line: InputLine) => {
    setEditingInputId(line.id)
    setInputForm(inputToForm(line))
    setInputErrors({})
    setInputModalOpen(true)
  }

  const removeInput = (id: string) => {
    persist({ ...survey, inputs: survey.inputs.filter((l) => l.id !== id) })
  }

  const saveInput = () => {
    const errs: Record<string, string> = {}
    const isFree = inputForm.categoryId === FREE_CATEGORY
    const category = isFree ? undefined : categories.find((c) => c.id === inputForm.categoryId)
    if (!inputForm.categoryId) errs.categoryId = t('Xom ashyo toifasini tanlang', 'Выберите категорию сырья')
    else if (!isFree && !category)
      errs.categoryId = t('Xom ashyo toifasini tanlang', 'Выберите категорию сырья')
    if (isFree && !inputForm.freeName.trim())
      errs.freeName = t('Xom ashyo nomini kiriting', 'Укажите название сырья')
    const volume = Number(inputForm.volume)
    if (inputForm.volume.trim() === '' || !isFinite(volume) || volume <= 0)
      errs.volume = t('Noldan katta hajmni kiriting', 'Укажите объём больше нуля')
    const hasPrice = inputForm.price.trim() !== ''
    const price = Number(inputForm.price)
    if (hasPrice && (!isFinite(price) || price <= 0))
      errs.price = t("To'g'ri narxni kiriting", 'Укажите корректную цену')
    const readiness = inputForm.readiness
    if (!readiness) errs.readiness = t('Javobni tanlang', 'Выберите ответ')
    if (readiness && readiness !== 'no' && inputForm.desiredVolume.trim() !== '') {
      const d = Number(inputForm.desiredVolume)
      if (!isFinite(d) || d <= 0)
        errs.desiredVolume = t(
          "Noldan katta raqam kiriting yoki maydonni bo'sh qoldiring",
          'Введите число больше нуля или оставьте поле пустым',
        )
    }
    setInputErrors(errs)
    if (Object.keys(errs).length > 0 || !readiness) return

    const sources: SupplySource[] = [
      {
        type: inputForm.sourceType,
        share: 1,
        origin: inputForm.sourceType === 'local' ? undefined : inputForm.origin.trim() || undefined,
      },
    ]
    const desired =
      readiness !== 'no' && inputForm.desiredVolume.trim() !== '' ? Number(inputForm.desiredVolume) : NaN
    const line: InputLine = {
      id: editingInputId ?? genId('pi'),
      categoryId: isFree ? undefined : category?.id,
      freeName: isFree ? inputForm.freeName.trim() : undefined,
      monthlyVolume: volume,
      unit: isFree ? inputForm.unit : (category?.unit ?? inputForm.unit),
      approxPrice: hasPrice ? price : undefined,
      sources,
      supplyProblems: [...inputForm.problems],
      wantLocalSupplier: readiness,
      desiredLocalVolume: isFinite(desired) && desired > 0 ? desired : undefined,
      consentShareContact: inputForm.consent,
    }
    const inputs = editingInputId
      ? survey.inputs.map((l) => (l.id === editingInputId ? line : l))
      : [...survey.inputs, line]
    persist({ ...survey, inputs })
    setInputModalOpen(false)
  }

  const toggleInputProblem = (p: string) =>
    setInputForm((f) => ({
      ...f,
      problems: f.problems.includes(p) ? f.problems.filter((x) => x !== p) : [...f.problems, p],
    }))

  const toggleSurveyProblem = (p: string) => {
    const current = survey.problems ?? []
    setSurvey({
      ...survey,
      problems: current.includes(p) ? current.filter((x) => x !== p) : [...current, p],
    })
  }

  // ── Производные данные ─────────────────────────────────────────────────────
  const allGroups = sectors
    .map((sec) => ({ sector: sec, cats: categories.filter((c) => c.sectorId === sec.id) }))
    .filter((g) => g.cats.length > 0)
  const rawCategories = categories.filter((c) => c.isRawMaterial === true)

  const productCategory = categories.find((c) => c.id === productForm.categoryId)
  const inputCategory =
    inputForm.categoryId === FREE_CATEGORY
      ? undefined
      : categories.find((c) => c.id === inputForm.categoryId)
  const inputUnit = inputCategory?.unit ?? inputForm.unit

  const statusOptions: RegistryStatus[] = (['active', 'refused', 'closed'] as RegistryStatus[]).includes(
    producer.status,
  )
    ? ['active', 'refused', 'closed']
    : [producer.status, 'active', 'refused', 'closed']

  const inputName = (line: InputLine) =>
    line.categoryId ? categoryName({ categories }, line.categoryId) : (line.freeName ?? '—')

  const preordersCount = survey.inputs.filter(
    (l) => l.consentShareContact && l.wantLocalSupplier !== 'no',
  ).length

  const needInputsWarning = survey.lines.length > 0 && survey.inputs.length === 0

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={t("Ishlab chiqaruvchi ro'yxati", 'Перепись производителя')}
        subtitle={`${producer.name} · ${t(`davr ${survey.period}`, `период ${survey.period}`)}`}
        actions={
          <>
            <Badge tone={STATUS_TONE[survey.status]}>{tl(SURVEY_STATUS_LABELS[survey.status])}</Badge>
            <Button variant="ghost" size="sm" onClick={leaveToList}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t("Ro'yxatga", 'К списку')}
            </Button>
          </>
        }
      />

      {readOnly && (
        <div className="mb-4 rounded-lg border border-brand-100 bg-brand-50 px-3 py-2.5 text-sm text-brand-700">
          {survey.status === 'verified'
            ? t(
                "So'rovnoma tekshirilgan — faqat ko'rish mumkin.",
                'Анкета проверена — доступен только просмотр.',
              )
            : t(
                "So'rovnoma tekshiruvga yuborilgan — faqat ko'rish mumkin.",
                'Анкета отправлена на проверку — доступен только просмотр.',
              )}
        </div>
      )}
      {!readOnly && survey.returnComment && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            <span className="font-medium">
              {t('Qayta ishlashga qaytarilgan: ', 'Возвращена на доработку: ')}
            </span>
            {survey.returnComment}
          </div>
        </div>
      )}

      <Steps labels={STEP_LABELS.map((s) => tl(s))} current={step} onSelect={goToStep} />

      {/* ── Шаг 1: Производитель ── */}
      {step === 0 && (
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900">{producer.name}</div>
                <div className="mt-0.5 text-sm text-slate-500">
                  {[industryText, mahallaName({ mahallas }, producer.mahallaId)]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
              <Badge tone={producer.source === 'field' ? 'violet' : 'slate'}>
                {tl(REGISTRY_SOURCE_LABELS[producer.source])}
              </Badge>
            </div>
          </Card>
          <div className="max-w-sm">
            <Field
              label={t('Ishlab chiqaruvchi holati', 'Статус производителя')}
              hint={(() => {
                const st = pendingProducerStatus ?? producer.status
                return st === 'refused' || st === 'closed'
                  ? t(
                      "So'rovnomani to'ldirmasa ham bo'ladi — uni bo'sh satrlar bilan yuboring. Holat so'rovnoma saqlanganda reyestrga yoziladi.",
                      'Анкету можно не заполнять — отправьте её с пустыми строками. Статус запишется в реестр при сохранении анкеты.',
                    )
                  : t(
                      "So'rovnoma saqlanganda reyestrga yoziladi.",
                      'Применится к реестру при сохранении анкеты.',
                    )
              })()}
            >
              <Select
                value={pendingProducerStatus ?? producer.status}
                disabled={readOnly}
                onChange={(e) => setPendingProducerStatus(e.target.value as RegistryStatus)}
              >
                {statusOptions.map((st) => (
                  <option key={st} value={st}>
                    {tl(REGISTRY_STATUS_LABELS[st])}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      )}

      {/* ── Шаг 2: Продукция ── */}
      {step === 1 && (
        <div className="space-y-3">
          {survey.lines.length === 0 ? (
            <EmptyState
              icon={<Factory className="h-10 w-10" />}
              title={t("Mahsulot hali qo'shilmagan", 'Продукция ещё не добавлена')}
              description={t(
                'Korxona nima ishlab chiqarishini kiriting: hajm, quvvat va kimga sotilishi.',
                'Укажите, что производит предприятие: выпуск, мощность и куда продаёт.',
              )}
              action={
                !readOnly ? (
                  <Button onClick={openNewProduct}>
                    <Plus className="h-4 w-4" aria-hidden />
                    {t("Mahsulot qo'shish", 'Добавить продукцию')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {survey.lines.map((line) => (
                <Card key={line.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900">
                        {categoryName({ categories }, line.categoryId)}
                      </div>
                      <div className="mt-0.5 text-sm text-slate-600">
                        {t('ishlab chiqarish', 'выпуск')}{' '}
                        <span className="tnum">{fmtNum(line.actualOutput)}</span>{' '}
                        {unitLabel(line.unit)}
                        {t('/oyiga', '/мес')} · {t('quvvat', 'мощность')}{' '}
                        <span className="tnum">{fmtNum(line.maxCapacity)}</span>{' '}
                        {unitLabel(line.unit)}
                        {t('/oyiga', '/мес')}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge tone="blue">
                          <span className="tnum">{fmtPct(line.inDistrictShare)}</span>{' '}
                          {t('tuman ichida', 'внутри района')}
                        </Badge>
                        {line.sellsTo && (
                          <span className="text-xs text-slate-500">
                            {t('Xaridorlar: ', 'Покупатели: ')}
                            {line.sellsTo}
                          </span>
                        )}
                      </div>
                    </div>
                    {!readOnly && (
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-[44px] min-w-[44px] px-0"
                          aria-label={t('Mahsulotni tahrirlash', 'Изменить продукцию')}
                          onClick={() => openEditProduct(line)}
                        >
                          <Pencil className="h-4 w-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-[44px] min-w-[44px] px-0"
                          aria-label={t("Mahsulotni o'chirish", 'Удалить продукцию')}
                          onClick={() => removeProduct(line.id)}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
              {!readOnly && (
                <Button onClick={openNewProduct} className="w-full sm:w-auto">
                  <Plus className="h-4 w-4" aria-hidden />
                  {t("Mahsulot qo'shish", 'Добавить продукцию')}
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {/* ── Шаг 3: Сырьё и комплектующие ── */}
      {step === 2 && (
        <div className="space-y-3">
          {needInputsWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                {t(
                  "Xom ashyoni albatta to'ldiring: ro'yxat nafaqat nima ishlab chiqarilishini, balki nimadan ishlab chiqarilishini ham qayd etadi. Aynan xom ashyo xaridlari tumanning B2B nishalarini ochadi.",
                  'Обязательно заполните сырьё: перепись фиксирует не только что производят, но и из чего. Именно закупки сырья открывают B2B-ниши района.',
                )}
              </span>
            </div>
          )}
          {survey.inputs.length === 0 ? (
            <EmptyState
              icon={<Package className="h-10 w-10" />}
              title={t("Xom ashyo hali qo'shilmagan", 'Сырьё ещё не добавлено')}
              description={t(
                "Xom ashyo va butlovchi qismlarni sanab o'ting: xarid hajmi, narxi va qayerdan keltirilishi.",
                'Перечислите сырьё и комплектующие: объёмы закупки, цены и откуда возят.',
              )}
              action={
                !readOnly ? (
                  <Button onClick={openNewInput}>
                    <Plus className="h-4 w-4" aria-hidden />
                    {t("Xom ashyo qo'shish", 'Добавить сырьё')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {survey.inputs.map((line) => (
                <Card key={line.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900">{inputName(line)}</div>
                      <div className="mt-0.5 text-sm text-slate-600">
                        <span className="tnum">{fmtNum(line.monthlyVolume)}</span>{' '}
                        {unitLabel(line.unit)}
                        {t('/oyiga', '/мес')}
                        {line.approxPrice != null && (
                          <>
                            {' · '}
                            <span className="tnum">{fmtMoney(line.approxPrice)}</span>
                          </>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Badge tone={line.wantLocalSupplier === 'no' ? 'slate' : 'green'}>
                          {tl(READINESS_LABELS[line.wantLocalSupplier])}
                        </Badge>
                        {line.consentShareContact && (
                          <Badge tone="blue">{t('kontaktga rozi', 'согласны на контакт')}</Badge>
                        )}
                        {line.supplyProblems.map((p) => (
                          <Badge key={p} tone="amber">
                            {problemLabel(SUPPLY_PROBLEM_OPTIONS, p)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    {!readOnly && (
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-[44px] min-w-[44px] px-0"
                          aria-label={t('Xom ashyoni tahrirlash', 'Изменить сырьё')}
                          onClick={() => openEditInput(line)}
                        >
                          <Pencil className="h-4 w-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-[44px] min-w-[44px] px-0"
                          aria-label={t("Xom ashyoni o'chirish", 'Удалить сырьё')}
                          onClick={() => removeInput(line.id)}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
              {!readOnly && (
                <Button onClick={openNewInput} className="w-full sm:w-auto">
                  <Plus className="h-4 w-4" aria-hidden />
                  {t("Xom ashyo qo'shish", 'Добавить сырьё')}
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {/* ── Шаг 4: Итог ── */}
      {step === 3 && (
        <div className="space-y-4">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={Boolean(survey.readyToExpand)}
              disabled={readOnly}
              onChange={(e) => setSurvey({ ...survey, readyToExpand: e.target.checked })}
              className="h-5 w-5 shrink-0 rounded border-slate-300 accent-brand-600"
            />
            <span className="text-sm text-slate-700">
              {t("Talab bo'lsa kengaytirishga tayyormiz", 'Готовы расширяться при наличии спроса')}
            </span>
          </label>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              {t('Muammolar', 'Проблемы производства')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PRODUCER_PROBLEM_OPTIONS.map((p) => (
                <Chip
                  key={p.uz}
                  active={(survey.problems ?? []).includes(p.uz)}
                  onClick={() => toggleSurveyProblem(p.uz)}
                  disabled={readOnly}
                >
                  {tl(p)}
                </Chip>
              ))}
            </div>
          </div>

          <Card className="p-4">
            <div className="text-sm text-slate-500">{t("So'rovnoma yakuni", 'Сводка анкеты')}</div>
            <div className="mt-1 font-semibold text-slate-900">
              <span className="tnum">{fmtNum(survey.lines.length)}</span>{' '}
              {t('ta mahsulot · ', 'продукции · ')}
              <span className="tnum">{fmtNum(survey.inputs.length)}</span>{' '}
              {t(
                "ta xom ashyo, xom ashyo bo'yicha kontaktga tayyor — ",
                'сырья, готовы к контакту по сырью — ',
              )}
              <span className="tnum">{fmtNum(preordersCount)}</span>
            </div>
          </Card>

          {survey.lines.length === 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                {t(
                  "Mahsulot ko'rsatilmagan. Bu faqat ishlab chiqaruvchi so'rovdan bosh tortgan yoki yopilgan bo'lsa mumkin — aks holda «Mahsulot» bosqichiga qayting.",
                  'Не указана продукция. Это допустимо, только если производитель отказался от опроса или закрыт — иначе вернитесь на шаг «Продукция».',
                )}
              </span>
            </div>
          )}
          {needInputsWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                {t(
                  "Mahsulot kiritilgan, lekin xom ashyo to'ldirilmagan — «nimadan ishlab chiqariladi» ni ko'rsating, «Xom ashyo» bosqichiga qayting.",
                  'Есть продукция, но не заполнено сырьё — вернитесь на шаг «Сырьё».',
                )}
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── Навигация по шагам ── */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          {step > 0 && (
            <Button variant="secondary" onClick={() => goToStep(step - 1)}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t('Orqaga', 'Назад')}
            </Button>
          )}
        </div>
        {step < STEP_LABELS.length - 1 ? (
          <Button onClick={() => goToStep(step + 1)}>
            {t('Keyingi', 'Далее')}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        ) : readOnly ? (
          <Button variant="secondary" onClick={() => navigate('/moderator')}>
            {t("So'rovnomalar ro'yxatiga", 'К списку анкет')}
          </Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => finish('draft')}>
              <Save className="h-4 w-4" aria-hidden />
              {t('Qoralamani saqlash', 'Сохранить черновик')}
            </Button>
            <Button onClick={() => finish('submitted')}>
              <Send className="h-4 w-4" aria-hidden />
              {t('Tekshiruvga yuborish', 'Отправить на проверку')}
            </Button>
          </div>
        )}
      </div>

      {/* ── Модалка продукции ── */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={
          editingProductId
            ? t('Mahsulotni tahrirlash', 'Изменить продукцию')
            : t("Mahsulot qo'shish", 'Добавить продукцию')
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setProductModalOpen(false)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button onClick={saveProduct}>{t('Mahsulotni saqlash', 'Сохранить продукцию')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t('Toifa', 'Категория')} required error={productErrors.categoryId}>
            <Select
              value={productForm.categoryId}
              onChange={(e) => setProductForm((f) => ({ ...f, categoryId: e.target.value }))}
              required
            >
              <option value="">{t('— toifani tanlang —', '— выберите категорию —')}</option>
              {allGroups.map((g) => (
                <optgroup key={g.sector.id} label={sectorName({ sectors }, g.sector.id)}>
                  {g.cats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {categoryName({ categories }, c.id)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label={t('Oyiga haqiqiy ishlab chiqarish', 'Фактический выпуск в месяц')}
              required
              error={productErrors.actual}
              hint={
                productCategory
                  ? t(
                      `O'lchov birligi: ${unitLabel(productCategory.unit)} / oyiga`,
                      `Единица: ${unitLabel(productCategory.unit)} в месяц`,
                    )
                  : undefined
              }
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                value={productForm.actual}
                invalid={Boolean(productErrors.actual)}
                onChange={(e) => setProductForm((f) => ({ ...f, actual: e.target.value }))}
                required
              />
            </Field>
            <Field
              label={t('Oyiga maksimal quvvat', 'Максимальная мощность в месяц')}
              required
              error={productErrors.capacity}
              hint={t(
                "Haqiqiy ishlab chiqarishdan kam bo'lmasligi kerak",
                'Не меньше фактического выпуска',
              )}
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                value={productForm.capacity}
                invalid={Boolean(productErrors.capacity)}
                onChange={(e) => setProductForm((f) => ({ ...f, capacity: e.target.value }))}
                required
              />
            </Field>
          </div>

          <Field
            label={t('Tuman ichidagi sotuv ulushi, %', 'Доля продаж внутри района, %')}
            error={productErrors.sharePct}
            hint={t('0 dan 100 gacha', 'От 0 до 100')}
          >
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={productForm.sharePct}
              invalid={Boolean(productErrors.sharePct)}
              onChange={(e) => setProductForm((f) => ({ ...f, sharePct: e.target.value }))}
            />
          </Field>

          <Field label={t('Kimga sotasiz', 'Кому продаёте')}>
            <Input
              value={productForm.sellsTo}
              onChange={(e) => setProductForm((f) => ({ ...f, sellsTo: e.target.value }))}
              placeholder={t(
                'Masalan: xususiy buyurtmalar, maktablar, Qarshi',
                'Например: частные заказы, школы, Карши',
              )}
            />
          </Field>
        </div>
      </Modal>

      {/* ── Модалка сырья ── */}
      <Modal
        open={inputModalOpen}
        onClose={() => setInputModalOpen(false)}
        title={
          editingInputId
            ? t('Xom ashyoni tahrirlash', 'Изменить сырьё')
            : t("Xom ashyo qo'shish", 'Добавить сырьё')
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setInputModalOpen(false)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button onClick={saveInput}>{t('Xom ashyoni saqlash', 'Сохранить сырьё')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t('Xom ashyo toifasi', 'Категория сырья')} required error={inputErrors.categoryId}>
            <Select
              value={inputForm.categoryId}
              onChange={(e) => setInputForm((f) => ({ ...f, categoryId: e.target.value }))}
              required
            >
              <option value="">{t('— toifani tanlang —', '— выберите категорию —')}</option>
              {rawCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {categoryName({ categories }, c.id)}
                </option>
              ))}
              <option value={FREE_CATEGORY}>{t("— ro'yxatda yo'q —", '— нет в списке —')}</option>
            </Select>
          </Field>

          {inputForm.categoryId === FREE_CATEGORY && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t('Xom ashyo nomi', 'Название сырья')} required error={inputErrors.freeName}>
                <Input
                  value={inputForm.freeName}
                  invalid={Boolean(inputErrors.freeName)}
                  onChange={(e) => setInputForm((f) => ({ ...f, freeName: e.target.value }))}
                  placeholder={t('Masalan: duradgorlik yelimi', 'Например: клей столярный')}
                  required
                />
              </Field>
              <Field label={t("O'lchov birligi", 'Единица измерения')}>
                <Select
                  value={inputForm.unit}
                  onChange={(e) => setInputForm((f) => ({ ...f, unit: e.target.value as Unit }))}
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {tl(UNIT_LABELS[u])}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label={t('Oyiga xarid hajmi', 'Объём закупки в месяц')}
              required
              error={inputErrors.volume}
              hint={t(
                `O'lchov birligi: ${unitLabel(inputUnit)} / oyiga`,
                `Единица: ${unitLabel(inputUnit)} в месяц`,
              )}
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                value={inputForm.volume}
                invalid={Boolean(inputErrors.volume)}
                onChange={(e) => setInputForm((f) => ({ ...f, volume: e.target.value }))}
                required
              />
            </Field>
            <Field
              label={t('Taxminiy xarid narxi', 'Примерная цена закупки')}
              error={inputErrors.price}
              hint={t("bir birlik uchun so'm", 'сум за единицу')}
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                value={inputForm.price}
                invalid={Boolean(inputErrors.price)}
                onChange={(e) => setInputForm((f) => ({ ...f, price: e.target.value }))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('Qayerdan sotib olinadi', 'Откуда закупается')}>
              <Select
                value={inputForm.sourceType}
                onChange={(e) => setInputForm((f) => ({ ...f, sourceType: e.target.value as SourceType }))}
              >
                <option value="local">{tl(SOURCE_TYPE_LABELS.local)}</option>
                <option value="otherDistrict">{tl(SOURCE_TYPE_LABELS.otherDistrict)}</option>
                <option value="import">{tl(SOURCE_TYPE_LABELS.import)}</option>
              </Select>
            </Field>
            {inputForm.sourceType !== 'local' && (
              <Field label={t('Aynan qayerdan', 'Откуда именно')}>
                <Input
                  value={inputForm.origin}
                  onChange={(e) => setInputForm((f) => ({ ...f, origin: e.target.value }))}
                  placeholder={t('Masalan: Toshkent', 'Например: Ташкент')}
                />
              </Field>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              {t('Yetkazib berishdagi muammolar', 'Проблемы с поставкой')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SUPPLY_PROBLEM_OPTIONS.map((p) => (
                <Chip
                  key={p.uz}
                  active={inputForm.problems.includes(p.uz)}
                  onClick={() => toggleInputProblem(p.uz)}
                >
                  {tl(p)}
                </Chip>
              ))}
            </div>
          </div>

          <Field
            label={t(
              'Mahalliy yetkazib beruvchidan sotib olishga tayyormisiz?',
              'Готовы покупать у местного поставщика?',
            )}
            required
            error={inputErrors.readiness}
          >
            <Select
              value={inputForm.readiness}
              onChange={(e) =>
                setInputForm((f) => ({ ...f, readiness: e.target.value as Readiness | '' }))
              }
              required
            >
              <option value="">{t('— javobni tanlang —', '— выберите ответ —')}</option>
              {(Object.keys(READINESS_LABELS) as Readiness[]).map((k) => (
                <option key={k} value={k}>
                  {tl(READINESS_LABELS[k])}
                </option>
              ))}
            </Select>
          </Field>

          {inputForm.readiness !== 'no' && (
            <Field
              label={t('Mahalliydan olishni istagan hajm', 'Желаемый объём закупки у местного')}
              hint={t(`${unitLabel(inputUnit)} / oyiga`, `${unitLabel(inputUnit)} в месяц`)}
              error={inputErrors.desiredVolume}
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                invalid={!!inputErrors.desiredVolume}
                value={inputForm.desiredVolume}
                onChange={(e) => setInputForm((f) => ({ ...f, desiredVolume: e.target.value }))}
              />
            </Field>
          )}

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={inputForm.consent}
              onChange={(e) => setInputForm((f) => ({ ...f, consent: e.target.checked }))}
              className="h-5 w-5 shrink-0 rounded border-slate-300 accent-brand-600"
            />
            <span className="text-sm text-slate-700">
              {t(
                "Ishlab chiqaruvchi kontaktni bo'lajak yetkazib beruvchiga berishga rozi",
                'Производитель согласен передать контакт будущему поставщику',
              )}
            </span>
          </label>
        </div>
      </Modal>
    </div>
  )
}

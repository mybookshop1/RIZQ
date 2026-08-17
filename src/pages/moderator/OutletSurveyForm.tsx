// Savdo nuqtasi so'rovnomasi — 3 bosqichli usta (/moderator/survey/outlet/:surveyId).
// Анкета точки продаж — мастер из 3 шагов (/moderator/survey/outlet/:surveyId).

import { useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Pencil,
  Plus,
  Save,
  Send,
  ShoppingBasket,
  Trash2,
} from 'lucide-react'
import {
  categoryName,
  mahallaName,
  outletTypeName,
  sectorName,
  useCurrentUser,
  useI18n,
  useStore,
} from '../../store/useStore'
import { fmtMoney, fmtNum } from '../../lib/calc'
import type { LocalizedText } from '../../lib/i18n'
import {
  MONTH_SHORT,
  READINESS_LABELS,
  REGISTRY_SOURCE_LABELS,
  REGISTRY_STATUS_LABELS,
  SALES_HEALTH_LABELS,
  SOURCE_TYPE_LABELS,
  SURVEY_STATUS_LABELS,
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
  Textarea,
} from '../../components/ui'
import type {
  OutletSurvey,
  Readiness,
  RegistryStatus,
  SalesHealth,
  SupplySource,
  SurveyLine,
  SurveyStatus,
} from '../../types'

const genId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

const STATUS_TONE: Record<SurveyStatus, BadgeTone> = {
  draft: 'slate',
  submitted: 'blue',
  returned: 'red',
  verified: 'green',
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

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
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        'min-h-[44px] cursor-pointer rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ' +
        (active
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-slate-300 bg-white text-slate-600 hover:border-brand-400')
      }
    >
      {children}
    </button>
  )
}

// ─── Форма товарной строки ───────────────────────────────────────────────────

interface LineFormState {
  categoryId: string
  volume: string
  price: string
  localPct: string
  awayType: 'otherDistrict' | 'import'
  origin: string
  salesHealth: SalesHealth
  peakMonths: number[]
  readiness: Readiness | ''
  desiredVolume: string
  consent: boolean
  comment: string
}

const emptyLineForm: LineFormState = {
  categoryId: '',
  volume: '',
  price: '',
  localPct: '',
  awayType: 'otherDistrict',
  origin: '',
  salesHealth: 'stable',
  peakMonths: [],
  readiness: '',
  desiredVolume: '',
  consent: false,
  comment: '',
}

function lineToForm(line: SurveyLine): LineFormState {
  const local = line.sources.find((s) => s.type === 'local')
  const away = line.sources.find((s) => s.type !== 'local')
  return {
    categoryId: line.categoryId,
    volume: String(line.monthlyVolume),
    price: String(line.avgPrice),
    localPct: local ? String(Math.round(local.share * 100)) : '',
    awayType: away?.type === 'import' ? 'import' : 'otherDistrict',
    origin: away?.origin ?? '',
    salesHealth: line.salesHealth,
    peakMonths: [...line.peakMonths],
    readiness: line.readyToBuyLocal,
    desiredVolume: line.desiredLocalVolume != null ? String(line.desiredLocalVolume) : '',
    consent: line.consentShareContact,
    comment: line.comment ?? '',
  }
}

const STEP_LABELS: LocalizedText[] = [
  { uz: 'Nuqta', ru: 'Точка' },
  { uz: 'Tovarlar', ru: 'Товары' },
  { uz: 'Yakun', ru: 'Итог' },
]

// ─── Страница ────────────────────────────────────────────────────────────────

export default function OutletSurveyForm() {
  const { surveyId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const user = useCurrentUser()
  const { t, tl } = useI18n()

  const outlets = useStore((s) => s.outlets)
  const categories = useStore((s) => s.categories)
  const sectors = useStore((s) => s.sectors)
  const outletTypes = useStore((s) => s.outletTypes)
  const mahallas = useStore((s) => s.mahallas)
  const period = useStore((s) => s.settings.period)
  const storedSurveys = useStore((s) => s.outletSurveys)
  const saveOutletSurvey = useStore((s) => s.saveOutletSurvey)
  const updateOutlet = useStore((s) => s.updateOutlet)

  const [survey, setSurvey] = useState<OutletSurvey | null>(() => {
    if (surveyId === 'new') {
      const outletId = searchParams.get('outlet')
      if (!outletId) return null
      // не плодим дубликаты: продолжаем существующий черновик этой точки за период
      const draft = storedSurveys.find(
        (s) =>
          s.outletId === outletId &&
          s.period === period &&
          (s.status === 'draft' || s.status === 'returned'),
      )
      if (draft) return { ...draft, lines: [...draft.lines] }
      return {
        id: genId('os'),
        outletId,
        moderatorId: user?.id ?? '',
        period,
        status: 'draft',
        createdAt: new Date().toISOString().slice(0, 10),
        lines: [],
      }
    }
    const existing = storedSurveys.find((s) => s.id === surveyId)
    return existing ? { ...existing, lines: [...existing.lines] } : null
  })

  const [step, setStep] = useState(0)
  const [pendingOutletStatus, setPendingOutletStatus] = useState<RegistryStatus | null>(null)
  const [lineModalOpen, setLineModalOpen] = useState(false)
  const [editingLineId, setEditingLineId] = useState<string | null>(null)
  const [form, setForm] = useState<LineFormState>(emptyLineForm)
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({})

  const outlet = outlets.find((o) => o.id === survey?.outletId)

  if (!survey || !outlet) {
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

  const readOnly = survey.status === 'submitted' || survey.status === 'verified'

  const persist = (next: OutletSurvey, status: SurveyStatus = 'draft') => {
    const saved = { ...next, status }
    setSurvey(saved)
    saveOutletSurvey(saved)
    // статус точки применяется к реестру только вместе с сохранением анкеты
    if (pendingOutletStatus && pendingOutletStatus !== outlet.status) {
      updateOutlet({ ...outlet, status: pendingOutletStatus })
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

  // ── Товарные строки ────────────────────────────────────────────────────────
  const openNewLine = () => {
    setEditingLineId(null)
    setForm(emptyLineForm)
    setLineErrors({})
    setLineModalOpen(true)
  }

  const openEditLine = (line: SurveyLine) => {
    setEditingLineId(line.id)
    setForm(lineToForm(line))
    setLineErrors({})
    setLineModalOpen(true)
  }

  const removeLine = (id: string) => {
    persist({ ...survey, lines: survey.lines.filter((l) => l.id !== id) })
  }

  const saveLine = () => {
    const errs: Record<string, string> = {}
    const category = categories.find((c) => c.id === form.categoryId)
    if (!category) errs.categoryId = t('Toifani tanlang', 'Выберите категорию')
    const volume = Number(form.volume)
    if (form.volume.trim() === '' || !isFinite(volume) || volume <= 0)
      errs.volume = t('Noldan katta hajmni kiriting', 'Укажите объём больше нуля')
    const price = Number(form.price)
    if (form.price.trim() === '' || !isFinite(price) || price <= 0)
      errs.price = t("O'rtacha sotuv narxini kiriting", 'Укажите среднюю цену продажи')
    const localPct = form.localPct.trim() === '' ? 0 : Number(form.localPct)
    if (!isFinite(localPct) || localPct < 0 || localPct > 100)
      errs.localPct = t('0 dan 100 gacha raqam kiriting', 'Введите число от 0 до 100')
    const readiness = form.readiness
    if (!readiness) errs.readiness = t('Javobni tanlang', 'Выберите ответ')
    if (readiness && readiness !== 'no' && form.desiredVolume.trim() !== '') {
      const d = Number(form.desiredVolume)
      if (!isFinite(d) || d <= 0)
        errs.desiredVolume = t(
          "Noldan katta raqam kiriting yoki maydonni bo'sh qoldiring",
          'Введите число больше нуля или оставьте поле пустым',
        )
    }
    setLineErrors(errs)
    if (Object.keys(errs).length > 0 || !category || !readiness) return

    const localShare = localPct / 100
    const sources: SupplySource[] = []
    if (localShare > 0) sources.push({ type: 'local', share: localShare })
    if (localShare < 1)
      sources.push({ type: form.awayType, share: 1 - localShare, origin: form.origin.trim() || undefined })

    const desired = readiness !== 'no' && form.desiredVolume.trim() !== '' ? Number(form.desiredVolume) : NaN
    const line: SurveyLine = {
      id: editingLineId ?? genId('sl'),
      categoryId: category.id,
      monthlyVolume: volume,
      unit: category.unit,
      avgPrice: price,
      sources,
      salesHealth: form.salesHealth,
      peakMonths: [...form.peakMonths].sort((a, b) => a - b),
      readyToBuyLocal: readiness,
      desiredLocalVolume: isFinite(desired) && desired > 0 ? desired : undefined,
      consentShareContact: form.consent,
      comment: form.comment.trim() || undefined,
    }
    const lines = editingLineId
      ? survey.lines.map((l) => (l.id === editingLineId ? line : l))
      : [...survey.lines, line]
    persist({ ...survey, lines })
    setLineModalOpen(false)
  }

  const toggleMonth = (m: number) =>
    setForm((f) => ({
      ...f,
      peakMonths: f.peakMonths.includes(m)
        ? f.peakMonths.filter((x) => x !== m)
        : [...f.peakMonths, m].sort((a, b) => a - b),
    }))

  // ── Производные данные ─────────────────────────────────────────────────────
  const retailGroups = sectors
    .map((sec) => ({
      sector: sec,
      cats: categories.filter((c) => c.sectorId === sec.id && !c.isRawMaterial),
    }))
    .filter((g) => g.cats.length > 0)

  const formCategory = categories.find((c) => c.id === form.categoryId)
  const statusOptions: RegistryStatus[] = (['active', 'refused', 'closed'] as RegistryStatus[]).includes(
    outlet.status,
  )
    ? ['active', 'refused', 'closed']
    : [outlet.status, 'active', 'refused', 'closed']

  const preordersCount = survey.lines.filter(
    (l) => l.consentShareContact && l.readyToBuyLocal !== 'no',
  ).length
  const linesCount = survey.lines.length

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={t("Savdo nuqtasi so'rovnomasi", 'Анкета точки продаж')}
        subtitle={`${outlet.name} · ${t(`davr ${survey.period}`, `период ${survey.period}`)}`}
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

      {/* ── Шаг 1: Точка ── */}
      {step === 0 && (
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900">{outlet.name}</div>
                <div className="mt-0.5 text-sm text-slate-500">
                  {outletTypeName({ outletTypes }, outlet.outletTypeId)} ·{' '}
                  {mahallaName({ mahallas }, outlet.mahallaId)}
                </div>
              </div>
              <Badge tone={outlet.source === 'field' ? 'violet' : 'slate'}>
                {tl(REGISTRY_SOURCE_LABELS[outlet.source])}
              </Badge>
            </div>
          </Card>
          <div className="max-w-sm">
            <Field
              label={t('Nuqta holati', 'Статус точки')}
              hint={(() => {
                const st = pendingOutletStatus ?? outlet.status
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
                value={pendingOutletStatus ?? outlet.status}
                disabled={readOnly}
                onChange={(e) => setPendingOutletStatus(e.target.value as RegistryStatus)}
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

      {/* ── Шаг 2: Товары ── */}
      {step === 1 && (
        <div className="space-y-3">
          {survey.lines.length === 0 ? (
            <EmptyState
              icon={<ShoppingBasket className="h-10 w-10" />}
              title={t("Tovarlar hali qo'shilmagan", 'Товары ещё не добавлены')}
              description={t(
                "Nuqta savdo qiladigan tovarlarni kiriting: hajm, narx va qayerdan keltirilishi.",
                'Добавьте товары, которыми торгует точка: объёмы, цены и откуда завозится.',
              )}
              action={
                !readOnly ? (
                  <Button onClick={openNewLine}>
                    <Plus className="h-4 w-4" aria-hidden />
                    {t("Tovar qo'shish", 'Добавить товар')}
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
                        <span className="tnum">{fmtNum(line.monthlyVolume)}</span>{' '}
                        {unitLabel(line.unit)}
                        {t('/oyiga', '/мес')} ·{' '}
                        <span className="tnum">{fmtMoney(line.avgPrice)}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Badge tone={line.readyToBuyLocal === 'no' ? 'slate' : 'green'}>
                          {tl(READINESS_LABELS[line.readyToBuyLocal])}
                        </Badge>
                        {line.consentShareContact && (
                          <Badge tone="blue">{t('kontaktga rozi', 'согласны на контакт')}</Badge>
                        )}
                      </div>
                    </div>
                    {!readOnly && (
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-[44px] min-w-[44px] px-0"
                          aria-label={t('Tovarni tahrirlash', 'Изменить товар')}
                          onClick={() => openEditLine(line)}
                        >
                          <Pencil className="h-4 w-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-[44px] min-w-[44px] px-0"
                          aria-label={t("Tovarni o'chirish", 'Удалить товар')}
                          onClick={() => removeLine(line.id)}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
              {!readOnly && (
                <Button onClick={openNewLine} className="w-full sm:w-auto">
                  <Plus className="h-4 w-4" aria-hidden />
                  {t("Tovar qo'shish", 'Добавить товар')}
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {/* ── Шаг 3: Итог ── */}
      {step === 2 && (
        <div className="space-y-4">
          <Field
            label={t(
              'Tumanda nima yetishmaydi? Nimani eng katta qiyinchilik bilan olib kelasiz?',
              'Чего не хватает в районе? Что возите с наибольшими трудностями?',
            )}
          >
            <Textarea
              value={survey.openAnswer ?? ''}
              disabled={readOnly}
              onChange={(e) => setSurvey({ ...survey, openAnswer: e.target.value || undefined })}
              placeholder={t(
                "Masalan: mahalliy trotuar plitkasi yetishmaydi — Qarshidan keltiramiz, yo'lda ko'p siniq bo'ladi",
                'Например: не хватает местной тротуарной плитки — возим из Карши, много боя в дороге',
              )}
            />
          </Field>

          <Card className="p-4">
            <div className="text-sm text-slate-500">
              {t("So'rovnoma yakuni", 'Сводка анкеты')}
            </div>
            <div className="mt-1 font-semibold text-slate-900">
              <span className="tnum">{fmtNum(linesCount)}</span>{' '}
              {t(
                'ta tovar, shundan oldindan buyurtmali — ',
                `${plural(linesCount, 'товар', 'товара', 'товаров')}, из них с предзаказом — `,
              )}
              <span className="tnum">{fmtNum(preordersCount)}</span>
            </div>
          </Card>

          {linesCount === 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                {t(
                  "So'rovnomada tovar satrlari yo'q. Bu faqat nuqta so'rovdan bosh tortgan yoki yopilgan bo'lsa mumkin — aks holda «Tovarlar» bosqichiga qayting.",
                  'В анкете нет товарных строк. Это допустимо, только если точка отказалась от опроса или закрыта — иначе вернитесь на шаг «Товары».',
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

      {/* ── Модалка товарной строки ── */}
      <Modal
        open={lineModalOpen}
        onClose={() => setLineModalOpen(false)}
        title={
          editingLineId
            ? t('Tovarni tahrirlash', 'Изменить товар')
            : t("Tovar qo'shish", 'Добавить товар')
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setLineModalOpen(false)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button onClick={saveLine}>{t('Tovarni saqlash', 'Сохранить товар')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t('Toifa', 'Категория')} required error={lineErrors.categoryId}>
            <Select
              value={form.categoryId}
              onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
              required
            >
              <option value="">{t('— toifani tanlang —', '— выберите категорию —')}</option>
              {retailGroups.map((g) => (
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
              label={t('Oddiy oydagi sotuv hajmi', 'Объём продаж в обычный месяц')}
              required
              error={lineErrors.volume}
              hint={
                formCategory
                  ? t(
                      `O'lchov birligi: ${unitLabel(formCategory.unit)} / oyiga`,
                      `Единица: ${unitLabel(formCategory.unit)} в месяц`,
                    )
                  : undefined
              }
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                value={form.volume}
                invalid={Boolean(lineErrors.volume)}
                onChange={(e) => setForm((f) => ({ ...f, volume: e.target.value }))}
                required
              />
            </Field>
            <Field
              label={t("O'rtacha sotuv narxi", 'Средняя цена продажи')}
              required
              error={lineErrors.price}
              hint={t("bir birlik uchun so'm", 'сум за единицу')}
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                value={form.price}
                invalid={Boolean(lineErrors.price)}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                required
              />
            </Field>
          </div>

          <Field
            label={t('Mahalliy tovar ulushi, %', 'Доля местного товара, %')}
            error={lineErrors.localPct}
            hint={t('0 dan 100 gacha', 'От 0 до 100')}
          >
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={form.localPct}
              invalid={Boolean(lineErrors.localPct)}
              onChange={(e) => setForm((f) => ({ ...f, localPct: e.target.value }))}
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('Qayerdan keltiriladi', 'Откуда завозится')}>
              <Select
                value={form.awayType}
                onChange={(e) =>
                  setForm((f) => ({ ...f, awayType: e.target.value as 'otherDistrict' | 'import' }))
                }
              >
                <option value="otherDistrict">{tl(SOURCE_TYPE_LABELS.otherDistrict)}</option>
                <option value="import">{tl(SOURCE_TYPE_LABELS.import)}</option>
              </Select>
            </Field>
            <Field label={t('Aynan qayerdan', 'Откуда именно')}>
              <Input
                value={form.origin}
                onChange={(e) => setForm((f) => ({ ...f, origin: e.target.value }))}
                placeholder={t('Masalan: Qarshi', 'Например: Карши')}
              />
            </Field>
          </div>

          <Field label={t('Qanday sotiladi', 'Как продаётся')}>
            <Select
              value={form.salesHealth}
              onChange={(e) => setForm((f) => ({ ...f, salesHealth: e.target.value as SalesHealth }))}
            >
              {(Object.keys(SALES_HEALTH_LABELS) as SalesHealth[]).map((k) => (
                <option key={k} value={k}>
                  {tl(SALES_HEALTH_LABELS[k])}
                </option>
              ))}
            </Select>
          </Field>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              {t("Eng ko'p sotiladigan oylar", 'Пиковые месяцы')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MONTH_SHORT.map((m, i) => (
                <Chip key={m.uz} active={form.peakMonths.includes(i + 1)} onClick={() => toggleMonth(i + 1)}>
                  {tl(m)}
                </Chip>
              ))}
            </div>
          </div>

          <Field
            label={t(
              "Mahalliy ishlab chiqaruvchidan sotib olishga tayyormisiz?",
              'Готовы закупать у местного производителя?',
            )}
            required
            error={lineErrors.readiness}
          >
            <Select
              value={form.readiness}
              onChange={(e) => setForm((f) => ({ ...f, readiness: e.target.value as Readiness | '' }))}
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

          {form.readiness !== 'no' && (
            <Field
              label={t('Mahalliydan olishni istagan hajm', 'Желаемый объём закупки у местного')}
              hint={
                formCategory
                  ? t(
                      `${unitLabel(formCategory.unit)} / oyiga`,
                      `${unitLabel(formCategory.unit)} в месяц`,
                    )
                  : t('oyiga birlik', 'единиц в месяц')
              }
              error={lineErrors.desiredVolume}
            >
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                invalid={!!lineErrors.desiredVolume}
                value={form.desiredVolume}
                onChange={(e) => setForm((f) => ({ ...f, desiredVolume: e.target.value }))}
              />
            </Field>
          )}

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={form.consent}
              onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))}
              className="h-5 w-5 shrink-0 rounded border-slate-300 accent-brand-600"
            />
            <span className="text-sm text-slate-700">
              {t(
                "Nuqta bo'lajak ishlab chiqaruvchiga kontaktini berishga rozi",
                'Точка согласна передать контакт будущему производителю',
              )}
            </span>
          </label>

          <Field label={t('Izoh', 'Комментарий')}>
            <Input
              value={form.comment}
              onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))}
              placeholder={t("Sotuvchi so'zlaridan qaydlar", 'Заметки со слов продавца')}
            />
          </Field>
        </div>
      </Modal>
    </div>
  )
}

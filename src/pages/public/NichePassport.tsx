// Nisha pasporti: yosh tadbirkor uchun bozor imkoniyatining to'liq kartasi.
// Паспорт ниши: полная карточка рыночной возможности для молодого предпринимателя.

import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Factory,
  GraduationCap,
  HandCoins,
  Landmark,
  MapPin,
  Phone,
  Rocket,
  SearchX,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react'
import { categoryName, useI18n, useStore, useActiveRows } from '../../store/useStore'
import { fmtMoney, fmtNum, fmtPct } from '../../lib/calc'
import { CAPEX_LABELS, FACTOR_LABELS, NICHE_STATUS_LABELS, unitLabel } from '../../lib/labels'
import type { LocalizedText } from '../../lib/i18n'
import type { NicheStatus, NicheType } from '../../types'
import {
  Badge,
  Button,
  Card,
  ConfidenceBadge,
  EmptyState,
  NicheTypeBadge,
  ProgressBar,
  ScoreRing,
  StatCard,
  type BadgeTone,
} from '../../components/ui'

const STATUS_TONE: Record<NicheStatus, BadgeTone> = {
  free: 'green',
  inProgress: 'amber',
  closed: 'slate',
}

/** Русская форма слова при числительном: plural(2, 'точка', 'точки', 'точек') → 'точки'.
 *  O'zbek tilida shakl o'zgarmaydi — bu funksiya faqat ruscha matnlar uchun. */
function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = Math.abs(n) % 10
  const mod100 = Math.abs(n) % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few
  return many
}

function factorTone(value: number): BadgeTone {
  return value >= 0.66 ? 'green' : value >= 0.33 ? 'amber' : 'red'
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-lg font-semibold text-slate-900">{children}</h2>
}

const SUPPORT_MEASURES: { icon: React.ReactNode; text: LocalizedText }[] = [
  {
    icon: <HandCoins className="h-5 w-5" />,
    text: {
      uz: "«Yoshlar daftari» jamg'armasi subsidiyasi — uskunalar uchun 40 BHM gacha",
      ru: 'Субсидия фонда «Ёшлар дафтари» — до 40 БРВ на покупку оборудования',
    },
  },
  {
    icon: <Building2 className="h-5 w-5" />,
    text: {
      uz: 'Ijara kompensatsiyasi — yiliga 25 BHM gacha',
      ru: 'Компенсация аренды помещения — до 25 БРВ в год',
    },
  },
  {
    icon: <GraduationCap className="h-5 w-5" />,
    text: {
      uz: "Tadbirkorlikka o'qitish — xarajatlarning 75% gacha qismi qoplanadi",
      ru: 'Обучение предпринимательству с покрытием стоимости до 75%',
    },
  },
  {
    icon: <Landmark className="h-5 w-5" />,
    text: {
      uz: '«Yoshlar biznesi» dasturi 2025–2027 — AloqaBank orqali imtiyozli moliyalashtirish',
      ru: 'Программа «Молодёжный бизнес» 2025–2027 — льготное финансирование через AloqaBank',
    },
  },
  {
    icon: <Phone className="h-5 w-5" />,
    text: {
      uz: "Tuman hokimligi yoshlar ishlari bo'limiga murojaat qiling",
      ru: 'Контакт: отдел по делам молодёжи хокимията района',
    },
  },
]

export default function NichePassport() {
  const params = useParams<{ nicheType: string; categoryId: string }>()
  const navigate = useNavigate()

  const activeRows = useActiveRows()

  const { t, tl } = useI18n()
  const calc = useStore((s) => s.calc)
  const categories = useStore((s) => s.categories)
  const settings = useStore((s) => s.settings)
  const applications = useStore((s) => s.applications)

  const nicheType: NicheType | null =
    params.nicheType === 'b2c' || params.nicheType === 'b2b' ? params.nicheType : null
  const row = activeRows.find(
    (r) => r.categoryId === params.categoryId && r.nicheType === nicheType,
  )
  const category = categories.find((c) => c.id === params.categoryId)

  if (!calc || !row || !category || !nicheType) {
    return (
      <EmptyState
        icon={<SearchX className="h-10 w-10" />}
        title={t('Nisha topilmadi', 'Ниша не найдена')}
        description={t(
          "Havola eskirgan bo'lishi yoki hisob-kitob yangilangani sababli bu nisha reytingda ko'rsatilmayotgan bo'lishi mumkin.",
          'Возможно, ссылка устарела или расчёт был обновлён и эта ниша больше не отображается в рейтинге.',
        )}
        action={
          <Button onClick={() => navigate('/')}>
            {t("Nishalar ro'yxatiga", 'К списку ниш')}
          </Button>
        }
      />
    )
  }

  const unit = unitLabel(category.unit)
  const perMonth = t('/oy', '/мес')
  // Для B2B цена сырья в анкетах уже закупочная, для розницы — применяем коэффициент
  const purchasePrice =
    row.nicheType === 'b2b' ? row.medianPrice : row.medianPrice * settings.purchaseCoef
  const activeApplicants = applications.filter(
    (a) =>
      a.categoryId === row.categoryId && (a.status === 'launching' || a.status === 'working'),
  ).length

  const buyersNoun =
    row.nicheType === 'b2b'
      ? t(
          'ta ishlab chiqaruvchi',
          plural(row.buyersCount, 'производитель', 'производителя', 'производителей'),
        )
      : t(
          'ta savdo nuqtasi',
          plural(row.buyersCount, 'торговая точка', 'торговые точки', 'торговых точек'),
        )

  const factorKeys = ['M', 'W', 'C', 'T', 'E'] as const

  return (
    <div className="space-y-8">
      {/* ── Sarlavha / Шапка ──────────────────────────────────────────────── */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {categoryName({ categories }, category.id)}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <NicheTypeBadge type={row.nicheType} />
              <ConfidenceBadge level={row.confidence} />
              <Badge tone={STATUS_TONE[row.status]}>{tl(NICHE_STATUS_LABELS[row.status])}</Badge>
              <Badge tone="slate">{tl(CAPEX_LABELS[category.capexLevel])}</Badge>
            </div>
          </div>
          <ScoreRing score={row.score} size={88} />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => navigate(`/apply/${row.nicheType}/${row.categoryId}`)}>
            <Rocket className="h-4 w-4" aria-hidden />
            {t('Shu nishada boshlamoqchiman', 'Хочу начать в этой нише')}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/')}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {t("Nishalar ro'yxatiga", 'К списку ниш')}
          </Button>
        </div>

        {row.status === 'inProgress' && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
          >
            <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
            <span>
              {t(
                'Nishani',
                `Нишу уже ${activeApplicants === 1 ? 'осваивает' : 'осваивают'}`,
              )}{' '}
              <span className="font-semibold tnum">{fmtNum(activeApplicants)}</span>{' '}
              {t(
                "ta arizachi o'zlashtirmoqda",
                plural(activeApplicants, 'заявитель', 'заявителя', 'заявителей'),
              )}{' '}
              — {t("bozor qoldig'i", 'остаток рынка')}:{' '}
              <span className="font-semibold tnum">
                {fmtMoney(row.availableRemaining * purchasePrice)}
                {perMonth}
              </span>{' '}
              ({t('taxminan', 'примерно')} {fmtNum(row.availableRemaining)} {unit}
              {perMonth})
            </span>
          </div>
        )}
      </Card>

      {/* ── Bozor / Рынок ─────────────────────────────────────────────────── */}
      <section>
        <SectionTitle>{t('Bozor', 'Рынок')}</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label={t('Talab', 'Спрос')}
            value={`${fmtNum(row.demand)} ${unit}${perMonth}`}
            icon={<TrendingUp className="h-5 w-5" />}
            tone="blue"
          />
          <StatCard
            label={t('Mahalliy ishlab chiqarish', 'Местное производство')}
            value={`${fmtNum(row.supply)} ${unit}${perMonth}`}
            sub={`${t('Quvvat zaxirasi', 'Резерв мощностей')}: ${fmtNum(row.reserve)} ${unit}${perMonth}`}
            icon={<Factory className="h-5 w-5" />}
            tone="slate"
          />
          <StatCard
            label={t('Chetdan keltirish', 'Завоз')}
            value={`${fmtNum(row.gap)} ${unit}${perMonth}`}
            sub={`${fmtMoney(row.gapMoney)}${perMonth}`}
            icon={<Truck className="h-5 w-5" />}
            tone="amber"
          />
          <StatCard
            label={t('Mavjud bozor', 'Доступный рынок')}
            value={`${fmtMoney(row.availableMoney)}${perMonth}`}
            sub={`${t('vilka', 'Вилка')}: ${fmtMoney(0.6 * row.availableMoney)} – ${fmtMoney(row.gapMoney)}`}
            icon={<Wallet className="h-5 w-5" />}
            tone="green"
          />
        </div>
      </section>

      {/* ── Xaridorlar / Покупатели ───────────────────────────────────────── */}
      <section>
        <SectionTitle>{t('Xaridorlar', 'Покупатели')}</SectionTitle>
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <div className="shrink-0 rounded-lg bg-brand-50 p-2.5 text-brand-600" aria-hidden>
              <Users className="h-5 w-5" />
            </div>
            <div className="space-y-2 text-sm text-slate-700">
              <p>
                <span className="font-semibold tnum">{fmtNum(row.buyersCount)}</span> {buyersNoun}{' '}
                {t(
                  'ushbu toifani sotib oladi.',
                  `${row.buyersCount === 1 ? 'закупает' : 'закупают'} эту категорию.`,
                )}{' '}
                {t(
                  'Mahalliy ishlab chiqaruvchidan sotib olishga tayyor va kontaktini berishga rozilik berdi:',
                  'Готовы покупать у местного производителя и дали согласие на передачу контакта:',
                )}{' '}
                <span className="font-semibold tnum">{fmtNum(row.preordersCount)}</span> —{' '}
                {t('jami', 'суммарно')}{' '}
                <span className="font-semibold tnum">
                  {fmtNum(row.preorderVolume)} {unit}
                  {perMonth}
                </span>
                .
              </p>
              <p className="text-slate-500">
                {t(
                  "Xaridorlarning kontaktlari arizangiz tuman hokimligi ma'muri tomonidan ma'qullangandan so'ng beriladi.",
                  'Контакты покупателей передаются после одобрения вашей заявки администратором района.',
                )}
              </p>
            </div>
          </div>

          {row.nicheType === 'b2b' && (row.concentration ?? 0) > 0.5 && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
              <span>
                {t('Eng yirik xaridor hajmning', 'Крупнейший покупатель даёт')}{' '}
                <span className="font-semibold tnum">{fmtPct(row.concentration ?? 0)}</span>{' '}
                {t(
                  "ini beradi — bitta mijozga bog'lanib qolish xavfi bor.",
                  'объёма — риск зависимости от одного клиента.',
                )}
              </span>
            </div>
          )}
        </Card>
      </section>

      {/* ── Chetdan keltirish va narxlar / Откуда завозится и цены ────────── */}
      <section>
        <SectionTitle>
          {t('Qayerdan keltiriladi va narxlar', 'Откуда завозится и цены')}
        </SectionTitle>
        <Card className="p-5">
          {row.originTop.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {row.originTop.map((origin) => (
                <Badge key={origin} tone="slate">
                  <MapPin className="h-3 w-3" aria-hidden />
                  {origin}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              {t(
                "So'rovnomalarda chetdan keltirish yo'nalishlari ko'rsatilmagan.",
                'Направления завоза в анкетах не указаны.',
              )}
            </p>
          )}
          <dl className="mt-4 space-y-2 text-sm">
            {row.nicheType === 'b2b' ? (
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-slate-100 pt-2">
                <dt className="text-slate-500">
                  {t(
                    "Xarid narxi (ishlab chiqaruvchilar so'rovnomalari bo'yicha)",
                    'Закупочная цена (по анкетам производителей)',
                  )}
                </dt>
                <dd className="font-semibold text-slate-900 tnum">
                  {fmtMoney(row.medianPrice)}/{unit}
                </dd>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-slate-100 pt-2">
                  <dt className="text-slate-500">
                    {t("O'rtacha chakana narx", 'Средняя розничная цена')}
                  </dt>
                  <dd className="font-semibold text-slate-900 tnum">
                    {fmtMoney(row.medianPrice)}/{unit}
                  </dd>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-slate-100 pt-2">
                  <dt className="text-slate-500">
                    {t('Taxminiy xarid narxi', 'Ориентир закупочной цены')}
                  </dt>
                  <dd className="font-semibold text-slate-900 tnum">
                    {fmtMoney(row.medianPrice * settings.purchaseCoef)}/{unit}
                  </dd>
                </div>
              </>
            )}
          </dl>
        </Card>
      </section>

      {/* ── Kirish stsenariylari / Сценарии входа ─────────────────────────── */}
      <section>
        <SectionTitle>{t('Kirish stsenariylari', 'Сценарии входа')}</SectionTitle>
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-medium">{t('Stsenariy', 'Сценарий')}</th>
                  <th className="px-4 py-3 font-medium">
                    {t('Ishlab chiqarish hajmi', 'Объём производства')}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {t('Potensial tushum', 'Потенциальная выручка')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {[0.1, 0.3, 0.5].map((share) => (
                  <tr key={share} className="border-b border-slate-100 last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {t(
                        `Nishaning ${fmtPct(share)} ini egallash`,
                        `Занять ${fmtPct(share)} ниши`,
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700 tnum">
                      {fmtNum(row.gap * share)} {unit}
                      {perMonth}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900 tnum">
                      {fmtMoney(row.gapMoney * share)}
                      {perMonth}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* ── Imkoniyat indeksi / Индекс возможностей ───────────────────────── */}
      <section>
        <SectionTitle>
          {t(
            'Imkoniyat indeksi nimalardan tashkil topgan',
            'Из чего складывается Индекс возможностей',
          )}
        </SectionTitle>
        <Card className="space-y-4 p-5">
          {factorKeys.map((key) => {
            const value = row.factors[key]
            return (
              <div key={key}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-slate-700">{tl(FACTOR_LABELS[key])}</span>
                  <span className="text-slate-500 tnum">
                    {fmtPct(value)} · {t('vazn', 'вес')} {fmtPct(settings.weights[key])}
                  </span>
                </div>
                <ProgressBar value={value} tone={factorTone(value)} />
              </div>
            )
          })}
        </Card>
      </section>

      {/* ── Qo'llab-quvvatlash choralari / Меры поддержки ─────────────────── */}
      <section>
        <SectionTitle>
          {t("Yoshlar uchun qo'llab-quvvatlash choralari", 'Меры поддержки для молодёжи')}
        </SectionTitle>
        <Card className="p-5">
          <ul className="space-y-3">
            {SUPPORT_MEASURES.map((measure, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-slate-700">
                <span className="shrink-0 rounded-lg bg-emerald-50 p-2 text-emerald-600" aria-hidden>
                  {measure.icon}
                </span>
                <span className="pt-1.5">{tl(measure.text)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
            {t(
              "Ma'lumot uchun — shartlarni aniqlashtiring.",
              'Условия уточняйте — справочная информация.',
            )}
          </p>
        </Card>
      </section>

      {/* ── Pastki qism / Подвал ──────────────────────────────────────────── */}
      <p className="pb-4 text-center text-xs text-slate-500">
        {t(
          `${fmtNum(row.surveyedCount)} ta so'rovnoma ma'lumotlari asosida · qamrov ${fmtPct(row.coverage)}`,
          `Расчёт по данным ${fmtNum(row.surveyedCount)} ${plural(row.surveyedCount, 'анкеты', 'анкет', 'анкет')}, покрытие ${fmtPct(row.coverage)}`,
        )}{' '}
        · {t('davr', 'период')} {calc.period} · {t('versiya', 'версия')} {calc.version}
      </p>
    </div>
  )
}

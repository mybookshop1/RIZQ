// Biznes-reja ustasi (/plan) — profil → nisha tanlash → tayyor reja.
// Мастер бизнес-плана: профиль → подбор ниши → готовый план.
//
// Barcha raqamlar platformaning hisob-kitobidan olinadi (lib/plan.ts).
// Все цифры берутся из расчёта платформы.

import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Printer,
  Rocket,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import {
  categoryName,
  categoryUnit,
  districtName,
  useActiveRows,
  useI18n,
  useStore,
} from '../../store/useStore'
import { fmtMoney, fmtNum } from '../../lib/calc'
import { buildPlan, pickNiches, pickRegionNiches } from '../../lib/plan'
import { CONFIDENCE_LABELS } from '../../lib/labels'
import {
  Badge,
  Button,
  Card,
  ConfidenceBadge,
  EmptyState,
  Field,
  Input,
  NicheTypeBadge,
  PageHeader,
  ScoreRing,
  Segmented,
  Select,
  StatCard,
  Textarea,
} from '../../components/ui'
import type { NicheRow, NicheType, PlanPriority, PlanProfile, PlanScope, RegionNicheRow } from '../../types'

type Step = 'profile' | 'pick' | 'plan'

const TARGET_SHARES = ['0.1', '0.3', '0.5'] as const

export default function PlanWizard() {
  const { t, tl, lang } = useI18n()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const activeRows = useActiveRows()
  const regionRows = useStore((s) => s.calc?.region ?? [])
  const categories = useStore((s) => s.categories)
  const districts = useStore((s) => s.districts)
  const mahallas = useStore((s) => s.mahallas)
  const activeDistrictId = useStore((s) => s.activeDistrictId)
  const settings = useStore((s) => s.settings)
  const currentUser = useStore((s) => s.users.find((u) => u.id === s.currentUserId) ?? null)

  const canRegion = currentUser?.role === 'region' || currentUser?.role === 'admin'
  const queryScope = params.get('scope') === 'region' && canRegion ? 'region' : 'district'
  const queryCategory = params.get('category')
  const queryType = params.get('type') as NicheType | null

  // ── Profil / профиль ──────────────────────────────────────────────────────
  const [capital, setCapital] = useState('50000000')
  const [hasPremises, setHasPremises] = useState(false)
  const [hasEquipment, setHasEquipment] = useState(false)
  const [hasTransport, setHasTransport] = useState(false)
  const [teamSize, setTeamSize] = useState('2')
  const [experience, setExperience] = useState('')
  const [mahallaId, setMahallaId] = useState('')
  const [priority, setPriority] = useState<PlanPriority>('fastIncome')
  const [scope, setScope] = useState<PlanScope>(queryScope)
  const [targetShare, setTargetShare] = useState<string>('0.3')
  const [capitalError, setCapitalError] = useState<string | undefined>()

  const [step, setStep] = useState<Step>(queryCategory ? 'plan' : 'profile')
  const [chosen, setChosen] = useState<{ row?: NicheRow; regionRow?: RegionNicheRow } | null>(() => {
    if (!queryCategory) return null
    return {}
  })

  const districtMahallas = useMemo(
    () => mahallas.filter((m) => m.districtId === activeDistrictId),
    [mahallas, activeDistrictId],
  )

  const profile: PlanProfile = useMemo(
    () => ({
      capital: Number(capital) || 0,
      hasPremises,
      hasEquipment,
      hasTransport,
      teamSize: Number(teamSize) || 1,
      experience: experience.trim() || undefined,
      districtId: activeDistrictId,
      mahallaId: mahallaId || undefined,
      priority,
      scope,
      targetShare: Number(targetShare),
    }),
    [
      capital,
      hasPremises,
      hasEquipment,
      hasTransport,
      teamSize,
      experience,
      activeDistrictId,
      mahallaId,
      priority,
      scope,
      targetShare,
    ],
  )

  // ── Nisha tanlash / подбор ниш ────────────────────────────────────────────
  const suggestions = useMemo(() => {
    if (scope === 'region') return pickRegionNiches(regionRows, categories, profile, 3)
    return pickNiches(activeRows, categories, profile, 3)
  }, [scope, regionRows, activeRows, categories, profile])

  // Nisha query orqali kelgan bo'lsa
  const directRow = useMemo(() => {
    if (!queryCategory) return null
    if (scope === 'region') {
      const r = regionRows.find(
        (x) => x.categoryId === queryCategory && (!queryType || x.nicheType === queryType),
      )
      return r ? { regionRow: r } : null
    }
    const r = activeRows.find(
      (x) => x.categoryId === queryCategory && (!queryType || x.nicheType === queryType),
    )
    return r ? { row: r } : null
  }, [queryCategory, queryType, scope, regionRows, activeRows])

  const selected = chosen && (chosen.row || chosen.regionRow) ? chosen : directRow

  const plan = useMemo(() => {
    if (!selected) return null
    const categoryId = selected.regionRow?.categoryId ?? selected.row?.categoryId
    const category = categories.find((c) => c.id === categoryId)
    const district = districts.find((d) => d.id === activeDistrictId)
    if (!category || !district) return null
    return buildPlan({
      profile,
      category,
      row: selected.row,
      regionRow: selected.regionRow,
      purchaseCoef: settings.purchaseCoef,
      district,
      districtNames: selected.regionRow?.districtIds.map((id) => districtName({ districts }, id)),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, categories, districts, activeDistrictId, profile, settings.purchaseCoef, lang])

  const submitProfile = () => {
    if (!Number(capital) || Number(capital) <= 0) {
      setCapitalError(t("Boshlang'ich sarmoyani kiriting", 'Укажите стартовый капитал'))
      return
    }
    setCapitalError(undefined)
    setStep('pick')
  }

  // ── 1-bosqich: profil ─────────────────────────────────────────────────────
  if (step === 'profile') {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader
          title={t('Biznes-reja tuzish', 'Составление бизнес-плана')}
          subtitle={t(
            'Bir nechta savolga javob bering — platforma ma’lumotlari asosida siz uchun mos nisha tanlanadi va to‘liq biznes-reja shakllantiriladi',
            'Ответьте на несколько вопросов — по данным платформы подберётся ниша и сформируется полный бизнес-план',
          )}
        />

        <Card className="p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={t("Boshlang'ich sarmoya, so'm", 'Стартовый капитал, сум')}
              required
              error={capitalError}
              hint={t('masalan: 50 000 000', 'например: 50 000 000')}
            >
              <Input
                type="number"
                inputMode="numeric"
                value={capital}
                invalid={!!capitalError}
                onChange={(e) => setCapital(e.target.value)}
              />
            </Field>
            <Field label={t('Jamoa (kishi)', 'Команда (человек)')}>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                value={teamSize}
                onChange={(e) => setTeamSize(e.target.value)}
              />
            </Field>
          </div>

          <div className="mt-4">
            <div className="mb-2 text-sm font-medium text-slate-700">
              {t('Mavjud resurslar', 'Имеющиеся ресурсы')}
            </div>
            <div className="flex flex-wrap gap-3">
              {[
                { v: hasPremises, set: setHasPremises, label: t('Bino / joy bor', 'Есть помещение') },
                { v: hasEquipment, set: setHasEquipment, label: t('Uskuna bor', 'Есть оборудование') },
                { v: hasTransport, set: setHasTransport, label: t('Transport bor', 'Есть транспорт') },
              ].map((item, i) => (
                <label
                  key={i}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3"
                >
                  <input
                    type="checkbox"
                    checked={item.v}
                    onChange={(e) => item.set(e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-brand-600"
                  />
                  <span className="text-sm">{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={t('Mahalla', 'Махалля')}>
              <Select value={mahallaId} onChange={(e) => setMahallaId(e.target.value)}>
                <option value="">{t('Tanlanmagan', 'Не выбрано')}</option>
                {districtMahallas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {lang === 'ru' ? (m.nameRu ?? m.name) : m.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('Tajriba va kasb', 'Опыт и профессия')}>
              <Input
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder={t(
                  'masalan: qurilishda ishlagan',
                  'например: работал на стройке',
                )}
              />
            </Field>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-sm font-medium text-slate-700">
                {t('Ustuvorlik', 'Приоритет')}
              </div>
              <Segmented<PlanPriority>
                value={priority}
                onChange={setPriority}
                options={[
                  { value: 'fastIncome', label: t('Tez daromad', 'Быстрый доход') },
                  { value: 'scale', label: t('Kattaroq masshtab', 'Больший масштаб') },
                ]}
              />
            </div>
            <div>
              <div className="mb-1.5 text-sm font-medium text-slate-700">
                {t('Nishani egallash maqsadi', 'Целевая доля ниши')}
              </div>
              <Segmented<string>
                value={targetShare}
                onChange={setTargetShare}
                options={TARGET_SHARES.map((v) => ({
                  value: v,
                  label: `${Math.round(Number(v) * 100)}%`,
                }))}
              />
            </div>
          </div>

          {canRegion && (
            <div className="mt-4">
              <div className="mb-1.5 text-sm font-medium text-slate-700">{t('Miqyos', 'Масштаб')}</div>
              <Segmented<PlanScope>
                value={scope}
                onChange={setScope}
                options={[
                  { value: 'district', label: t('Tuman', 'Район') },
                  { value: 'region', label: t('Viloyat', 'Область') },
                ]}
              />
              <p className="mt-1.5 text-xs text-slate-500">
                {t(
                  'Viloyat miqyosida bir nechta tuman talabi birlashtiriladi — quvvat va sarmoya kattaroq bo‘ladi.',
                  'В областном масштабе объединяется спрос нескольких районов — мощность и вложения выше.',
                )}
              </p>
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <Button size="lg" onClick={submitProfile}>
              <Sparkles className="h-4 w-4" aria-hidden />
              {t('Nishalarni tanlash', 'Подобрать ниши')}
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  // ── 2-bosqich: nisha tanlash ──────────────────────────────────────────────
  if (step === 'pick') {
    const why = (factors: { M: number; W: number; C: number; T: number; E: number }) => {
      const reasons: string[] = []
      if (factors.M > 0.6) reasons.push(t('katta bozor hajmi', 'большой объём рынка'))
      if (factors.W > 0.6) reasons.push(t('xaridorlar tayyor', 'покупатели готовы'))
      if (factors.C > 0.5) reasons.push(t('raqobat kam', 'мало конкурентов'))
      if (factors.E > 0.6) reasons.push(t('kirish oson', 'низкий порог входа'))
      return reasons.length > 0 ? reasons.join(' · ') : t('barqaror talab', 'стабильный спрос')
    }

    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader
          title={t('Siz uchun mos nishalar', 'Подходящие вам ниши')}
          subtitle={t(
            `Sarmoya ${fmtMoney(profile.capital)} · ${scope === 'region' ? 'viloyat miqyosi' : districtName({ districts }, activeDistrictId)}`,
            `Капитал ${fmtMoney(profile.capital)} · ${scope === 'region' ? 'масштаб области' : districtName({ districts }, activeDistrictId)}`,
          )}
          actions={
            <Button variant="ghost" onClick={() => setStep('profile')}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t('Profilni o‘zgartirish', 'Изменить профиль')}
            </Button>
          }
        />

        {suggestions.length === 0 ? (
          <EmptyState
            title={t('Mos nisha topilmadi', 'Подходящих ниш не найдено')}
            description={t(
              'Sarmoya miqdorini oshiring yoki ustuvorlikni o‘zgartiring — shundan so‘ng tanlov kengayadi.',
              'Увеличьте капитал или измените приоритет — тогда выбор расширится.',
            )}
            action={
              <Button variant="secondary" onClick={() => setStep('profile')}>
                {t('Profilga qaytish', 'Вернуться к профилю')}
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4">
            {suggestions.map((row) => {
              const isRegion = 'districtIds' in row
              const factors = isRegion
                ? { M: 0.7, W: 0.6, C: 0.5, T: 0.8, E: 0.6 }
                : (row as NicheRow).factors
              return (
                <Card key={`${row.nicheType}-${row.categoryId}`} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start gap-4">
                    <ScoreRing score={row.score} size={72} />
                    <div className="min-w-0 flex-1">
                      <div className="text-lg font-semibold text-slate-900">
                        {categoryName({ categories }, row.categoryId)}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <NicheTypeBadge type={row.nicheType} />
                        <ConfidenceBadge level={row.confidence} />
                        {isRegion && (
                          <Badge tone="violet">
                            {(row as RegionNicheRow).districtIds.length} {t('tuman', 'р-нов')}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                        <div>
                          <div className="text-slate-500">{t('Mavjud bozor', 'Доступный рынок')}</div>
                          <div className="font-semibold tnum">{fmtMoney(row.availableMoney)}</div>
                        </div>
                        <div>
                          <div className="text-slate-500">{t('Xaridorlar', 'Покупатели')}</div>
                          <div className="font-semibold tnum">{fmtNum(row.buyersCount)}</div>
                        </div>
                        <div>
                          <div className="text-slate-500">
                            {t('Oldindan buyurtma', 'Предзаказы')}
                          </div>
                          <div className="font-semibold tnum">{fmtNum(row.preordersCount)}</div>
                        </div>
                      </div>
                      <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                        <span className="font-medium text-slate-800">
                          {t('Nima uchun bu nisha? ', 'Почему эта ниша? ')}
                        </span>
                        {why(factors)}
                      </div>
                    </div>
                    <Button
                      onClick={() => {
                        setChosen(isRegion ? { regionRow: row as RegionNicheRow } : { row: row as NicheRow })
                        setStep('plan')
                      }}
                    >
                      <Rocket className="h-4 w-4" aria-hidden />
                      {t('Biznes-reja tuzish', 'Составить план')}
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ── 3-bosqich: tayyor reja ────────────────────────────────────────────────
  if (!plan) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          title={t('Reja shakllantirilmadi', 'План не сформирован')}
          description={t(
            'Nisha topilmadi yoki hisob-kitob yangilangan. Qaytadan urinib ko‘ring.',
            'Ниша не найдена или расчёт обновлён. Попробуйте снова.',
          )}
          action={
            <Button onClick={() => setStep('profile')}>{t('Boshidan', 'Сначала')}</Button>
          }
        />
      </div>
    )
  }

  const f = plan.finance
  const unit = categoryUnit({ categories }, plan.categoryId)

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={t('Biznes-reja', 'Бизнес-план')}
        subtitle={categoryName({ categories }, plan.categoryId)}
        actions={
          <>
            <Button
              variant="ghost"
              className="print:hidden"
              onClick={() => {
                setChosen(null)
                setStep('pick')
              }}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t('Boshqa nisha', 'Другая ниша')}
            </Button>
            <Button variant="secondary" className="print:hidden" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden />
              {t('Chop etish', 'Печать')}
            </Button>
          </>
        }
      />

      <Card className="mb-5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <NicheTypeBadge type={plan.nicheType} />
          <ConfidenceBadge level={plan.market.confidence} />
          <Badge tone={plan.scope === 'region' ? 'violet' : 'blue'}>
            {plan.scope === 'region'
              ? t('viloyat miqyosi', 'масштаб области')
              : districtName({ districts }, plan.districtId)}
          </Badge>
          <Badge tone="slate">
            {t(`nishaning ${Math.round(plan.profile.targetShare * 100)}%`, `${Math.round(plan.profile.targetShare * 100)}% ниши`)}
          </Badge>
        </div>
      </Card>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard
          tone="blue"
          icon={<Wallet className="h-5 w-5" />}
          label={t('Kapital xarajatlar', 'Капзатраты')}
          value={fmtMoney(f.capex)}
        />
        <StatCard
          tone="green"
          icon={<TrendingUp className="h-5 w-5" />}
          label={t('Oylik tushum', 'Выручка в месяц')}
          value={fmtMoney(f.revenue)}
        />
        <StatCard
          tone={f.netProfit > 0 ? 'green' : 'red'}
          icon={<Banknote className="h-5 w-5" />}
          label={t('Sof foyda', 'Чистая прибыль')}
          value={fmtMoney(f.netProfit)}
          sub={t('oyiga', 'в месяц')}
        />
        <StatCard
          tone="amber"
          icon={<CheckCircle2 className="h-5 w-5" />}
          label={t('Qoplanish muddati', 'Окупаемость')}
          value={f.paybackMonths > 0 ? `${f.paybackMonths} ${t('oy', 'мес')}` : '—'}
        />
        <StatCard
          tone="slate"
          icon={<Users className="h-5 w-5" />}
          label={t('Ishchilar', 'Работников')}
          value={fmtNum(f.workersNeeded)}
          sub={t(`${fmtNum(f.targetVolume)} ${unit}/oy`, `${fmtNum(f.targetVolume)} ед./мес`)}
        />
      </div>

      {/* Moliyaviy model */}
      <Card className="mb-5 p-4 sm:p-5">
        <h2 className="mb-3 font-semibold text-slate-900">
          {t('Moliyaviy model', 'Финансовая модель')}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <tbody>
              {[
                [t('Oylik tushum', 'Выручка в месяц'), fmtMoney(f.revenue)],
                [t("O'zgaruvchan xarajatlar", 'Переменные затраты'), fmtMoney(f.variableCosts)],
                [t('Doimiy xarajatlar', 'Постоянные затраты'), fmtMoney(f.fixedCosts)],
                [t('Yalpi foyda', 'Валовая прибыль'), fmtMoney(f.grossProfit)],
                [t('Kredit ehtiyoji', 'Потребность в кредите'), fmtMoney(f.loanAmount)],
                [t("Oylik kredit to'lovi", 'Платёж по кредиту'), fmtMoney(f.monthlyLoanPayment)],
                [t('Sof foyda', 'Чистая прибыль'), fmtMoney(f.netProfit)],
                [
                  t('Zararsizlik nuqtasi', 'Точка безубыточности'),
                  `${fmtNum(f.breakEvenVolume)} ${unit}/${t('oy', 'мес')}`,
                ],
                [t('Sotuv narxi', 'Цена продажи'), `${fmtMoney(f.pricePerUnit)}/${unit}`],
              ].map(([label, value], i) => (
                <tr key={i} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-3 text-slate-600">{label}</td>
                  <td className="py-2 text-right font-semibold tnum">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Reja bo'limlari */}
      <div className="mb-5 grid gap-4">
        {plan.sections.map((s, i) => (
          <Card key={i} className="p-4 sm:p-5">
            <h3 className="mb-2 font-semibold text-slate-900">
              {lang === 'ru' ? s.titleRu : s.titleUz}
            </h3>
            <p className="text-sm leading-relaxed text-slate-600">
              {lang === 'ru' ? s.bodyRu : s.bodyUz}
            </p>
          </Card>
        ))}
      </div>

      {/* Xaridorlar */}
      <Card className="mb-5 p-4 sm:p-5">
        <h3 className="mb-2 font-semibold text-slate-900">{t('Xaridorlar', 'Покупатели')}</h3>
        <p className="text-sm text-slate-600">
          {t(
            `${fmtNum(plan.market.buyersCount)} ta xaridor bu toifani muntazam sotib oladi, ulardan ${fmtNum(plan.market.preordersCount)} tasi mahalliy ishlab chiqaruvchi bilan ishlashga tayyor va kontaktini berishga rozilik bergan.`,
            `${fmtNum(plan.market.buyersCount)} покупателей регулярно закупают эту категорию, из них ${fmtNum(plan.market.preordersCount)} готовы работать с местным производителем и дали согласие на контакт.`,
          )}
        </p>
        <p className="mt-2 text-sm text-slate-500">
          {t(
            'Kontaktlar ro‘yxati ariza tuman hokimligi tomonidan ma’qullangandan so‘ng ochiladi.',
            'Список контактов открывается после одобрения заявки хокимиятом района.',
          )}
        </p>
      </Card>

      {/* Qo'llab-quvvatlash */}
      <Card className="mb-5 p-4 sm:p-5">
        <h3 className="mb-2 font-semibold text-slate-900">
          {t("Qo'llab-quvvatlash choralari", 'Меры поддержки')}
        </h3>
        <ul className="space-y-1.5 text-sm text-slate-600">
          {plan.supportMeasures.map((m, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-brand-600">•</span>
              {m}
            </li>
          ))}
        </ul>
      </Card>

      {/* Xavflar */}
      <Card className="mb-5 p-4 sm:p-5">
        <h3 className="mb-2 font-semibold text-slate-900">{t('Xavflar', 'Риски')}</h3>
        <ul className="space-y-2 text-sm text-slate-600">
          {plan.risks.map((r, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-amber-500">•</span>
              {lang === 'ru' ? r.ru : r.uz}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mb-5 p-4 text-xs text-slate-500 sm:p-5">
        {t(
          `Barcha raqamlar platformaning hisob-kitobidan olingan · davr ${settings.period} · ma'lumot ishonchliligi: ${tl(CONFIDENCE_LABELS[plan.market.confidence])} · reja sanasi ${plan.createdAt}`,
          `Все цифры взяты из расчёта платформы · период ${settings.period} · достоверность: ${tl(CONFIDENCE_LABELS[plan.market.confidence])} · дата плана ${plan.createdAt}`,
        )}
      </Card>

      <div className="print:hidden">
        <Button
          size="lg"
          className="w-full sm:w-auto"
          onClick={() => navigate(`/apply/${plan.nicheType}/${plan.categoryId}`)}
        >
          <Rocket className="h-4 w-4" aria-hidden />
          {t('Ariza topshirish', 'Подать заявку')}
        </Button>
      </div>
    </div>
  )
}

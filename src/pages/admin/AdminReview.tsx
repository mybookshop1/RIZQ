// Anketani boshqaruvchi tomonidan tekshirish — /admin/review/:kind/:surveyId (kind = outlet | producer).
// Проверка анкеты админом — /admin/review/:kind/:surveyId (kind = outlet | producer).

import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Check, Minus, Undo2 } from 'lucide-react'
import AdminNav from '../../components/AdminNav'
import {
  useStore,
  useI18n,
  categoryName,
  mahallaName,
  outletTypeName,
  userName,
} from '../../store/useStore'
import { outletSurveyFlags, producerSurveyFlags } from '../../lib/flags'
import { fmtDateShort } from '../../lib/i18n'
import { fmtMoney, fmtNum, fmtPct } from '../../lib/calc'
import {
  PRODUCER_PROBLEM_OPTIONS,
  READINESS_LABELS,
  SALES_HEALTH_LABELS,
  SOURCE_TYPE_LABELS,
  SUPPLY_PROBLEM_OPTIONS,
  SURVEY_STATUS_LABELS,
  problemLabel,
  unitLabel,
} from '../../lib/labels'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  ProgressBar,
  Textarea,
  type BadgeTone,
} from '../../components/ui'
import type { SupplySource, SurveyStatus } from '../../types'

const STATUS_TONE: Record<SurveyStatus, BadgeTone> = {
  draft: 'slate',
  submitted: 'blue',
  returned: 'amber',
  verified: 'green',
}

function SourcesCell({ sources }: { sources: SupplySource[] }) {
  const { tl } = useI18n()
  if (sources.length === 0) return <span className="text-slate-400">—</span>
  return (
    <div className="space-y-0.5">
      {sources.map((s, i) => (
        <div key={i} className="whitespace-nowrap text-slate-600">
          {tl(SOURCE_TYPE_LABELS[s.type])}
          {s.origin ? ` (${s.origin})` : ''} — <span className="tnum">{fmtPct(s.share)}</span>
        </div>
      ))}
    </div>
  )
}

function ConsentCell({ consent }: { consent: boolean }) {
  const { t } = useI18n()
  return consent ? (
    <span title={t('Kontaktni berishga rozilik bor', 'Согласие на передачу контакта есть')}>
      <Check
        className="h-4 w-4 text-emerald-600"
        aria-label={t('Rozilik bor', 'Согласие есть')}
      />
    </span>
  ) : (
    <span title={t("Kontaktni berishga rozilik yo'q", 'Согласия на передачу контакта нет')}>
      <Minus
        className="h-4 w-4 text-slate-400"
        aria-label={t("Rozilik yo'q", 'Согласия нет')}
      />
    </span>
  )
}

const TH_CLASS = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500'
const TD_CLASS = 'px-3 py-2.5 align-top text-sm'

export default function AdminReview() {
  const navigate = useNavigate()
  const params = useParams<{ kind: string; surveyId: string }>()
  const kind = params.kind === 'outlet' || params.kind === 'producer' ? params.kind : null

  const { t, tl, lang } = useI18n()
  const state = useStore()
  const {
    outletSurveys,
    producerSurveys,
    outlets,
    producers,
    setOutletSurveyStatus,
    setProducerSurveyStatus,
  } = state

  const [returnOpen, setReturnOpen] = useState(false)
  const [comment, setComment] = useState('')
  const [commentError, setCommentError] = useState<string | undefined>()

  const outletSurvey =
    kind === 'outlet' ? outletSurveys.find((s) => s.id === params.surveyId) : undefined
  const producerSurvey =
    kind === 'producer' ? producerSurveys.find((s) => s.id === params.surveyId) : undefined
  const survey = outletSurvey ?? producerSurvey

  if (!kind || !survey) {
    return (
      <div>
        <AdminNav />
        <EmptyState
          title={t('Anketa topilmadi', 'Анкета не найдена')}
          description={t(
            "Ehtimol, u o'chirilgan yoki havola eskirgan.",
            'Возможно, она была удалена или ссылка устарела.',
          )}
          action={
            <Button variant="secondary" onClick={() => navigate('/admin')}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t('Tekshiruv navbatiga', 'К очереди проверки')}
            </Button>
          }
        />
      </div>
    )
  }

  const outlet = outletSurvey ? outlets.find((o) => o.id === outletSurvey.outletId) : undefined
  const producer = producerSurvey
    ? producers.find((p) => p.id === producerSurvey.producerId)
    : undefined

  const producerIndustry = producer
    ? (lang === 'ru' ? producer.industryRu ?? producer.industry : producer.industry)
    : '—'

  const objectName = outletSurvey
    ? outlet?.name ?? outletSurvey.outletId
    : producer?.name ?? producerSurvey!.producerId
  const objectMeta = outletSurvey
    ? `${outlet ? outletTypeName(state, outlet.outletTypeId) : '—'} · ${t('mahalla', 'махалля')} ${mahallaName(state, outlet?.mahallaId)}`
    : `${producerIndustry} · ${t('mahalla', 'махалля')} ${mahallaName(state, producer?.mahallaId)}`

  const flags = outletSurvey
    ? outletSurveyFlags(outletSurvey, outletSurveys, outlets)
    : producerSurveyFlags(producerSurvey!)

  const setStatus = (status: SurveyStatus, c?: string) => {
    if (kind === 'outlet') setOutletSurveyStatus(survey.id, status, c)
    else setProducerSurveyStatus(survey.id, status, c)
  }

  const handleAccept = () => {
    setStatus('verified')
    navigate('/admin')
  }

  const handleReturn = () => {
    if (!comment.trim()) {
      setCommentError(t('Qaytarish sababini yozing', 'Укажите, что модератору нужно исправить'))
      return
    }
    setStatus('returned', comment.trim())
    navigate('/admin')
  }

  return (
    <div>
      <AdminNav />

      <PageHeader
        title={t('Anketani tekshirish', 'Проверка анкеты')}
        subtitle={
          kind === 'outlet'
            ? t(
                "Savdo nuqtasi anketasi: sotuv hajmlari, ta'minot manbalari, mahalliy mahsulotni sotib olishga tayyorlik.",
                'Анкета торговой точки: объёмы продаж, источники поставок, готовность покупать местное.',
              )
            : t(
                "Ishlab chiqaruvchini ro'yxatga olish: mahsulot, quvvat va B2B nishalari uchun xom ashyo.",
                'Перепись производителя: продукция, мощности и сырьё для B2B-ниш.',
              )
        }
      />

      {/* Sarlavha: obyekt, moderator, holat / Шапка: объект, модератор, статус */}
      <Card className="mb-6 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {kind === 'outlet' ? (
                <Badge tone="blue">{t('Nuqta', 'Точка')}</Badge>
              ) : (
                <Badge tone="violet">{t('Ishlab chiqaruvchi', 'Производитель')}</Badge>
              )}
              <h2 className="text-lg font-bold text-slate-900">{objectName}</h2>
            </div>
            <div className="mt-1 text-sm text-slate-500">{objectMeta}</div>
            <div className="mt-1 text-sm text-slate-500">
              {t('Moderator: ', 'Модератор: ')}
              {userName(state, survey.moderatorId)} ·{' '}
              <span className="tnum">{fmtDateShort(survey.createdAt)}</span>
              {t(' · davr ', ' · период ')}
              {survey.period}
            </div>
            {survey.status === 'returned' && survey.returnComment && (
              <div className="mt-2 text-sm italic text-amber-700">
                {t('Qaytarish izohi: ', 'Комментарий при возврате: ')}«{survey.returnComment}»
              </div>
            )}
          </div>
          <Badge tone={STATUS_TONE[survey.status]}>{tl(SURVEY_STATUS_LABELS[survey.status])}</Badge>
        </div>
      </Card>

      {/* Sifat bo'yicha avtomatik belgilar / Автофлаги качества */}
      {flags.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4" role="alert">
          <div className="flex items-center gap-2 font-semibold text-amber-900">
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" aria-hidden />
            {t(
              "Sifat bo'yicha avtomatik belgilar — qabul qilishdan oldin tekshiring",
              'Автоматические флаги качества — проверьте перед принятием',
            )}
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-9 text-sm text-amber-800">
            {flags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Nuqta anketasi / Анкета точки ── */}
      {outletSurvey && (
        <section>
          <h3 className="mb-3 text-base font-semibold text-slate-900">
            {t('Tovar qatorlari', 'Товарные строки')}
            <span className="font-normal text-slate-400 tnum"> · {outletSurvey.lines.length}</span>
          </h3>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className={TH_CLASS}>{t('Toifa', 'Категория')}</th>
                    <th className={TH_CLASS}>{t('Oylik hajm', 'Объём/мес')}</th>
                    <th className={TH_CLASS}>{t('Narx', 'Цена')}</th>
                    <th className={TH_CLASS}>{t('Manbalar', 'Источники')}</th>
                    <th className={TH_CLASS}>{t('Qanday sotiladi', 'Как продаётся')}</th>
                    <th className={TH_CLASS}>
                      {t('Mahalliyga tayyorlik', 'Готовность покупать местное')}
                    </th>
                    <th className={TH_CLASS}>{t('Istalgan hajm', 'Желаемый объём')}</th>
                    <th className={TH_CLASS}>{t('Kontakt', 'Контакт')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {outletSurvey.lines.map((line) => (
                    <tr key={line.id}>
                      <td className={`${TD_CLASS} font-medium text-slate-900`}>
                        {categoryName(state, line.categoryId)}
                      </td>
                      <td className={`${TD_CLASS} whitespace-nowrap text-slate-700`}>
                        <span className="tnum">{fmtNum(line.monthlyVolume)}</span>{' '}
                        {unitLabel(line.unit)}
                      </td>
                      <td className={`${TD_CLASS} whitespace-nowrap text-slate-700 tnum`}>
                        {fmtMoney(line.avgPrice)}
                      </td>
                      <td className={TD_CLASS}>
                        <SourcesCell sources={line.sources} />
                      </td>
                      <td className={`${TD_CLASS} text-slate-600`}>
                        {tl(SALES_HEALTH_LABELS[line.salesHealth])}
                      </td>
                      <td className={`${TD_CLASS} text-slate-600`}>
                        {tl(READINESS_LABELS[line.readyToBuyLocal])}
                      </td>
                      <td className={`${TD_CLASS} whitespace-nowrap text-slate-700`}>
                        {line.desiredLocalVolume != null ? (
                          <>
                            <span className="tnum">{fmtNum(line.desiredLocalVolume)}</span>{' '}
                            {unitLabel(line.unit)}
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className={TD_CLASS}>
                        <ConsentCell consent={line.consentShareContact} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {outletSurvey.openAnswer && (
            <Card className="mt-4 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {t('«Tumanda nima yetishmaydi?»', '«Чего не хватает в районе?»')}
              </div>
              <blockquote className="mt-1.5 border-l-4 border-brand-500 pl-3 text-sm italic text-slate-700">
                {outletSurvey.openAnswer}
              </blockquote>
            </Card>
          )}
        </section>
      )}

      {/* ── Ishlab chiqaruvchini ro'yxatga olish / Перепись производителя ── */}
      {producerSurvey && (
        <div className="space-y-6">
          <section>
            <h3 className="mb-3 text-base font-semibold text-slate-900">
              {t('Mahsulot', 'Продукция')}
              <span className="font-normal text-slate-400 tnum">
                {' '}
                · {producerSurvey.lines.length}
              </span>
            </h3>
            {producerSurvey.lines.length === 0 ? (
              <EmptyState
                title={t("Mahsulot ko'rsatilmagan", 'Продукция не указана')}
                description={t(
                  "Moderator «nima ishlab chiqaradi» blokini to'ldirmagan — anketani qayta ishlashga qaytaring.",
                  'Модератор не заполнил блок «что производит» — верните анкету на доработку.',
                )}
              />
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[880px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className={TH_CLASS}>{t('Toifa', 'Категория')}</th>
                        <th className={TH_CLASS}>{t('Oylik ishlab chiqarish', 'Выпуск/мес')}</th>
                        <th className={TH_CLASS}>{t('Oylik quvvat', 'Мощность/мес')}</th>
                        <th className={TH_CLASS}>{t('Yuklama', 'Загрузка')}</th>
                        <th className={TH_CLASS}>
                          {t('Tuman ichida sotuv ulushi', 'Доля продаж в районе')}
                        </th>
                        <th className={TH_CLASS}>{t('Kimga sotadi', 'Кому продаёт')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {producerSurvey.lines.map((line) => {
                        const load = line.maxCapacity > 0 ? line.actualOutput / line.maxCapacity : 0
                        return (
                          <tr key={line.id}>
                            <td className={`${TD_CLASS} font-medium text-slate-900`}>
                              {categoryName(state, line.categoryId)}
                            </td>
                            <td className={`${TD_CLASS} whitespace-nowrap text-slate-700`}>
                              <span className="tnum">{fmtNum(line.actualOutput)}</span>{' '}
                              {unitLabel(line.unit)}
                            </td>
                            <td className={`${TD_CLASS} whitespace-nowrap text-slate-700`}>
                              <span className="tnum">{fmtNum(line.maxCapacity)}</span>{' '}
                              {unitLabel(line.unit)}
                            </td>
                            <td className={TD_CLASS}>
                              <div className="flex w-36 items-center gap-2">
                                <ProgressBar
                                  value={load}
                                  tone={load >= 0.9 ? 'red' : load >= 0.7 ? 'amber' : 'green'}
                                  className="flex-1"
                                />
                                <span className="shrink-0 text-xs text-slate-600 tnum">
                                  {fmtPct(load)}
                                </span>
                              </div>
                            </td>
                            <td className={`${TD_CLASS} text-slate-700 tnum`}>
                              {fmtPct(line.inDistrictShare)}
                            </td>
                            <td className={`${TD_CLASS} text-slate-600`}>
                              {line.sellsTo ?? <span className="text-slate-400">—</span>}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </section>

          <section>
            <h3 className="mb-3 text-base font-semibold text-slate-900">
              {t('Xom ashyo va butlovchilar', 'Сырьё и комплектующие')}
              <span className="font-normal text-slate-400 tnum">
                {' '}
                · {producerSurvey.inputs.length}
              </span>
            </h3>
            {producerSurvey.inputs.length === 0 ? (
              <EmptyState
                title={t("Xom ashyo bloki to'ldirilmagan", 'Блок сырья не заполнен')}
                description={t(
                  "«Nimadan ishlab chiqariladi» ma'lumotisiz B2B nishalar hisoblanmaydi — anketani qayta ishlashga qaytaring.",
                  'Без данных «из чего производят» B2B-ниши не рассчитываются — верните анкету на доработку.',
                )}
              />
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className={TH_CLASS}>{t('Xom ashyo', 'Сырьё')}</th>
                        <th className={TH_CLASS}>{t('Oylik hajm', 'Объём/мес')}</th>
                        <th className={TH_CLASS}>{t('Narx', 'Цена')}</th>
                        <th className={TH_CLASS}>{t('Qayerdan', 'Откуда')}</th>
                        <th className={TH_CLASS}>
                          {t("Ta'minot muammolari", 'Проблемы поставок')}
                        </th>
                        <th className={TH_CLASS}>
                          {t('Mahalliyga tayyorlik', 'Готовность к местному')}
                        </th>
                        <th className={TH_CLASS}>{t('Istalgan hajm', 'Желаемый объём')}</th>
                        <th className={TH_CLASS}>{t('Kontakt', 'Контакт')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {producerSurvey.inputs.map((line) => (
                        <tr key={line.id}>
                          <td className={`${TD_CLASS} font-medium text-slate-900`}>
                            {line.categoryId
                              ? categoryName(state, line.categoryId)
                              : line.freeName ?? '—'}
                          </td>
                          <td className={`${TD_CLASS} whitespace-nowrap text-slate-700`}>
                            <span className="tnum">{fmtNum(line.monthlyVolume)}</span>{' '}
                            {unitLabel(line.unit)}
                          </td>
                          <td className={`${TD_CLASS} whitespace-nowrap text-slate-700 tnum`}>
                            {line.approxPrice != null ? (
                              fmtMoney(line.approxPrice)
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className={TD_CLASS}>
                            <SourcesCell sources={line.sources} />
                          </td>
                          <td className={`${TD_CLASS} text-slate-600`}>
                            {line.supplyProblems.length > 0 ? (
                              line.supplyProblems
                                .map((p) => problemLabel(SUPPLY_PROBLEM_OPTIONS, p))
                                .join(', ')
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className={`${TD_CLASS} text-slate-600`}>
                            {tl(READINESS_LABELS[line.wantLocalSupplier])}
                          </td>
                          <td className={`${TD_CLASS} whitespace-nowrap text-slate-700`}>
                            {line.desiredLocalVolume != null ? (
                              <>
                                <span className="tnum">{fmtNum(line.desiredLocalVolume)}</span>{' '}
                                {unitLabel(line.unit)}
                              </>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className={TD_CLASS}>
                            <ConsentCell consent={line.consentShareContact} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </section>

          {(producerSurvey.readyToExpand != null ||
            (producerSurvey.problems && producerSurvey.problems.length > 0)) && (
            <Card className="p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {producerSurvey.readyToExpand != null &&
                  (producerSurvey.readyToExpand ? (
                    <Badge tone="green">{t('Kengaytirishga tayyor', 'Готов расширяться')}</Badge>
                  ) : (
                    <Badge tone="slate">
                      {t('Kengaytirish rejalashtirilmagan', 'Расширение не планирует')}
                    </Badge>
                  ))}
                {producerSurvey.problems && producerSurvey.problems.length > 0 && (
                  <>
                    <span className="text-slate-500">{t('Muammolar:', 'Проблемы:')}</span>
                    {producerSurvey.problems.map((p) => (
                      <Badge key={p} tone="amber">
                        {problemLabel(PRODUCER_PROBLEM_OPTIONS, p)}
                      </Badge>
                    ))}
                  </>
                )}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Amallar paneli / Панель действий */}
      <div className="sticky bottom-0 z-10 mt-8 pb-3">
        <Card className="flex flex-wrap items-center gap-2 p-3 shadow-card-hover">
          <Button variant="ghost" onClick={() => navigate('/admin')}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {t('Orqaga', 'Назад')}
          </Button>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setComment('')
                setCommentError(undefined)
                setReturnOpen(true)
              }}
            >
              <Undo2 className="h-4 w-4" aria-hidden />
              {t('Izoh bilan qaytarish', 'Вернуть с комментарием')}
            </Button>
            {survey.status !== 'verified' && (
              <Button variant="success" onClick={handleAccept}>
                <Check className="h-4 w-4" aria-hidden />
                {t('Qabul qilish', 'Принять')}
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Qaytarish oynasi / Модалка возврата */}
      <Modal
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        title={t('Anketani moderatorga qaytarish', 'Вернуть анкету модератору')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReturnOpen(false)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button onClick={handleReturn}>
              <Undo2 className="h-4 w-4" aria-hidden />
              {t('Anketani qaytarish', 'Вернуть анкету')}
            </Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-slate-600">
          {t('«', 'Анкета «')}
          {objectName}
          {t(
            "» anketasi «Qaytarilgan» holatiga o'tadi, moderator ",
            '» получит статус «Возвращена», а модератор ',
          )}
          {userName(state, survey.moderatorId)}
          {t(" sizning izohingizni ko'radi.", ' увидит ваш комментарий.')}
        </p>
        <Field
          label={t('Moderator uchun izoh', 'Комментарий для модератора')}
          required
          error={commentError}
        >
          <Textarea
            value={comment}
            onChange={(e) => {
              setComment(e.target.value)
              if (commentError) setCommentError(undefined)
            }}
            placeholder={t(
              "Masalan: sement bo'yicha hajmni tekshiring — raqamlarda xatolik bordek",
              'Например: проверьте объём по цементу — похоже на ошибку в цифрах',
            )}
            required
          />
        </Field>
      </Modal>
    </div>
  )
}

// Anketalarni tekshirish navbati — boshqaruv kabinetining bosh sahifasi (/admin).
// Очередь проверки анкет — главная страница админ-кабинета (/admin).

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ClipboardCheck, RefreshCw, Undo2 } from 'lucide-react'
import AdminNav from '../../components/AdminNav'
import { useStore, useI18n, userName } from '../../store/useStore'
import { outletSurveyFlags, producerSurveyFlags } from '../../lib/flags'
import { fmtDateShort } from '../../lib/i18n'
import { fmtNum } from '../../lib/calc'
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from '../../components/ui'

/** Ruscha ko'plik shakllari / Русские формы множественного числа. */
function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

interface QueueItem {
  kind: 'outlet' | 'producer'
  id: string
  title: string
  moderatorId: string
  createdAt: string
  linesLabel: string
  flags: string[]
  returnComment?: string
}

export default function AdminQueue() {
  const navigate = useNavigate()
  const { t, lang } = useI18n()
  const outletSurveys = useStore((s) => s.outletSurveys)
  const producerSurveys = useStore((s) => s.producerSurveys)
  const outlets = useStore((s) => s.outlets)
  const producers = useStore((s) => s.producers)
  const users = useStore((s) => s.users)
  const calc = useStore((s) => s.calc)
  const settings = useStore((s) => s.settings)
  const recalcAndPublish = useStore((s) => s.recalcAndPublish)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [publishedVersion, setPublishedVersion] = useState<number | null>(null)

  const verifiedOutletCount = outletSurveys.filter((x) => x.status === 'verified').length
  const verifiedProducerCount = producerSurveys.filter((x) => x.status === 'verified').length
  const nextVersion = (calc?.version ?? 0) + 1

  const buildItems = (status: 'submitted' | 'returned'): QueueItem[] => {
    const items: QueueItem[] = []
    for (const survey of outletSurveys) {
      if (survey.status !== status) continue
      const outlet = outlets.find((o) => o.id === survey.outletId)
      const n = survey.lines.length
      items.push({
        kind: 'outlet',
        id: survey.id,
        title: outlet?.name ?? survey.outletId,
        moderatorId: survey.moderatorId,
        createdAt: survey.createdAt,
        linesLabel: t(
          `${fmtNum(n)} ta tovar qatori`,
          `${fmtNum(n)} ${plural(n, 'товарная строка', 'товарные строки', 'товарных строк')}`,
        ),
        flags: outletSurveyFlags(survey, outletSurveys, outlets),
        returnComment: survey.returnComment,
      })
    }
    for (const survey of producerSurveys) {
      if (survey.status !== status) continue
      const producer = producers.find((p) => p.id === survey.producerId)
      items.push({
        kind: 'producer',
        id: survey.id,
        title: producer?.name ?? survey.producerId,
        moderatorId: survey.moderatorId,
        createdAt: survey.createdAt,
        linesLabel: t(
          `mahsulot: ${fmtNum(survey.lines.length)} · xom ashyo: ${fmtNum(survey.inputs.length)}`,
          `продукция: ${fmtNum(survey.lines.length)} · сырьё: ${fmtNum(survey.inputs.length)}`,
        ),
        flags: producerSurveyFlags(survey),
        returnComment: survey.returnComment,
      })
    }
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  const queue = useMemo(
    () => buildItems('submitted'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [outletSurveys, producerSurveys, outlets, producers, lang],
  )
  const returned = useMemo(
    () => buildItems('returned'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [outletSurveys, producerSurveys, outlets, producers, lang],
  )

  const handlePublish = () => {
    recalcAndPublish()
    setPublishedVersion(useStore.getState().calc?.version ?? null)
    setConfirmOpen(false)
  }

  const kindBadge = (kind: QueueItem['kind']) =>
    kind === 'outlet' ? (
      <Badge tone="blue">{t('Nuqta', 'Точка')}</Badge>
    ) : (
      <Badge tone="violet">{t('Ishlab chiqaruvchi', 'Производитель')}</Badge>
    )

  return (
    <div>
      <AdminNav />

      <PageHeader
        title={t('Tekshiruv navbati', 'Очередь проверки')}
        subtitle={t(
          "Moderatorlar anketalarini tekshiring — nishalar hisobiga faqat tekshirilganlari kiradi",
          'Проверяйте анкеты модераторов: в расчёт ниш попадают только проверенные.',
        )}
        actions={
          <Button onClick={() => setConfirmOpen(true)}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            {t("Nishalarni qayta hisoblash va e'lon qilish", 'Пересчитать и опубликовать ниши')}
          </Button>
        }
      />

      {publishedVersion !== null && (
        <div
          role="status"
          className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
          <span>
            {t('', 'Опубликована версия ')}
            <span className="tnum">{publishedVersion}</span>
            {t(
              "-versiya e'lon qilindi — nishalar reytingi tekshirilgan anketalar bo'yicha yangilandi.",
              ' — рейтинг ниш обновлён по проверенным анкетам.',
            )}
          </span>
        </div>
      )}

      <Card className="mb-6 px-4 py-3">
        {calc ? (
          <div className="text-sm text-slate-600">
            {t('Joriy nashr: ', 'Текущая публикация: ')}
            <span className="font-semibold text-slate-900">
              {t('', 'версия ')}
              <span className="tnum">{calc.version}</span>
              {t('-versiya', '')}
            </span>
            {t(', ', ' от ')}
            <span className="tnum">{fmtDateShort(calc.publishedAt)}</span>
            {t(' · davr ', ' · период ')}
            {calc.period}
          </div>
        ) : (
          <div className="text-sm text-slate-600">
            {t(
              "Nishalar hisobi hali e'lon qilinmagan — anketalarni tekshiring va qayta hisoblashni ishga tushiring.",
              'Расчёт ниш ещё не публиковался — проверьте анкеты и запустите пересчёт.',
            )}
          </div>
        )}
      </Card>

      <section className="mb-8">
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          {t('Tekshiruvda', 'На проверке')}
          {queue.length > 0 && <span className="font-normal text-slate-400 tnum"> · {queue.length}</span>}
        </h2>

        {queue.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="h-10 w-10" />}
            title={t('Barcha anketalar tekshirilgan', 'Все анкеты проверены')}
            description={t(
              "Moderatorlarning yangi anketalari shu yerda paydo bo'ladi. Nishalar reytingini qayta hisoblab e'lon qilish mumkin.",
              'Новые анкеты модераторов появятся здесь. Можно пересчитать и опубликовать рейтинг ниш.',
            )}
            action={
              <Button variant="secondary" onClick={() => setConfirmOpen(true)}>
                <RefreshCw className="h-4 w-4" aria-hidden />
                {t("Qayta hisoblash va e'lon qilish", 'Пересчитать и опубликовать')}
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3">
            {queue.map((item) => (
              <Card key={`${item.kind}-${item.id}`} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {kindBadge(item.kind)}
                      <span className="font-semibold text-slate-900">{item.title}</span>
                    </div>
                    <div className="mt-1 text-sm text-slate-500">
                      {userName({ users }, item.moderatorId)} · <span className="tnum">{fmtDateShort(item.createdAt)}</span> ·{' '}
                      {item.linesLabel}
                    </div>
                    {item.flags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.flags.map((flag) => (
                          <Badge key={flag} tone="red" className="max-w-full">
                            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
                            <span className="min-w-0 truncate" title={flag}>
                              {flag}
                            </span>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button size="sm" onClick={() => navigate(`/admin/review/${item.kind}/${item.id}`)}>
                    {t('Tekshirish', 'Проверить')}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {returned.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            {t('Moderatorlarga qaytarilgan', 'Возвращённые модераторам')}
            <span className="font-normal text-slate-400 tnum"> · {returned.length}</span>
          </h2>
          <Card className="divide-y divide-slate-100">
            {returned.map((item) => (
              <div
                key={`${item.kind}-${item.id}`}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3"
              >
                <Undo2 className="h-4 w-4 shrink-0 text-amber-500" aria-hidden />
                {kindBadge(item.kind)}
                <span className="font-medium text-slate-800">{item.title}</span>
                <span className="text-sm text-slate-500">
                  {userName({ users }, item.moderatorId)} · <span className="tnum">{fmtDateShort(item.createdAt)}</span>
                </span>
                {item.returnComment && (
                  <span className="w-full text-sm italic text-slate-500 sm:w-auto">
                    «{item.returnComment}»
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto"
                  onClick={() => navigate(`/admin/review/${item.kind}/${item.id}`)}
                >
                  {t('Ochish', 'Открыть')}
                </Button>
              </div>
            ))}
          </Card>
        </section>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={t("Nishalarni qayta hisoblash va e'lon qilish", 'Пересчёт и публикация ниш')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button onClick={handlePublish}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              {t(`${nextVersion}-versiyani e'lon qilish`, `Опубликовать версию ${nextVersion}`)}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          {t('Nishalar hisobining ', 'Будет опубликована ')}
          <span className="font-semibold">
            {t('', 'версия ')}
            <span className="tnum">{nextVersion}</span>
            {t('-versiyasi', '')}
          </span>
          {t(' ', ' расчёта ниш за период ')}
          <span className="font-semibold">{settings.period}</span>
          {t(' davri uchun, ', ' по ')}
          <span className="font-semibold tnum">{fmtNum(verifiedOutletCount)}</span>
          {t(
            ' ta tekshirilgan savdo nuqtasi anketasi va ',
            ` ${plural(verifiedOutletCount, 'проверенной анкете', 'проверенным анкетам', 'проверенным анкетам')} точек и `,
          )}
          <span className="font-semibold tnum">{fmtNum(verifiedProducerCount)}</span>
          {t(
            " ta ishlab chiqaruvchi anketasi asosida e'lon qilinadi.",
            ` ${plural(verifiedProducerCount, 'анкете', 'анкетам', 'анкетам')} производителей.`,
          )}
        </p>
        <p className="mt-2 text-sm text-slate-500">
          {t(
            "Nishalar reytingi, pasportlar va mavjud bozor qoldiqlari yangilanadi. «Tekshiruvda» va «Qaytarilgan» holatidagi anketalar hisobga kirmaydi.",
            'Обновятся рейтинг ниш, паспорта и остатки доступного рынка. Анкеты со статусами «На проверке» и «Возвращена» в расчёт не входят.',
          )}
        </p>
      </Modal>
    </div>
  )
}

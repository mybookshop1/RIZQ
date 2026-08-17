// Moderator kabineti — so'rovnomalar uchun asosiy dala vositasi (/moderator).
// Кабинет модератора — главный полевой инструмент опросов (/moderator).

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileEdit,
  Hourglass,
  Plus,
  Trash2,
  Undo2,
} from 'lucide-react'
import {
  mahallaName,
  outletTypeName,
  useCurrentUser,
  useI18n,
  userName,
  userOrg,
  useStore,
} from '../../store/useStore'
import { SURVEY_STATUS_LABELS } from '../../lib/labels'
import { fmtDateShort } from '../../lib/i18n'
import { fmtNum } from '../../lib/calc'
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
  Segmented,
  StatCard,
  Select,
} from '../../components/ui'
import type { Producer, SurveyStatus } from '../../types'

const STATUS_TONE: Record<SurveyStatus, BadgeTone> = {
  draft: 'slate',
  submitted: 'blue',
  returned: 'red',
  verified: 'green',
}

const genId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

type Tab = 'outlet' | 'producer'

export default function ModeratorHome() {
  const navigate = useNavigate()
  const user = useCurrentUser()
  const activeDistrictId = useStore((s) => s.activeDistrictId)
  const { t, tl, lang } = useI18n()

  const users = useStore((s) => s.users)
  const outlets = useStore((s) => s.outlets)
  const producers = useStore((s) => s.producers)
  const outletSurveys = useStore((s) => s.outletSurveys)
  const producerSurveys = useStore((s) => s.producerSurveys)
  const outletTypes = useStore((s) => s.outletTypes)
  const mahallas = useStore((s) => s.mahallas)
  const period = useStore((s) => s.settings.period)
  const addOutlet = useStore((s) => s.addOutlet)
  const addProducer = useStore((s) => s.addProducer)
  const deleteOutletSurvey = useStore((s) => s.deleteOutletSurvey)
  const deleteProducerSurvey = useStore((s) => s.deleteProducerSurvey)

  const isAdmin = user?.role === 'admin'

  /** Soha nomi joriy tilda / Отрасль на текущем языке. */
  const industryText = (p: Pick<Producer, 'industry' | 'industryRu'>) =>
    lang === 'ru' ? (p.industryRu ?? p.industry) : p.industry

  const [tab, setTab] = useState<Tab>('outlet')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newTypeId, setNewTypeId] = useState('')
  const [newMahallaId, setNewMahallaId] = useState('')
  const [newIndustry, setNewIndustry] = useState('')
  const [addError, setAddError] = useState<string | undefined>(undefined)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: Tab; id: string; title: string } | null>(
    null,
  )

  // ── Мои анкеты (админ видит все) ──────────────────────────────────────────
  const myOutletSurveys = useMemo(
    () => outletSurveys.filter((s) => isAdmin || s.moderatorId === user?.id),
    [outletSurveys, isAdmin, user?.id],
  )
  const myProducerSurveys = useMemo(
    () => producerSurveys.filter((s) => isAdmin || s.moderatorId === user?.id),
    [producerSurveys, isAdmin, user?.id],
  )

  const countByStatus = (status: SurveyStatus) =>
    myOutletSurveys.filter((s) => s.status === status).length +
    myProducerSurveys.filter((s) => s.status === status).length

  const returnedCount = countByStatus('returned')

  // ── Кто уже опрошен в периоде ─────────────────────────────────────────────
  const surveyedOutletIds = useMemo(
    () =>
      new Set(
        outletSurveys
          .filter((s) => s.period === period && (s.status === 'submitted' || s.status === 'verified'))
          .map((s) => s.outletId),
      ),
    [outletSurveys, period],
  )
  const surveyedProducerIds = useMemo(
    () =>
      new Set(
        producerSurveys
          .filter((s) => s.period === period && (s.status === 'submitted' || s.status === 'verified'))
          .map((s) => s.producerId),
      ),
    [producerSurveys, period],
  )

  const q = search.trim().toLowerCase()

  const pickerOutlets = useMemo(() => {
    const matched = outlets.filter((o) => {
      if (!q) return true
      const meta = `${o.name} ${outletTypeName({ outletTypes }, o.outletTypeId)} ${mahallaName({ mahallas }, o.mahallaId)}`
      return meta.toLowerCase().includes(q)
    })
    return [...matched].sort((a, b) => {
      const sa = surveyedOutletIds.has(a.id) ? 1 : 0
      const sb = surveyedOutletIds.has(b.id) ? 1 : 0
      if (sa !== sb) return sa - sb
      return a.name.localeCompare(b.name, 'ru')
    })
  }, [outlets, q, surveyedOutletIds, outletTypes, mahallas, lang])

  const pickerProducers = useMemo(() => {
    const matched = producers.filter((p) => {
      if (!q) return true
      const meta = `${p.name} ${industryText(p)} ${mahallaName({ mahallas }, p.mahallaId)}`
      return meta.toLowerCase().includes(q)
    })
    return [...matched].sort((a, b) => {
      const sa = surveyedProducerIds.has(a.id) ? 1 : 0
      const sb = surveyedProducerIds.has(b.id) ? 1 : 0
      if (sa !== sb) return sa - sb
      return a.name.localeCompare(b.name, 'ru')
    })
  }, [producers, q, surveyedProducerIds, mahallas, lang])

  // ── Список анкет активной вкладки ─────────────────────────────────────────
  const rows = useMemo(() => {
    if (tab === 'outlet') {
      return [...myOutletSurveys]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
        .map((s) => {
          const n = s.lines.length
          return {
            kind: 'outlet' as Tab,
            id: s.id,
            title: outlets.find((o) => o.id === s.outletId)?.name ?? s.outletId,
            status: s.status,
            createdAt: s.createdAt,
            linesLabel: t(
              `${fmtNum(n)} ta tovar`,
              `${fmtNum(n)} ${plural(n, 'товар', 'товара', 'товаров')}`,
            ),
            returnComment: s.returnComment,
            moderatorId: s.moderatorId,
          }
        })
    }
    return [...myProducerSurveys]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      .map((s) => ({
        kind: 'producer' as Tab,
        id: s.id,
        title: producers.find((p) => p.id === s.producerId)?.name ?? s.producerId,
        status: s.status,
        createdAt: s.createdAt,
        linesLabel: t(
          `${fmtNum(s.lines.length)} ta mahsulot · ${fmtNum(s.inputs.length)} ta xom ashyo`,
          `${fmtNum(s.lines.length)} продукции · ${fmtNum(s.inputs.length)} сырья`,
        ),
        returnComment: s.returnComment,
        moderatorId: s.moderatorId,
      }))
  }, [tab, myOutletSurveys, myProducerSurveys, outlets, producers, lang])

  // ── Действия ──────────────────────────────────────────────────────────────
  const openPicker = () => {
    setSearch('')
    setPickerOpen(true)
  }

  const openAddModal = () => {
    setNewName('')
    setNewTypeId(outletTypes[0]?.id ?? '')
    setNewMahallaId(mahallas[0]?.id ?? '')
    setNewIndustry('')
    setAddError(undefined)
    setPickerOpen(false)
    setAddOpen(true)
  }

  const submitNew = () => {
    if (!newName.trim()) {
      setAddError(t('Nomini kiriting', 'Укажите название'))
      return
    }
    if (tab === 'outlet') {
      const id = genId('o')
      addOutlet({ districtId: activeDistrictId,
        id,
        name: newName.trim(),
        outletTypeId: newTypeId,
        mahallaId: newMahallaId,
        source: 'field',
        status: 'confirmedInField',
      })
      navigate(`/moderator/survey/outlet/new?outlet=${id}`)
    } else {
      const id = genId('p')
      addProducer({ districtId: activeDistrictId,
        id,
        name: newName.trim(),
        mahallaId: newMahallaId,
        industry: newIndustry.trim(),
        source: 'field',
        status: 'confirmedInField',
      })
      navigate(`/moderator/survey/producer/new?producer=${id}`)
    }
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    if (deleteTarget.kind === 'outlet') deleteOutletSurvey(deleteTarget.id)
    else deleteProducerSurvey(deleteTarget.id)
    setDeleteTarget(null)
  }

  const surveyButtonLabel =
    tab === 'outlet'
      ? t("Nuqtani so'rash", 'Опросить точку')
      : t("Ishlab chiqaruvchini so'rash", 'Опросить производителя')

  return (
    <div>
      <PageHeader
        title={t('Moderator kabineti', 'Кабинет модератора')}
        subtitle={[user?.name, userOrg(user), t(`davr ${period}`, `период ${period}`)]
          .filter(Boolean)
          .join(' · ')}
      />

      {/* ── Статистика ── */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label={t('Qoralamalar', 'Черновики')}
          value={fmtNum(countByStatus('draft'))}
          icon={<FileEdit className="h-5 w-5" />}
          tone="slate"
        />
        <StatCard
          label={t('Tekshiruvda', 'На проверке')}
          value={fmtNum(countByStatus('submitted'))}
          icon={<Hourglass className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label={t('Qaytarilgan', 'Возвращены')}
          value={fmtNum(returnedCount)}
          icon={<Undo2 className="h-5 w-5" />}
          tone={returnedCount > 0 ? 'red' : 'slate'}
          sub={returnedCount > 0 ? t('qayta ishlash talab etiladi', 'требуют доработки') : undefined}
        />
        <StatCard
          label={t('Tekshirilgan', 'Проверены')}
          value={fmtNum(countByStatus('verified'))}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="green"
        />
      </div>

      {/* ── Вкладки и действия ── */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented<Tab>
          options={[
            { value: 'outlet', label: t('Savdo nuqtalari', 'Точки продаж') },
            { value: 'producer', label: t('Ishlab chiqaruvchilar', 'Производители') },
          ]}
          value={tab}
          onChange={setTab}
        />
        <Button onClick={openPicker}>
          <Plus className="h-4 w-4" aria-hidden />
          {surveyButtonLabel}
        </Button>
      </div>

      {/* ── Список анкет ── */}
      {rows.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-10 w-10" />}
          title={t("Hozircha so'rovnomalar yo'q", 'Анкет пока нет')}
          description={t(
            `«${surveyButtonLabel}» tugmasidan boshlang`,
            `Начните с кнопки «${surveyButtonLabel}»`,
          )}
          action={
            <Button onClick={openPicker}>
              <Plus className="h-4 w-4" aria-hidden />
              {surveyButtonLabel}
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Card key={row.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{row.title}</span>
                    <Badge tone={STATUS_TONE[row.status]}>{tl(SURVEY_STATUS_LABELS[row.status])}</Badge>
                  </div>
                  <div className="mt-1 text-sm text-slate-500">
                    <span className="tnum">{fmtDateShort(row.createdAt)}</span> · {row.linesLabel}
                    {isAdmin && <> · {userName({ users }, row.moderatorId)}</>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {row.status === 'draft' || row.status === 'returned' ? (
                    <Button
                      size="sm"
                      onClick={() => navigate(`/moderator/survey/${row.kind}/${row.id}`)}
                    >
                      {t('Davom ettirish', 'Продолжить')}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate(`/moderator/survey/${row.kind}/${row.id}`)}
                    >
                      {t('Ochish', 'Открыть')}
                    </Button>
                  )}
                  {row.status === 'draft' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-[44px] min-w-[44px] px-0"
                      aria-label={t("Qoralamani o'chirish", 'Удалить черновик')}
                      onClick={() => setDeleteTarget({ kind: row.kind, id: row.id, title: row.title })}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                    </Button>
                  )}
                </div>
              </div>
              {row.status === 'returned' && row.returnComment && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  <span className="font-medium">
                    {t('Tekshiruvchi izohi: ', 'Комментарий проверяющего: ')}
                  </span>
                  {row.returnComment}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* ── Модалка выбора объекта ── */}
      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={
          tab === 'outlet'
            ? t("Qaysi nuqtada so'rov o'tkaziladi?", 'Какую точку опросить?')
            : t("Qaysi ishlab chiqaruvchida so'rov o'tkaziladi?", 'Какого производителя опросить?')
        }
        footer={
          <Button variant="secondary" onClick={openAddModal}>
            <Plus className="h-4 w-4" aria-hidden />
            {tab === 'outlet'
              ? t("Reyestrga yangi nuqta qo'shish", 'Добавить новую точку в реестр')
              : t("Reyestrga yangi ishlab chiqaruvchi qo'shish", 'Добавить нового производителя в реестр')}
          </Button>
        }
      >
        <Field label={t('Qidiruv', 'Поиск')}>
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === 'outlet'
                ? t('Nomi, turi yoki mahalla', 'Название, тип или махалля')
                : t('Nomi, sohasi yoki mahalla', 'Название, отрасль или махалля')
            }
          />
        </Field>
        <div className="mt-3 max-h-[45vh] divide-y divide-slate-100 overflow-y-auto">
          {tab === 'outlet' &&
            pickerOutlets.map((o) => {
              const surveyed = surveyedOutletIds.has(o.id)
              const meta = `${outletTypeName({ outletTypes }, o.outletTypeId)} · ${mahallaName({ mahallas }, o.mahallaId)}`
              return surveyed ? (
                <div key={o.id} className="flex min-h-[44px] items-center justify-between gap-3 py-3 opacity-70">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{o.name}</div>
                    <div className="text-sm text-slate-500">{meta}</div>
                  </div>
                  <Badge tone="green">{t("so'ralgan", 'опрошена')}</Badge>
                </div>
              ) : (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => navigate(`/moderator/survey/outlet/new?outlet=${o.id}`)}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-lg py-3 text-left hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{o.name}</div>
                    <div className="text-sm text-slate-500">{meta}</div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                </button>
              )
            })}
          {tab === 'producer' &&
            pickerProducers.map((p) => {
              const surveyed = surveyedProducerIds.has(p.id)
              const meta = [industryText(p), mahallaName({ mahallas }, p.mahallaId)]
                .filter(Boolean)
                .join(' · ')
              return surveyed ? (
                <div key={p.id} className="flex min-h-[44px] items-center justify-between gap-3 py-3 opacity-70">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{p.name}</div>
                    <div className="text-sm text-slate-500">{meta}</div>
                  </div>
                  <Badge tone="green">{t("so'ralgan", 'опрошен')}</Badge>
                </div>
              ) : (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => navigate(`/moderator/survey/producer/new?producer=${p.id}`)}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-lg py-3 text-left hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{p.name}</div>
                    <div className="text-sm text-slate-500">{meta}</div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                </button>
              )
            })}
          {((tab === 'outlet' && pickerOutlets.length === 0) ||
            (tab === 'producer' && pickerProducers.length === 0)) && (
            <div className="py-6 text-center text-sm text-slate-500">
              {t('Hech narsa topilmadi', 'Ничего не найдено')}
            </div>
          )}
        </div>
      </Modal>

      {/* ── Модалка добавления в реестр ── */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={
          tab === 'outlet'
            ? t('Yangi savdo nuqtasi', 'Новая точка продаж')
            : t('Yangi ishlab chiqaruvchi', 'Новый производитель')
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button onClick={submitNew}>{t("Qo'shish va so'rov o'tkazish", 'Добавить и опросить')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t('Nomi', 'Название')} required error={addError}>
            <Input
              value={newName}
              invalid={Boolean(addError)}
              onChange={(e) => {
                setNewName(e.target.value)
                if (addError) setAddError(undefined)
              }}
              placeholder={
                tab === 'outlet'
                  ? t("Masalan: «Imorat» do'koni", 'Например: Магазин «Иморат»')
                  : t('Masalan: «Baraka» sexi', 'Например: Цех «Барака»')
              }
              required
            />
          </Field>
          {tab === 'outlet' ? (
            <Field label={t('Nuqta turi', 'Тип точки')}>
              <Select value={newTypeId} onChange={(e) => setNewTypeId(e.target.value)}>
                {outletTypes.map((ot) => (
                  <option key={ot.id} value={ot.id}>
                    {outletTypeName({ outletTypes }, ot.id)}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label={t('Soha', 'Отрасль')}>
              <Input
                value={newIndustry}
                onChange={(e) => setNewIndustry(e.target.value)}
                placeholder={t('Masalan: Qurilish materiallari', 'Например: Стройматериалы')}
              />
            </Field>
          )}
          <Field label={t('Mahalla', 'Махалля')}>
            <Select value={newMahallaId} onChange={(e) => setNewMahallaId(e.target.value)}>
              {mahallas.map((m) => (
                <option key={m.id} value={m.id}>
                  {mahallaName({ mahallas }, m.id)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Modal>

      {/* ── Подтверждение удаления черновика ── */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t("Qoralamani o'chirish?", 'Удалить черновик?')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              <Trash2 className="h-4 w-4" aria-hidden />
              {t("O'chirish", 'Удалить')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {t(
            `«${deleteTarget?.title ?? ''}» so'rovnomasining qoralamasi butunlay o'chiriladi va tiklab bo'lmaydi.`,
            `Черновик анкеты «${deleteTarget?.title ?? ''}» будет удалён без возможности восстановления.`,
          )}
        </p>
      </Modal>
    </div>
  )
}

// Nuqtalar va ishlab chiqaruvchilar reyestri: so'rov qamrovi, holatlar, to'ldirish.
// Реестр точек и производителей: покрытие опросом, статусы, пополнение.

import { useMemo, useState } from 'react'
import { AlertTriangle, Check, Factory, FileSpreadsheet, Minus, Plus, Store } from 'lucide-react'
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
  ProgressBar,
  Segmented,
  Select,
  type BadgeTone,
} from '../../components/ui'
import { mahallaName, outletTypeName, useI18n, useStore } from '../../store/useStore'
import { REGISTRY_SOURCE_LABELS, REGISTRY_STATUS_LABELS } from '../../lib/labels'
import { fmtNum, fmtPct } from '../../lib/calc'
import type { RegistrySource, RegistryStatus } from '../../types'

const newId = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

const coverageTone = (value: number): BadgeTone =>
  value >= 0.6 ? 'green' : value >= 0.3 ? 'amber' : 'red'

const REGISTRY_STATUS_KEYS = Object.keys(REGISTRY_STATUS_LABELS) as RegistryStatus[]
const REGISTRY_SOURCE_KEYS = Object.keys(REGISTRY_SOURCE_LABELS) as RegistrySource[]

const isSurveyable = (status: RegistryStatus) =>
  status === 'active' || status === 'confirmedInField'

interface AddForm {
  name: string
  outletTypeId: string
  mahallaId: string
  source: RegistrySource
  industry: string
}

export default function AdminRegistry() {
  const activeDistrictId = useStore((s) => s.activeDistrictId)
  const { t, tl, lang } = useI18n()
  const outlets = useStore((s) => s.outlets)
  const producers = useStore((s) => s.producers)
  const outletTypes = useStore((s) => s.outletTypes)
  const mahallas = useStore((s) => s.mahallas)
  const outletSurveys = useStore((s) => s.outletSurveys)
  const producerSurveys = useStore((s) => s.producerSurveys)
  const period = useStore((s) => s.settings.period)
  const addOutlet = useStore((s) => s.addOutlet)
  const updateOutlet = useStore((s) => s.updateOutlet)
  const addProducer = useStore((s) => s.addProducer)
  const updateProducer = useStore((s) => s.updateProducer)

  const [tab, setTab] = useState<'outlets' | 'producers'>('outlets')
  const [addOpen, setAddOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [form, setForm] = useState<AddForm>({
    name: '',
    outletTypeId: '',
    mahallaId: '',
    source: 'taxRegistry',
    industry: '',
  })
  const [nameError, setNameError] = useState<string | undefined>()

  /** Ishlab chiqaruvchi sohasi joriy tilda / Отрасль производителя на текущем языке. */
  const industryLabel = (p: { industry: string; industryRu?: string }) =>
    lang === 'ru' ? (p.industryRu ?? p.industry) : p.industry

  // ── Кто опрошен (verified-анкета за текущий период) ────────────────────────
  const surveyedOutletIds = useMemo(
    () =>
      new Set(
        outletSurveys
          .filter((s) => s.status === 'verified' && s.period === period)
          .map((s) => s.outletId),
      ),
    [outletSurveys, period],
  )
  const surveyedProducerIds = useMemo(
    () =>
      new Set(
        producerSurveys
          .filter((s) => s.status === 'verified' && s.period === period)
          .map((s) => s.producerId),
      ),
    [producerSurveys, period],
  )

  // ── Покрытие по типам точек ─────────────────────────────────────────────────
  const typeCoverage = useMemo(
    () =>
      outletTypes.map((ot) => {
        const list = outlets.filter(
          (o) => o.outletTypeId === ot.id && isSurveyable(o.status),
        )
        const surveyed = list.filter((o) => surveyedOutletIds.has(o.id)).length
        const total = list.length
        return { id: ot.id, surveyed, total, value: total > 0 ? surveyed / total : 0 }
      }),
    [outletTypes, outlets, surveyedOutletIds],
  )

  const producerCensus = useMemo(() => {
    const list = producers.filter((p) => isSurveyable(p.status))
    const surveyed = list.filter((p) => surveyedProducerIds.has(p.id)).length
    const total = list.length
    return { surveyed, total, value: total > 0 ? surveyed / total : 0 }
  }, [producers, surveyedProducerIds])

  const fieldShare = useMemo(
    () =>
      outlets.length > 0
        ? outlets.filter((o) => o.source === 'field').length / outlets.length
        : 0,
    [outlets],
  )

  // ── Добавление записи ───────────────────────────────────────────────────────
  const openAdd = () => {
    setForm({
      name: '',
      outletTypeId: outletTypes[0]?.id ?? '',
      mahallaId: mahallas[0]?.id ?? '',
      source: 'taxRegistry',
      industry: '',
    })
    setNameError(undefined)
    setAddOpen(true)
  }

  const submitAdd = () => {
    if (!form.name.trim()) {
      setNameError(t('Nomini kiriting', 'Укажите название'))
      return
    }
    if (tab === 'outlets') {
      addOutlet({ districtId: activeDistrictId,
        id: newId('o'),
        name: form.name.trim(),
        outletTypeId: form.outletTypeId,
        mahallaId: form.mahallaId,
        source: form.source,
        status: form.source === 'field' ? 'confirmedInField' : 'active',
      })
    } else {
      addProducer({ districtId: activeDistrictId,
        id: newId('p'),
        name: form.name.trim(),
        mahallaId: form.mahallaId,
        industry: form.industry.trim() || "Ko'rsatilmagan",
        source: 'field',
        status: 'confirmedInField',
      })
    }
    setAddOpen(false)
  }

  return (
    <div>
      <AdminNav />
      <PageHeader
        title={t(
          'Nuqtalar va ishlab chiqaruvchilar reyestri',
          'Реестр точек и производителей',
        )}
        subtitle={t(
          "Tumanda tayyor reyestr yo'q — u soliq inspeksiyasi ma'lumotlari va dala ishi orqali shakllantiriladi.",
          'Готового реестра в районе нет — реестр строится из выгрузки налоговой и полевого пополнения.',
        )}
        actions={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <FileSpreadsheet className="h-4 w-4" aria-hidden />
              {t("Soliq ma'lumotlarini import qilish", 'Импорт выгрузки налоговой')}
            </Button>
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("Qo'shish", 'Добавить')}
            </Button>
          </>
        }
      />

      {/* ── Покрытие опросом ── */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {typeCoverage.map((row) => (
          <Card key={row.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="text-sm font-medium text-slate-700">
                {outletTypeName({ outletTypes }, row.id)}
              </div>
              <span className="text-xs text-slate-500 tnum">{fmtPct(row.value)}</span>
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900 tnum">
              {t(
                `${fmtNum(row.total)} tadan ${fmtNum(row.surveyed)} tasi so'ralgan`,
                `опрошено ${fmtNum(row.surveyed)} из ${fmtNum(row.total)}`,
              )}
            </div>
            <ProgressBar className="mt-2" value={row.value} tone={coverageTone(row.value)} />
            <div className="mt-1.5 text-xs text-slate-500">
              {t(
                `${period} davri uchun tekshirilgan so'rovnomalar`,
                `проверенные анкеты за период ${period}`,
              )}
            </div>
          </Card>
        ))}
        <Card className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <Factory className="h-4 w-4 text-violet-600" aria-hidden />
              {t("Ishlab chiqaruvchilar ro'yxati", 'Перепись производителей')}
            </div>
            <span className="text-xs text-slate-500 tnum">{fmtPct(producerCensus.value)}</span>
          </div>
          <div className="mt-1 text-lg font-bold text-slate-900 tnum">
            {t(
              `${fmtNum(producerCensus.total)} tadan ${fmtNum(producerCensus.surveyed)} tasi so'ralgan`,
              `опрошено ${fmtNum(producerCensus.surveyed)} из ${fmtNum(producerCensus.total)}`,
            )}
          </div>
          <ProgressBar
            className="mt-2"
            value={producerCensus.value}
            tone={coverageTone(producerCensus.value)}
          />
          <div className="mt-1.5 text-xs text-slate-500">
            {t(
              `${period} davri uchun tekshirilgan so'rovnomalar`,
              `проверенные анкеты за период ${period}`,
            )}
          </div>
        </Card>
      </div>

      {fieldShare > 0.3 && (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            {t(
              `Reyestr to'liq bo'lmasligi mumkin: ko'p nuqta dalada qo'shilgan (reyestrning ${fmtPct(fieldShare)} qismi) — soliq inspeksiyasidan yangi ma'lumot so'rang.`,
              `Реестр может быть неполон: много точек добавлено в поле (${fmtPct(fieldShare)} реестра) — запросите свежую выгрузку налоговой.`,
            )}
          </span>
        </div>
      )}

      {/* ── Таблица реестра ── */}
      <div className="mb-4">
        <Segmented
          options={[
            { value: 'outlets', label: t('Nuqtalar', 'Точки') },
            { value: 'producers', label: t('Ishlab chiqaruvchilar', 'Производители') },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === 'outlets' ? (
        outlets.length === 0 ? (
          <EmptyState
            icon={<Store className="h-10 w-10" />}
            title={t("Reyestrda hozircha nuqtalar yo'q", 'В реестре пока нет точек')}
            description={t(
              "Nuqtani qo'lda qo'shing yoki soliq inspeksiyasi ma'lumotlarini import qiling.",
              'Добавьте точку вручную или импортируйте выгрузку налоговой.',
            )}
            action={
              <Button onClick={openAdd}>
                <Plus className="h-4 w-4" aria-hidden />
                {t("Nuqta qo'shish", 'Добавить точку')}
              </Button>
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3 font-medium">{t('Nomi', 'Название')}</th>
                    <th className="px-4 py-3 font-medium">{t('Turi', 'Тип')}</th>
                    <th className="px-4 py-3 font-medium">{t('Mahalla', 'Махалля')}</th>
                    <th className="px-4 py-3 font-medium">{t('Manba', 'Источник')}</th>
                    <th className="px-4 py-3 font-medium">{t('Holat', 'Статус')}</th>
                    <th className="px-4 py-3 text-center font-medium">
                      {t("So'ralgan", 'Опрошена')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {outlets.map((o) => (
                    <tr key={o.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{o.name}</td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {outletTypeName({ outletTypes }, o.outletTypeId)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {mahallaName({ mahallas }, o.mahallaId)}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={o.source === 'field' ? 'violet' : 'slate'}>
                          {tl(REGISTRY_SOURCE_LABELS[o.source])}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <Select
                          value={o.status}
                          onChange={(e) =>
                            updateOutlet({ ...o, status: e.target.value as RegistryStatus })
                          }
                          aria-label={t(
                            `«${o.name}» nuqtasining holati`,
                            `Статус точки «${o.name}»`,
                          )}
                          className="min-w-[200px]"
                        >
                          {REGISTRY_STATUS_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {tl(REGISTRY_STATUS_LABELS[k])}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {surveyedOutletIds.has(o.id) ? (
                          <Check
                            className="inline h-5 w-5 text-emerald-600"
                            aria-label={t("So'ralgan", 'Опрошена')}
                          />
                        ) : (
                          <Minus
                            className="inline h-5 w-5 text-slate-300"
                            aria-label={t("So'ralmagan", 'Не опрошена')}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : producers.length === 0 ? (
        <EmptyState
          icon={<Factory className="h-10 w-10" />}
          title={t(
            "Reyestrda hozircha ishlab chiqaruvchilar yo'q",
            'В реестре пока нет производителей',
          )}
          description={t(
            "Dala ishida topilgan ishlab chiqaruvchini qo'shing.",
            'Добавьте производителя, найденного при полевом обходе.',
          )}
          action={
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("Ishlab chiqaruvchi qo'shish", 'Добавить производителя')}
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-medium">{t('Nomi', 'Название')}</th>
                  <th className="px-4 py-3 font-medium">{t('Soha', 'Отрасль')}</th>
                  <th className="px-4 py-3 font-medium">{t('Mahalla', 'Махалля')}</th>
                  <th className="px-4 py-3 font-medium">{t('Manba', 'Источник')}</th>
                  <th className="px-4 py-3 font-medium">{t('Holat', 'Статус')}</th>
                  <th className="px-4 py-3 text-center font-medium">
                    {t("So'ralgan", 'Опрошен')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {producers.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{p.name}</td>
                    <td className="px-4 py-2.5 text-slate-600">{industryLabel(p)}</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {mahallaName({ mahallas }, p.mahallaId)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={p.source === 'field' ? 'violet' : 'slate'}>
                        {tl(REGISTRY_SOURCE_LABELS[p.source])}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Select
                        value={p.status}
                        onChange={(e) =>
                          updateProducer({ ...p, status: e.target.value as RegistryStatus })
                        }
                        aria-label={t(
                          `«${p.name}» ishlab chiqaruvchisining holati`,
                          `Статус производителя «${p.name}»`,
                        )}
                        className="min-w-[200px]"
                      >
                        {REGISTRY_STATUS_KEYS.map((k) => (
                          <option key={k} value={k}>
                            {tl(REGISTRY_STATUS_LABELS[k])}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      {surveyedProducerIds.has(p.id) ? (
                        <Check
                          className="inline h-5 w-5 text-emerald-600"
                          aria-label={t("So'ralgan", 'Опрошен')}
                        />
                      ) : (
                        <Minus
                          className="inline h-5 w-5 text-slate-300"
                          aria-label={t("So'ralmagan", 'Не опрошен')}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ── Модалка добавления ── */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={
          tab === 'outlets'
            ? t('Yangi nuqta', 'Новая точка')
            : t('Yangi ishlab chiqaruvchi', 'Новый производитель')
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              {t('Bekor qilish', 'Отмена')}
            </Button>
            <Button onClick={submitAdd}>{t("Qo'shish", 'Добавить')}</Button>
          </>
        }
      >
        <div className="grid gap-4">
          <Field label={t('Nomi', 'Название')} required error={nameError}>
            <Input
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value })
                if (nameError) setNameError(undefined)
              }}
              placeholder={
                tab === 'outlets'
                  ? t("Masalan: «Imorat» do'koni", 'Например: Магазин «Иморат»')
                  : t('Masalan: «Ustoz» mebel sexi', 'Например: Мебельный цех «Устоз»')
              }
              invalid={Boolean(nameError)}
              required
            />
          </Field>

          {tab === 'outlets' ? (
            <Field label={t('Nuqta turi', 'Тип точки')} required>
              <Select
                value={form.outletTypeId}
                onChange={(e) => setForm({ ...form, outletTypeId: e.target.value })}
                required
              >
                {outletTypes.map((ot) => (
                  <option key={ot.id} value={ot.id}>
                    {outletTypeName({ outletTypes }, ot.id)}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field
              label={t('Soha', 'Отрасль')}
              hint={t(
                "Masalan: mebel, oziq-ovqat ishlab chiqarish, metallga ishlov berish",
                'Например: мебель, пищевое производство, металлообработка',
              )}
            >
              <Input
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder={t('Ishlab chiqarish sohasi', 'Отрасль производства')}
              />
            </Field>
          )}

          <Field label={t('Mahalla', 'Махалля')} required>
            <Select
              value={form.mahallaId}
              onChange={(e) => setForm({ ...form, mahallaId: e.target.value })}
              required
            >
              {mahallas.map((m) => (
                <option key={m.id} value={m.id}>
                  {mahallaName({ mahallas }, m.id)}
                </option>
              ))}
            </Select>
          </Field>

          {tab === 'outlets' && (
            <Field label={t('Yozuv manbasi', 'Источник записи')} required>
              <Select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value as RegistrySource })}
                required
              >
                {REGISTRY_SOURCE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {tl(REGISTRY_SOURCE_LABELS[k])}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      </Modal>

      {/* ── Модалка импорта ── */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={t("Soliq ma'lumotlarini import qilish", 'Импорт выгрузки налоговой')}
        footer={
          <Button variant="secondary" onClick={() => setImportOpen(false)}>
            {t('Yopish', 'Закрыть')}
          </Button>
        }
      >
        <div className="grid gap-3 text-sm text-slate-600">
          <p>
            {t(
              "Demo versiyada import taqlid qilinadi. Jangovar versiyada: soliqdan XLSX yuklash, mavjud yozuvlar bilan solishtirish, avtomatik holatlar.",
              'В демо-версии импорт Excel эмулируется. В боевой версии: загрузка XLSX из налоговой, сопоставление с существующими записями, автоматические статусы.',
            )}
          </p>
          <Button variant="secondary" disabled className="justify-center">
            <FileSpreadsheet className="h-4 w-4" aria-hidden />
            {t('Faylni tanlash (demoda mavjud emas)', 'Выбрать файл (недоступно в демо)')}
          </Button>
        </div>
      </Modal>
    </div>
  )
}

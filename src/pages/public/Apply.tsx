// Ariza «Shu nishada boshlamoqchiman»: yosh tadbirkorning nishaga javob shakli.
// Заявка «Хочу начать»: форма отклика молодого предпринимателя на нишу.

import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, SearchX, Send, Users, Wallet } from 'lucide-react'
import { categoryName, mahallaName, useI18n, useStore, useActiveRows } from '../../store/useStore'
import { fmtMoney, fmtNum } from '../../lib/calc'
import { unitLabel } from '../../lib/labels'
import type { NicheType } from '../../types'
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  NicheTypeBadge,
  PageHeader,
  Select,
  Textarea,
} from '../../components/ui'

interface FormErrors {
  name?: string
  phone?: string
  consent?: string
}

export default function Apply() {
  const params = useParams<{ nicheType: string; categoryId: string }>()
  const navigate = useNavigate()

  const { t } = useI18n()
  const activeRows = useActiveRows()
  const activeDistrictId = useStore((s) => s.activeDistrictId)
  const calc = useStore((s) => s.calc)
  const categories = useStore((s) => s.categories)
  const mahallas = useStore((s) => s.mahallas)
  const addApplication = useStore((s) => s.addApplication)

  const nicheType: NicheType | null =
    params.nicheType === 'b2c' || params.nicheType === 'b2b' || params.nicheType === 'r2v'
      ? params.nicheType
      : null
  const row = activeRows.find(
    (r) => r.categoryId === params.categoryId && r.nicheType === nicheType,
  )
  const category = categories.find((c) => c.id === params.categoryId)

  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [phone, setPhone] = useState('')
  const [mahallaId, setMahallaId] = useState('')
  const [experience, setExperience] = useState('')
  const [plannedVolume, setPlannedVolume] = useState('')
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)

  if (!calc || !row || !category || !nicheType) {
    return (
      <EmptyState
        icon={<SearchX className="h-10 w-10" />}
        title={t('Nisha topilmadi', 'Ниша не найдена')}
        description={t(
          "Havola eskirgan yoki hisob-kitob yangilangan bo'lishi mumkin. Nishani dolzarb ro'yxatdan tanlang.",
          'Возможно, ссылка устарела или расчёт был обновлён. Выберите нишу из актуального списка.',
        )}
        action={
          <Button onClick={() => navigate('/')}>
            {t("Nishalar ro'yxatiga", 'К списку ниш')}
          </Button>
        }
      />
    )
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const next: FormErrors = {}
    if (!name.trim()) next.name = t('F.I.O. ni kiriting', 'Укажите фамилию, имя и отчество')
    if (!phone.trim())
      next.phone = t('Telefon raqamini kiriting', 'Укажите номер телефона для связи')
    if (!consent)
      next.consent = t(
        "Rozilikni tasdiqlang — usiz ariza yuborilmaydi",
        'Без согласия на обработку данных заявку отправить нельзя',
      )
    setErrors(next)

    // Фокус на первое невалидное поле (Input из UI-кита не пробрасывает ref)
    const firstInvalid = next.name
      ? 'applicantName'
      : next.phone
        ? 'applicantPhone'
        : next.consent
          ? 'applicantConsent'
          : null
    if (firstInvalid) {
      const el = e.currentTarget.elements.namedItem(firstInvalid)
      if (el instanceof HTMLElement) el.focus()
      return
    }

    const ageNum = Number(age)
    const volumeNum = Number(plannedVolume)
    addApplication({ districtId: activeDistrictId,
      id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      categoryId: category.id,
      nicheType,
      name: name.trim(),
      age: age.trim() !== '' && isFinite(ageNum) ? ageNum : undefined,
      phone: phone.trim(),
      mahallaId: mahallaId || undefined,
      experience: experience.trim() || undefined,
      plannedVolume: plannedVolume.trim() !== '' && isFinite(volumeNum) ? volumeNum : undefined,
      status: 'new',
      createdAt: new Date().toISOString().slice(0, 10),
    })
    setSubmitted(true)
    window.scrollTo({ top: 0 })
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-xl">
        <Card className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" aria-hidden />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            {t('Ariza qabul qilindi!', 'Заявка принята!')}
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            {t(
              "Tuman hokimligi ma'muri maslahat uchun siz bilan bog'lanadi. Ariza ma'qullangach, oldindan buyurtmalar bankidan xaridorlar ro'yxatini olasiz.",
              'Администратор района свяжется с вами для консультации. После одобрения заявки вы получите список покупателей из банка предзаказов.',
            )}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => navigate('/')}>{t('Nishalarga', 'К нишам')}</Button>
            <Button
              variant="secondary"
              onClick={() => navigate(`/niche/${nicheType}/${category.id}`)}
            >
              {t("Nisha pasportini ko'rish", 'Посмотреть паспорт ниши')}
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        title={t('Ariza', 'Заявка «Хочу начать»')}
        subtitle={t(
          "Kontaktlaringizni qoldiring — tuman hokimligi ma'muri ishni boshlash va qo'llab-quvvatlash choralari bo'yicha maslahat beradi.",
          'Оставьте контакты — администратор района проконсультирует по запуску и мерам поддержки.',
        )}
      />

      {/* ── Nishaning qisqa kartasi / Компактная карточка ниши ────────────── */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-slate-900">
            {categoryName({ categories }, category.id)}
          </h2>
          <NicheTypeBadge type={row.nicheType} />
        </div>
        <div className="mt-3 flex flex-col gap-2 text-sm text-slate-600 sm:flex-row sm:gap-6">
          <span className="inline-flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-slate-400" aria-hidden />
            {t('Mavjud bozor', 'Доступный рынок')}:{' '}
            <span className="font-semibold text-slate-900 tnum">
              {fmtMoney(row.availableMoney)}
              {t('/oy', '/мес')}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4 text-slate-400" aria-hidden />
            {t('Potensial xaridorlar', 'Потенциальных покупателей')}:{' '}
            <span className="font-semibold text-slate-900 tnum">{fmtNum(row.preordersCount)}</span>
          </span>
        </div>
      </Card>

      {/* ── Shakl / Форма ─────────────────────────────────────────────────── */}
      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label={t('F.I.O.', 'ФИО')}
              required
              error={errors.name}
              className="sm:col-span-2"
            >
              <Input
                name="applicantName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                invalid={!!errors.name}
                autoComplete="name"
                placeholder={t('Familiya Ism Otasining ismi', 'Фамилия Имя Отчество')}
              />
            </Field>

            <Field
              label={t('Yosh', 'Возраст')}
              hint={t(
                "Dastur 16 dan 35 yoshgacha bo'lgan yoshlar uchun",
                'Программа рассчитана на молодёжь от 16 до 35 лет',
              )}
            >
              <Input
                type="number"
                inputMode="numeric"
                min={16}
                max={35}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder={t('Masalan: 24', 'Например: 24')}
              />
            </Field>

            <Field label={t('Telefon', 'Телефон')} required error={errors.phone}>
              <Input
                name="applicantPhone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                invalid={!!errors.phone}
                autoComplete="tel"
                placeholder="+998 90 123-45-67"
              />
            </Field>

            <Field label={t('Mahalla', 'Махалля')} className="sm:col-span-2">
              <Select value={mahallaId} onChange={(e) => setMahallaId(e.target.value)}>
                <option value="">{t('Tanlanmagan', 'Не выбрана')}</option>
                {mahallas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {mahallaName({ mahallas }, m.id)}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label={t('Tajriba va resurslar', 'Опыт и ресурсы')}
              hint={t(
                'Masalan: qurilishda ishlaganman, bino bor',
                'Например: работал на стройке, есть помещение',
              )}
              className="sm:col-span-2"
            >
              <Textarea
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder={t(
                  'Nimalarni uddalay olasiz va ishni boshlash uchun nimalaringiz bor',
                  'Расскажите, что уже умеете и что у вас есть для старта',
                )}
              />
            </Field>

            <Field
              label={t('Rejalashtirilgan ishlab chiqarish hajmi', 'Планируемый объём производства')}
              hint={`${unitLabel(category.unit)}${t('/oy', '/мес')}`}
              className="sm:col-span-2"
            >
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                value={plannedVolume}
                onChange={(e) => setPlannedVolume(e.target.value)}
                placeholder={t(
                  'Oyiga qancha ishlab chiqarishni rejalashtiryapsiz',
                  'Сколько планируете выпускать в месяц',
                )}
              />
            </Field>

            <div className="sm:col-span-2">
              <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-slate-300 bg-white px-3 py-3">
                <input
                  name="applicantConsent"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  required
                  className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-brand-600"
                />
                <span className="text-sm text-slate-700">
                  {t(
                    "Shaxsiy ma'lumotlarni qayta ishlashga roziman",
                    'Даю согласие на обработку персональных данных',
                  )}
                  <span className="text-red-600"> *</span>
                </span>
              </label>
              {errors.consent && (
                <span role="alert" className="mt-1 block text-xs font-medium text-red-600">
                  {errors.consent}
                </span>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button type="submit">
              <Send className="h-4 w-4" aria-hidden />
              {t('Arizani yuborish', 'Отправить заявку')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate(`/niche/${nicheType}/${category.id}`)}
            >
              {t('Nisha pasportiga qaytish', 'Назад к паспорту ниши')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

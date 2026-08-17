import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Application,
  ApplicationStatus,
  CalcSettings,
  Category,
  Mahalla,
  NicheCalc,
  Outlet,
  OutletSurvey,
  OutletType,
  Producer,
  ProducerSurvey,
  Sector,
  User,
} from '../types'
import type { District } from '../types'
import { pick, pickText, UNIT_LABELS, type Lang, type LocalizedText } from '../lib/i18n'
import { aggregateRegion, calcAllDistricts, setFormatLang } from '../lib/calc'
import { districts, PILOT_DISTRICT_ID } from '../data/districts'
import * as mock from '../data/mock'

export interface AppState {
  // til / язык интерфейса
  lang: Lang
  // сессия
  currentUserId: string | null
  users: User[]
  /** ko'rilayotgan tuman / просматриваемый район (для роли области — переключается) */
  activeDistrictId: string
  // справочники
  districts: District[]
  mahallas: Mahalla[]
  sectors: Sector[]
  categories: Category[]
  outletTypes: OutletType[]
  // реестр
  outlets: Outlet[]
  producers: Producer[]
  // анкеты
  outletSurveys: OutletSurvey[]
  producerSurveys: ProducerSurvey[]
  // заявки молодёжи
  applications: Application[]
  // расчёт
  settings: CalcSettings
  calc: NicheCalc | null

  // ── действия ──
  setLang: (lang: Lang) => void
  setActiveDistrict: (districtId: string) => void
  login: (userId: string) => void
  logout: () => void

  saveOutletSurvey: (survey: OutletSurvey) => void
  saveProducerSurvey: (survey: ProducerSurvey) => void
  deleteOutletSurvey: (id: string) => void
  deleteProducerSurvey: (id: string) => void
  setOutletSurveyStatus: (id: string, status: OutletSurvey['status'], comment?: string) => void
  setProducerSurveyStatus: (id: string, status: ProducerSurvey['status'], comment?: string) => void

  addOutlet: (outlet: Outlet) => void
  updateOutlet: (outlet: Outlet) => void
  addProducer: (producer: Producer) => void
  updateProducer: (producer: Producer) => void

  addCategory: (category: Category) => void
  updateCategory: (category: Category) => void
  addMahalla: (m: Mahalla) => void
  addOutletType: (t: OutletType) => void

  addApplication: (app: Application) => void
  setApplicationStatus: (id: string, status: ApplicationStatus) => void

  updateSettings: (patch: Partial<CalcSettings>) => void
  /** Пересчёт ниш и публикация новой версии */
  recalcAndPublish: () => void
  /** Полный сброс к демо-данным */
  resetDemo: () => void
}

/** Barcha tumanlar + viloyat jamlanmasi bo'yicha hisob-kitob.
 *  Расчёт по всем районам + агрегат по области. */
function buildCalc(
  data: Pick<
    AppState,
    | 'categories'
    | 'outlets'
    | 'producers'
    | 'outletSurveys'
    | 'producerSurveys'
    | 'applications'
    | 'settings'
    | 'districts'
  >,
  version: number,
  publishedAt: string,
): NicheCalc {
  const input = {
    categories: data.categories,
    outlets: data.outlets,
    producers: data.producers,
    outletSurveys: data.outletSurveys,
    producerSurveys: data.producerSurveys,
    applications: data.applications,
    settings: data.settings,
  }
  const byDistrict = calcAllDistricts(
    input,
    data.districts.map((d) => d.id),
  )
  return {
    period: data.settings.period,
    version,
    publishedAt,
    byDistrict,
    region: aggregateRegion(byDistrict, data.settings),
  }
}

function buildInitialCalc(): NicheCalc {
  return buildCalc(
    {
      categories: mock.categories,
      outlets: mock.outlets,
      producers: mock.producers,
      outletSurveys: mock.outletSurveys,
      producerSurveys: mock.producerSurveys,
      applications: mock.applications,
      settings: mock.defaultSettings,
      districts,
    } as never,
    1,
    '2026-07-15',
  )
}

const initialData = () => ({
  currentUserId: null as string | null,
  lang: 'uz' as Lang,
  activeDistrictId: PILOT_DISTRICT_ID,
  users: mock.users,
  districts,
  mahallas: mock.mahallas,
  sectors: mock.sectors,
  categories: mock.categories,
  outletTypes: mock.outletTypes,
  outlets: mock.outlets,
  producers: mock.producers,
  outletSurveys: mock.outletSurveys,
  producerSurveys: mock.producerSurveys,
  applications: mock.applications,
  settings: mock.defaultSettings,
  calc: buildInitialCalc() as NicheCalc | null,
})

const upsert = <T extends { id: string }>(list: T[], item: T): T[] => {
  const i = list.findIndex((x) => x.id === item.id)
  if (i === -1) return [...list, item]
  const next = [...list]
  next[i] = item
  return next
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialData(),

      setLang: (lang) => {
        setFormatLang(lang) // pul formati ham tilga moslashadi / формат денег следует языку
        set({ lang })
      },
      setActiveDistrict: (districtId) => set({ activeDistrictId: districtId }),
      login: (userId) => set({ currentUserId: userId }),
      logout: () => set({ currentUserId: null }),

      saveOutletSurvey: (survey) =>
        set((s) => ({ outletSurveys: upsert(s.outletSurveys, survey) })),
      saveProducerSurvey: (survey) =>
        set((s) => ({ producerSurveys: upsert(s.producerSurveys, survey) })),
      deleteOutletSurvey: (id) =>
        set((s) => ({ outletSurveys: s.outletSurveys.filter((x) => x.id !== id) })),
      deleteProducerSurvey: (id) =>
        set((s) => ({ producerSurveys: s.producerSurveys.filter((x) => x.id !== id) })),
      setOutletSurveyStatus: (id, status, comment) =>
        set((s) => ({
          outletSurveys: s.outletSurveys.map((x) =>
            x.id === id ? { ...x, status, returnComment: comment ?? x.returnComment } : x,
          ),
        })),
      setProducerSurveyStatus: (id, status, comment) =>
        set((s) => ({
          producerSurveys: s.producerSurveys.map((x) =>
            x.id === id ? { ...x, status, returnComment: comment ?? x.returnComment } : x,
          ),
        })),

      addOutlet: (outlet) => set((s) => ({ outlets: [...s.outlets, outlet] })),
      updateOutlet: (outlet) => set((s) => ({ outlets: upsert(s.outlets, outlet) })),
      addProducer: (producer) => set((s) => ({ producers: [...s.producers, producer] })),
      updateProducer: (producer) => set((s) => ({ producers: upsert(s.producers, producer) })),

      addCategory: (category) => set((s) => ({ categories: [...s.categories, category] })),
      updateCategory: (category) => set((s) => ({ categories: upsert(s.categories, category) })),
      addMahalla: (m) => set((s) => ({ mahallas: [...s.mahallas, m] })),
      addOutletType: (t) => set((s) => ({ outletTypes: [...s.outletTypes, t] })),

      addApplication: (app) => set((s) => ({ applications: [...s.applications, app] })),
      setApplicationStatus: (id, status) =>
        set((s) => ({
          applications: s.applications.map((a) => (a.id === id ? { ...a, status } : a)),
        })),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      recalcAndPublish: () => {
        const s = get()
        const version = (s.calc?.version ?? 0) + 1
        set({ calc: buildCalc(s, version, new Date().toISOString().slice(0, 10)) })
      },

      resetDemo: () =>
        set({ ...initialData(), currentUserId: get().currentUserId, lang: get().lang }),
    }),
    {
      name: 'rizq-v2',
      version: 2,
      // localStorage'dan tiklangach, pul formatini saqlangan tilga moslash
      // после восстановления из localStorage — синхронизируем формат денег с языком
      onRehydrateStorage: () => (state) => {
        if (state) setFormatLang(state.lang)
      },
    },
  ),
)

// ─── Til / Язык ──────────────────────────────────────────────────────────────

/** Sahifalar uchun asosiy hook / Основной хук для страниц:
 *    const { t, tl, lang } = useI18n()
 *    t("Bo'sh nishalar", 'Свободные ниши')
 *    tl(READINESS_LABELS[r])
 *  Diqqat / Внимание: o'zbekcha matnlarda apostrof bor — qo'shtirnoq ishlating. */
export function useI18n() {
  const lang = useStore((s) => s.lang)
  return {
    lang,
    t: (uz: string, ru: string) => pick(lang, uz, ru),
    tl: (text: LocalizedText) => pickText(lang, text),
  }
}

export const useLang = (): Lang => useStore((s) => s.lang)

/** Hook bo'lmagan joylar uchun / Для не-хуков (селекторы ниже, labels.ts). */
export function currentLang(): Lang {
  return useStore.getState().lang
}

// ─── Утилиты-селекторы (для страниц) ─────────────────────────────────────────
// Nomlar joriy tilda qaytariladi (name — uz, nameRu — ru).
// Названия возвращаются на текущем языке (name — узб., nameRu — рус.).

export const useCurrentUser = (): User | null =>
  useStore((s) => s.users.find((u) => u.id === s.currentUserId) ?? null)

/** Joriy tuman qatorlari / строки расчёта активного района. */
export const useActiveRows = () =>
  useStore((s) => s.calc?.byDistrict[s.activeDistrictId] ?? [])

/** Viloyat jamlanmasi / агрегат по области. */
export const useRegionRows = () => useStore((s) => s.calc?.region ?? [])

export const useActiveDistrict = (): District | undefined =>
  useStore((s) => s.districts.find((d) => d.id === s.activeDistrictId))

export function districtName(s: Pick<AppState, 'districts'>, id?: string): string {
  return localized(s.districts.find((d) => d.id === id)) ?? '—'
}

const localized = (item: { name: string; nameRu?: string } | undefined): string | undefined => {
  if (!item) return undefined
  return currentLang() === 'ru' ? (item.nameRu ?? item.name) : item.name
}

export function categoryName(s: Pick<AppState, 'categories'>, id: string): string {
  return localized(s.categories.find((c) => c.id === id)) ?? id
}
/** O'lchov birligi joriy tilda / Единица измерения на текущем языке. */
export function categoryUnit(s: Pick<AppState, 'categories'>, id: string): string {
  const unit = s.categories.find((c) => c.id === id)?.unit
  if (!unit) return ''
  return pickText(currentLang(), UNIT_LABELS[unit] ?? { uz: unit, ru: unit })
}
export function mahallaName(s: Pick<AppState, 'mahallas'>, id?: string): string {
  return localized(s.mahallas.find((m) => m.id === id)) ?? '—'
}
export function sectorName(s: Pick<AppState, 'sectors'>, id: string): string {
  return localized(s.sectors.find((x) => x.id === id)) ?? id
}
export function outletTypeName(s: Pick<AppState, 'outletTypes'>, id: string): string {
  return localized(s.outletTypes.find((t) => t.id === id)) ?? id
}
export function userName(s: Pick<AppState, 'users'>, id: string): string {
  const u = s.users.find((x) => x.id === id)
  return u ? u.name : id
}
/** Foydalanuvchi tashkiloti joriy tilda / Организация пользователя на текущем языке. */
export function userOrg(user: Pick<User, 'org' | 'orgRu'> | null | undefined): string {
  if (!user) return ''
  return currentLang() === 'ru' ? (user.orgRu ?? user.org ?? '') : (user.org ?? '')
}

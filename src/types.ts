// ─── Домены и справочники ────────────────────────────────────────────────────

// Barcha spravochniklarda: name — o'zbekcha (lotin), nameRu — ruscha.
// Во всех справочниках: name — узбекский (латиница), nameRu — русский.

/** Viloyat tarkibidagi tuman / Район в составе области */
export interface District {
  id: string
  name: string
  nameRu?: string
  /** aholi soni / население — для нормировки показателей */
  population: number
  /** pilot tuman — to'liq ma'lumot bazasi / пилотный район с полными данными */
  isPilot?: boolean
}

export interface Mahalla {
  id: string
  districtId: string
  name: string
  nameRu?: string
}

export interface Sector {
  id: string
  name: string
  nameRu?: string
}

/** O'lchov birligi kodi — ko'rsatish uchun UNIT_LABELS / unitLabel() ishlatiladi.
 *  Код единицы измерения — для показа используйте UNIT_LABELS / unitLabel(). */
export type Unit =
  | 'dona'
  | 'kg'
  | 't'
  | 'l'
  | 'm'
  | 'm2'
  | 'm3'
  | 'qop'
  | 'list'
  | 'rulon'
  | 'komplekt'
  | 'xizmat'

export type CapexLevel = 'low' | 'mid' | 'high'

export interface Category {
  id: string
  sectorId: string
  name: string
  nameRu?: string
  unit: Unit
  capexLevel: CapexLevel
  isService?: boolean
  /** сырьё/комплектующие — участвует в B2B-расчёте */
  isRawMaterial?: boolean
  /** ishlab chiqarishni boshlash uchun taxminiy uskuna narxi, so'm
   *  ориентировочная стоимость оборудования для старта, сум */
  capexEstimate?: number
  /** o'zgaruvchan xarajatlar ulushi (xom ashyo, energiya) 0..1
   *  доля переменных затрат в цене (сырьё, энергия) */
  variableCostShare?: number
  /** oyiga bitta ishchi ishlab chiqara oladigan hajm — kadr ehtiyojini hisoblash uchun
   *  выработка на одного работника в месяц — для расчёта потребности в кадрах */
  outputPerWorker?: number
}

export interface OutletType {
  id: string
  name: string
  nameRu?: string
}

// ─── Реестр ──────────────────────────────────────────────────────────────────

export type RegistrySource = 'taxRegistry' | 'field'
export type RegistryStatus = 'active' | 'confirmedInField' | 'notFound' | 'closed' | 'refused'

export interface Outlet {
  id: string
  districtId: string
  name: string
  outletTypeId: string
  mahallaId: string
  source: RegistrySource
  status: RegistryStatus
  address?: string
  contactName?: string
  contactPhone?: string
}

export interface Producer {
  id: string
  districtId: string
  name: string
  mahallaId: string
  /** soha (o'zbekcha) / отрасль (узб.) */
  industry: string
  /** отрасль (рус.) */
  industryRu?: string
  source: RegistrySource
  status: RegistryStatus
  contactName?: string
  contactPhone?: string
}

// ─── Анкеты ──────────────────────────────────────────────────────────────────

export type SourceType = 'local' | 'otherDistrict' | 'import'

export interface SupplySource {
  type: SourceType
  /** доля 0..1 */
  share: number
  /** откуда именно (город/район/страна) */
  origin?: string
}

export type Readiness = 'yes' | 'yesIfPrice' | 'yesIfQuality' | 'no'
export type SalesHealth = 'deficit' | 'stable' | 'slow'
export type SurveyStatus = 'draft' | 'submitted' | 'returned' | 'verified'

/** Nega mahalliy mahsulot olinmaydi — ishonch indeksi uchun
 *  Почему не берут местное — для индекса доверия */
export type RefuseReason =
  | 'quality'
  | 'unstable'
  | 'noPackaging'
  | 'noDocs'
  | 'price'
  | 'noDeferred'
  | 'habit'

export interface SurveyLine {
  id: string
  categoryId: string
  /** объём продаж в обычный месяц */
  monthlyVolume: number
  unit: Unit
  /** средняя розничная цена, сум/ед */
  avgPrice: number
  sources: SupplySource[]
  salesHealth: SalesHealth
  /** месяцы пикового спроса, 1..12 */
  peakMonths: number[]
  readyToBuyLocal: Readiness
  desiredLocalVolume?: number
  consentShareContact: boolean
  /** nega mahalliydan olinmaydi / почему не берут местное — индекс доверия */
  refuseReasons?: RefuseReason[]
  comment?: string
}

export interface OutletSurvey {
  id: string
  outletId: string
  moderatorId: string
  /** период, например 2026-Q3 */
  period: string
  status: SurveyStatus
  createdAt: string
  lines: SurveyLine[]
  /** «чего не хватает в районе?» */
  openAnswer?: string
  returnComment?: string
}

export interface ProducerLine {
  id: string
  categoryId: string
  /** фактический выпуск, ед/мес */
  actualOutput: number
  /** максимальная мощность, ед/мес */
  maxCapacity: number
  unit: Unit
  /** доля продаж внутри района 0..1 */
  inDistrictShare: number
  sellsTo?: string
}

export interface InputLine {
  id: string
  /** категория сырья из справочника (или freeName, если нет в справочнике) */
  categoryId?: string
  freeName?: string
  monthlyVolume: number
  unit: Unit
  approxPrice?: number
  sources: SupplySource[]
  supplyProblems: string[]
  wantLocalSupplier: Readiness
  desiredLocalVolume?: number
  consentShareContact: boolean
}

/** Ishlab chiqarishdan qoladigan chiqindi va qo'shimcha mahsulot (Waste-to-Value).
 *  Отходы и побочные продукты производства. */
export type WasteUse = 'discard' | 'sellCheap' | 'burn' | 'payToRemove' | 'feed' | 'other'

export interface WasteLine {
  id: string
  /** chiqindi turi — справочник или свободный ввод */
  categoryId?: string
  freeName?: string
  monthlyVolume: number
  unit: Unit
  /** hozir u bilan nima qilinadi / что делают сейчас */
  currentUse: WasteUse
  /** sotilsa — narx; chiqarib yuborilsa — xarajat (manfiy)
   *  цена продажи или (отрицательная) стоимость вывоза, сум/ед */
  currentPrice?: number
  /** qayta ishlovchiga berishga tayyorlik / готовность отдать переработчику */
  readyToSupply: Readiness
  consentShareContact: boolean
}

export interface ProducerSurvey {
  id: string
  producerId: string
  moderatorId: string
  period: string
  status: SurveyStatus
  createdAt: string
  /** что производит */
  lines: ProducerLine[]
  /** из чего производит (сырьё) — B2B */
  inputs: InputLine[]
  /** что остаётся (отходы) — R2V */
  wastes?: WasteLine[]
  readyToExpand?: boolean
  problems?: string[]
  returnComment?: string
}

// ─── Расчёт ниш ──────────────────────────────────────────────────────────────

/** b2c — chakana savdo talabi · b2b — ishlab chiqaruvchilar xom ashyosi · r2v — chiqindidan daromad */
export type NicheType = 'b2c' | 'b2b' | 'r2v'
export type ConfidenceLevel = 'high' | 'medium' | 'low'
export type NicheStatus = 'free' | 'inProgress' | 'closed'

export interface NicheRow {
  categoryId: string
  nicheType: NicheType
  /** спрос D, ед/мес (экстраполированный) */
  demand: number
  /** местное предложение S, ед/мес */
  supply: number
  /** завоз G = D − S, ед/мес */
  gap: number
  /** резерв мощностей местных производителей R */
  reserve: number
  /** доступный рынок A = G × готовность, ед/мес */
  available: number
  /** медианная розничная цена, сум/ед */
  medianPrice: number
  /** завоз в деньгах (закупочные цены), сум/мес */
  gapMoney: number
  /** доступный рынок в деньгах, сум/мес */
  availableMoney: number
  /** Индекс возможностей 0..100 */
  score: number
  factors: { M: number; W: number; C: number; T: number; E: number }
  confidence: ConfidenceLevel
  /** прошла пороги значимости → показывается в рейтинге */
  isNiche: boolean
  /** сколько точек/производителей покупают категорию */
  buyersCount: number
  /** из них готовы к контакту (банк предзаказов) */
  preordersCount: number
  /** суммарный желаемый объём предзаказов, ед/мес */
  preorderVolume: number
  /** покрытие опроса по этой категории 0..1 */
  coverage: number
  surveyedCount: number
  /** число местных производителей категории */
  localProducersCount: number
  /** откуда завозится (топ направлений) */
  originTop: string[]
  /** доля крупнейшего покупателя (B2B), 0..1 */
  concentration?: number
  status: NicheStatus
  /** остаток доступного рынка после заявленных объёмов */
  availableRemaining: number
  /** ishonch indeksi: narx emas, sifat/hujjat sababli yopiq bozor ulushi 0..1
   *  индекс доверия: доля рынка, закрытая не ценой, а качеством/документами */
  trustBarrier?: number
  /** eng ko'p uchraydigan rad etish sabablari / самые частые причины отказа */
  refuseTop?: RefuseReason[]
}

/** Viloyat darajasidagi jamlanma / агрегат уровня области */
export interface RegionNicheRow {
  categoryId: string
  nicheType: NicheType
  /** viloyat bo'yicha jami / суммы по всей области */
  demand: number
  supply: number
  gap: number
  available: number
  gapMoney: number
  availableMoney: number
  /** nisha bo'sh bo'lgan tumanlar / районы, где ниша свободна */
  districtIds: string[]
  /** eng katta chetdan keltirish hajmi bo'yicha tumanlar */
  topDistricts: { districtId: string; gapMoney: number; available: number }[]
  score: number
  confidence: ConfidenceLevel
  buyersCount: number
  preordersCount: number
  localProducersCount: number
  /** bitta yirik ishlab chiqarish bilan yopish mumkin bo'lgan nisha
   *  ниша, которую выгодно закрыть одним крупным производством на область */
  isRegionalOpportunity: boolean
}

export interface NicheCalc {
  period: string
  version: number
  publishedAt: string
  /** har bir tuman uchun qatorlar / строки по каждому району */
  byDistrict: Record<string, NicheRow[]>
  /** viloyat jamlanmasi / агрегат по области */
  region: RegionNicheRow[]
}

// ─── Заявки молодёжи ─────────────────────────────────────────────────────────

export type ApplicationStatus = 'new' | 'consulting' | 'launching' | 'working' | 'rejected'

export interface Application {
  id: string
  districtId: string
  categoryId: string
  nicheType: NicheType
  name: string
  age?: number
  phone: string
  mahallaId?: string
  experience?: string
  /** планируемый объём производства, ед/мес */
  plannedVolume?: number
  status: ApplicationStatus
  createdAt: string
}

// ─── Пользователи ────────────────────────────────────────────────────────────

/** region — viloyat darajasidagi foydalanuvchi (barcha tumanlarni ko'radi) */
export type Role = 'guest' | 'youth' | 'moderator' | 'admin' | 'exec' | 'region'

export interface User {
  id: string
  name: string
  role: Role
  /** foydalanuvchi tumani; viloyat roli uchun bo'sh / район пользователя; для роли области пуст */
  districtId?: string
  /** tashkilot (o'zbekcha) / организация (узб.) */
  org?: string
  /** организация (рус.) */
  orgRu?: string
}

// ─── Настройки расчёта ───────────────────────────────────────────────────────

// ─── Biznes-reja / Бизнес-план ───────────────────────────────────────────────

export type PlanScope = 'district' | 'region'
export type PlanPriority = 'fastIncome' | 'scale'

export interface PlanProfile {
  /** boshlang'ich sarmoya, so'm / стартовый капитал */
  capital: number
  hasPremises: boolean
  hasEquipment: boolean
  hasTransport: boolean
  teamSize: number
  experience?: string
  districtId: string
  mahallaId?: string
  priority: PlanPriority
  /** viloyat miqyosidagi loyiha / проект областного масштаба */
  scope: PlanScope
  /** nishani egallash maqsadi 0..1 (10%, 30%, 50%) */
  targetShare: number
}

export interface PlanFinance {
  capex: number
  targetVolume: number
  unit: Unit
  pricePerUnit: number
  revenue: number
  variableCosts: number
  fixedCosts: number
  grossProfit: number
  netProfit: number
  breakEvenVolume: number
  paybackMonths: number
  workersNeeded: number
  /** kredit kerak bo'lsa / если нужен кредит */
  loanAmount: number
  monthlyLoanPayment: number
}

export interface BusinessPlan {
  id: string
  createdAt: string
  scope: PlanScope
  districtId: string
  categoryId: string
  nicheType: NicheType
  profile: PlanProfile
  finance: PlanFinance
  /** tanlangan nisha bo'yicha bozor ko'rsatkichlari (hisob-kitobdan) */
  market: {
    demand: number
    gap: number
    available: number
    availableMoney: number
    buyersCount: number
    preordersCount: number
    confidence: ConfidenceLevel
    originTop: string[]
    /** viloyat rejasi uchun — qamrab olinadigan tumanlar */
    districtIds?: string[]
  }
  /** matn bloklari (uz/ru) — hisob-kitob asosida shakllantiriladi */
  sections: { titleUz: string; titleRu: string; bodyUz: string; bodyRu: string }[]
  /** mos keladigan davlat qo'llab-quvvatlash choralari */
  supportMeasures: string[]
  risks: { uz: string; ru: string }[]
}

export interface CalcSettings {
  /** порог значимости ниши, сум/мес */
  nicheMoneyThreshold: number
  /** коэффициент розница → закупка */
  purchaseCoef: number
  /** веса Индекса возможностей */
  weights: { M: number; W: number; C: number; T: number; E: number }
  /** минимальное покрытие для экстраполяции без потолка */
  minCoverage: number
  period: string
}

// Muborak tumani demo ma'lumotlari (pilot: qurilish materiallari + ishlab chiqarish repisi).
// Демо-данные Муборакского района (пилот: стройматериалы + перепись производств).
// Генерация детерминированная (seed) — цифры стабильны между перезапусками.

import type {
  Application,
  CalcSettings,
  Category,
  Mahalla,
  Outlet,
  OutletSurvey,
  OutletType,
  Producer,
  ProducerSurvey,
  Readiness,
  RefuseReason,
  Sector,
  SupplySource,
  SurveyLine,
  Unit,
  User,
  WasteLine,
} from '../types'
import { PILOT_DISTRICT_ID } from './districts'

// ─── Простой seeded PRNG (mulberry32) ────────────────────────────────────────
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rng = mulberry32(20260716)

export const PERIOD = '2026-Q3'

// ─── Справочники ─────────────────────────────────────────────────────────────

const pilotMahallas: Mahalla[] = [
  { id: 'm1', districtId: PILOT_DISTRICT_ID, name: 'Sardoba', nameRu: 'Сардоба' },
  { id: 'm2', districtId: PILOT_DISTRICT_ID, name: "Ko'hnashahar", nameRu: 'Кухнашахар' },
  { id: 'm3', districtId: PILOT_DISTRICT_ID, name: 'Tong', nameRu: 'Тонг' },
  { id: 'm4', districtId: PILOT_DISTRICT_ID, name: 'Mustaqillik', nameRu: 'Мустакиллик' },
  { id: 'm5', districtId: PILOT_DISTRICT_ID, name: 'Guliston', nameRu: 'Гулистон' },
  { id: 'm6', districtId: PILOT_DISTRICT_ID, name: 'Navbahor', nameRu: 'Навбахор' },
  { id: 'm7', districtId: PILOT_DISTRICT_ID, name: 'Paxtakor', nameRu: 'Пахтакор' },
  { id: 'm8', districtId: PILOT_DISTRICT_ID, name: "Do'stlik", nameRu: "Дустлик" },
]

export const sectors: Sector[] = [
  { id: 'sec-build', name: 'Qurilish materiallari', nameRu: 'Стройматериалы' },
  { id: 'sec-raw', name: 'Xom ashyo va butlovchilar', nameRu: 'Сырьё и комплектующие' },
  { id: 'sec-furniture', name: 'Mebel va duradgorlik buyumlari', nameRu: 'Мебель и столярные изделия' },
  { id: 'sec-food', name: 'Oziq-ovqat mahsulotlari', nameRu: 'Продукты питания' },
  { id: 'sec-other', name: 'Boshqa ishlab chiqarish', nameRu: 'Прочее производство' },
]

export const outletTypes: OutletType[] = [
  { id: 't-base', name: 'Qurilish bazasi', nameRu: 'Стройбаза' },
  { id: 't-shop', name: "Qurilish mollari do'koni", nameRu: 'Магазин стройматериалов' },
  { id: 't-house', name: "Xo'jalik mollari do'koni", nameRu: 'Хозяйственный магазин' },
  { id: 't-san', name: 'Santexnika va elektrika', nameRu: 'Сантехника и электрика' },
]

const cat = (
  id: string,
  sectorId: string,
  name: string,
  nameRu: string,
  unit: Unit,
  capexLevel: Category['capexLevel'],
  isRawMaterial = false,
): Category => ({
  id,
  sectorId,
  name,
  nameRu,
  unit,
  capexLevel,
  isRawMaterial,
  ...(FINANCE_BY_CATEGORY[id] ?? {}),
})

/** Biznes-reja hisob-kitobi uchun moliyaviy parametrlar.
 *  Финансовые параметры для расчёта бизнес-плана:
 *  capexEstimate — uskuna narxi, variableCostShare — o'zgaruvchan xarajat ulushi,
 *  outputPerWorker — bitta ishchining oylik ishlab chiqarishi. */
const FINANCE_BY_CATEGORY: Record<
  string,
  Pick<Category, 'capexEstimate' | 'variableCostShare' | 'outputPerWorker'>
> = {
  paving: { capexEstimate: 180_000_000, variableCostShare: 0.55, outputPerWorker: 900 },
  curb: { capexEstimate: 120_000_000, variableCostShare: 0.55, outputPerWorker: 700 },
  slag: { capexEstimate: 90_000_000, variableCostShare: 0.6, outputPerWorker: 2_500 },
  gasblock: { capexEstimate: 260_000_000, variableCostShare: 0.58, outputPerWorker: 1_800 },
  foam: { capexEstimate: 150_000_000, variableCostShare: 0.5, outputPerWorker: 700 },
  mesh: { capexEstimate: 85_000_000, variableCostShare: 0.62, outputPerWorker: 120 },
  furniture: { capexEstimate: 250_000_000, variableCostShare: 0.6, outputPerWorker: 12 },
  sofa: { capexEstimate: 190_000_000, variableCostShare: 0.6, outputPerWorker: 10 },
  windowpvc: { capexEstimate: 320_000_000, variableCostShare: 0.65, outputPerWorker: 25 },
  unif: { capexEstimate: 70_000_000, variableCostShare: 0.5, outputPerWorker: 250 },
  bread: { capexEstimate: 120_000_000, variableCostShare: 0.55, outputPerWorker: 6_000 },
  metalware: { capexEstimate: 140_000_000, variableCostShare: 0.58, outputPerWorker: 15 },
  drymix: { capexEstimate: 210_000_000, variableCostShare: 0.6, outputPerWorker: 900 },
  putty: { capexEstimate: 160_000_000, variableCostShare: 0.58, outputPerWorker: 1_800 },
  paint: { capexEstimate: 230_000_000, variableCostShare: 0.62, outputPerWorker: 1_200 },
  doorint: { capexEstimate: 200_000_000, variableCostShare: 0.6, outputPerWorker: 14 },
  doormet: { capexEstimate: 240_000_000, variableCostShare: 0.62, outputPerWorker: 10 },
  dsp: { capexEstimate: 380_000_000, variableCostShare: 0.7, outputPerWorker: 220 },
  pigment: { capexEstimate: 190_000_000, variableCostShare: 0.55, outputPerWorker: 400 },
  foamrubber: { capexEstimate: 210_000_000, variableCostShare: 0.6, outputPerWorker: 180 },
}

export const categories: Category[] = [
  // B2C: стройматериалы (розница)
  cat('cement', 'sec-build', 'Sement M400 (50 kg qop)', 'Цемент М400 (мешок 50 кг)', 'qop', 'high'),
  cat('brick', 'sec-build', "Keramik g'isht", 'Кирпич керамический', 'dona', 'high'),
  cat('slag', 'sec-build', 'Shlakblok', 'Шлакоблок', 'dona', 'low'),
  cat('gasblock', 'sec-build', 'Gazoblok', 'Газоблок', 'dona', 'mid'),
  cat('paving', 'sec-build', 'Trotuar plitkasi', 'Тротуарная плитка', 'm2', 'low'),
  cat('curb', 'sec-build', 'Bordyur', 'Бордюр', 'dona', 'low'),
  cat('drymix', 'sec-build', 'Quruq gips suvoq (25 kg qop)', 'Штукатурка сухая (мешок 25 кг)', 'qop', 'mid'),
  cat('putty', 'sec-build', 'Shpaklyovka', 'Шпаклёвка', 'kg', 'mid'),
  cat('paint', 'sec-build', "Suvli emulsion bo'yoq", 'Краска водоэмульсионная', 'l', 'mid'),
  cat('gips', 'sec-build', 'Gipsokarton', 'Гипсокартон', 'list', 'high'),
  cat('profile', 'sec-build', 'Gipsokarton profili', 'Профиль для гипсокартона', 'dona', 'mid'),
  cat('foam', 'sec-build', 'Penoplast (issiqlik izolyatsiyasi)', 'Пенопласт (утеплитель)', 'list', 'low'),
  cat('windowpvc', 'sec-build', 'PVX derazalar (buyurtmaga)', 'Окна ПВХ (на заказ)', 'komplekt', 'mid'),
  cat('doorint', 'sec-build', 'Ichki eshiklar', 'Двери межкомнатные', 'dona', 'mid'),
  cat('doormet', 'sec-build', 'Metall eshiklar', 'Двери металлические', 'dona', 'mid'),
  cat('mesh', 'sec-build', "To'r-rabitsa", 'Сетка-рабица', 'rulon', 'low'),
  cat('nails', 'sec-build', 'Mahkamlagichlar (mix, shurup)', 'Крепёж (гвозди, саморезы)', 'kg', 'high'),
  cat('cable', 'sec-build', 'Elektr kabeli', 'Кабель электрический', 'm', 'high'),
  cat('pipe', 'sec-build', 'PVX quvurlar', 'Трубы ПВХ', 'm', 'high'),
  cat('laminate', 'sec-build', 'Laminat', 'Ламинат', 'm2', 'high'),
  cat('tile', 'sec-build', 'Keramik plitka (kafel)', 'Плитка керамическая (кафель)', 'm2', 'high'),
  cat('mixer', 'sec-build', 'Smesitellar', 'Смесители', 'dona', 'high'),
  cat('sand', 'sec-build', 'Qurilish qumi', 'Песок строительный', 'm3', 'low'),
  cat('gravel', 'sec-build', "Shag'al", 'Щебень', 'm3', 'low'),
  // Продукция производителей (перепись)
  cat('furniture', 'sec-furniture', 'Korpusli mebel (shkaf, oshxona)', 'Мебель корпусная (шкафы, кухни)', 'dona', 'mid'),
  cat('sofa', 'sec-furniture', 'Yumshoq mebel', 'Мягкая мебель', 'dona', 'mid'),
  cat('bread', 'sec-food', 'Non va nonvoyxona mahsulotlari', 'Хлеб и выпечка', 'dona', 'low'),
  cat('unif', 'sec-other', 'Maxsus kiyim', 'Спецодежда', 'dona', 'low'),
  cat('metalware', 'sec-other', 'Metall buyumlar (darvoza, panjara)', 'Металлоизделия (ворота, решётки)', 'komplekt', 'mid'),
  // B2B: сырьё и комплектующие
  cat('dsp', 'sec-raw', 'Laminatlangan DSP', 'ДСП ламинированное', 'list', 'mid', true),
  cat('furn', 'sec-raw', 'Mebel furniturasi', 'Фурнитура мебельная', 'komplekt', 'high', true),
  cat('edge', 'sec-raw', 'PVX kromka', 'Кромка ПВХ', 'rulon', 'high', true),
  cat('pvcprof', 'sec-raw', 'PVX deraza profili', 'Профиль ПВХ оконный', 'm', 'high', true),
  cat('winfurn', 'sec-raw', 'Deraza furniturasi', 'Фурнитура оконная', 'komplekt', 'high', true),
  cat('glass', 'sec-raw', 'Listli oyna', 'Стекло листовое', 'm2', 'high', true),
  cat('pigment', 'sec-raw', 'Beton uchun pigment', 'Пигмент для бетона', 'kg', 'high', true),
  cat('flour', 'sec-raw', 'Oliy nav un', 'Мука высшего сорта', 'kg', 'mid', true),
  cat('yeast', 'sec-raw', 'Xamirturush', 'Дрожжи', 'kg', 'high', true),
  cat('fabric', 'sec-raw', 'Mato (mebel, maxsus kiyim)', 'Ткань (мебельная, спецодежда)', 'm', 'high', true),
  cat('foamrubber', 'sec-raw', 'Porolon', 'Поролон', 'list', 'mid', true),
  cat('metalprokat', 'sec-raw', 'Metall prokat (burchak, profil quvur)', 'Металлопрокат (уголок, профтруба)', 't', 'high', true),
]

// ─── Пользователи (демо-вход без пароля) ─────────────────────────────────────

export const users: User[] = [
  { id: 'u-region', name: 'Viloyat hokimligi', role: 'region', org: 'Qashqadaryo viloyati hokimligi', orgRu: 'Хокимият Кашкадарьинской области' },
  { id: 'u-admin', name: 'Aziz Karimov', role: 'admin', districtId: PILOT_DISTRICT_ID, org: 'Tuman hokimligi', orgRu: 'Хокимият района' },
  { id: 'u-tax', name: 'Baxtiyor Toshev', role: 'moderator', districtId: PILOT_DISTRICT_ID, org: 'Soliq inspeksiyasi', orgRu: 'Налоговая инспекция' },
  { id: 'u-biz', name: "Dilnoza Yo'ldosheva", role: 'moderator', districtId: PILOT_DISTRICT_ID, org: "Biznesni rivojlantirish bo'limi", orgRu: 'Отдел развития бизнеса' },
  { id: 'u-yia', name: 'Jasur Ergashev', role: 'moderator', districtId: PILOT_DISTRICT_ID, org: 'Yoshlar ishlari agentligi', orgRu: 'Агентство по делам молодёжи' },
  { id: 'u-youth', name: 'Dilshod Normatov', role: 'youth', districtId: PILOT_DISTRICT_ID, org: 'Tong mahallasi', orgRu: 'махалля Тонг' },
  { id: 'u-exec', name: 'Tuman rahbariyati', role: 'exec', districtId: PILOT_DISTRICT_ID, org: 'Hokimlik', orgRu: 'Хокимият' },
]

// ─── Реестр точек ────────────────────────────────────────────────────────────

const outletNames: [string, string, string][] = [
  // [название, тип, махалля]
  ['Qurilish bazasi «Baraka qurilish»', 't-base', 'm1'],
  ['Qurilish bazasi «Muborak qurilish savdo»', 't-base', 'm2'],
  ['Qurilish bazasi «Ustun»', 't-base', 'm4'],
  ['Qurilish bazasi «Toshtemir ota»', 't-base', 'm6'],
  ['«Qurilish bozori №1»', 't-base', 'm3'],
  ["Do'kon «Qurilish mollari» (Sardoba)", 't-shop', 'm1'],
  ["Do'kon «Oq uy»", 't-shop', 'm2'],
  ["Do'kon «Imorat»", 't-shop', 'm3'],
  ["Do'kon «Mustahkam»", 't-shop', 'm4'],
  ["Do'kon «Bunyod»", 't-shop', 'm5'],
  ["Do'kon «Qulay narx»", 't-shop', 'm6'],
  ["Do'kon «Zamin qurilish»", 't-shop', 'm7'],
  ["Do'kon «Obod uy»", 't-shop', 'm8'],
  ["Xo'jalik do'koni «Uy-ro'zg'or»", 't-house', 'm1'],
  ["Xo'jalik do'koni «Hamma narsa»", 't-house', 'm3'],
  ["Xo'jalik do'koni «Mehnat»", 't-house', 'm5'],
  ["Xo'jalik do'koni «Fayz»", 't-house', 'm7'],
  ['«Santexnika plyus»', 't-san', 'm2'],
  ['«Elektro dom»', 't-san', 'm4'],
  ['«Aqua servis»', 't-san', 'm6'],
]

const pilotOutlets: Outlet[] = outletNames.map(([name, outletTypeId, mahallaId], i) => ({
  id: `o${i + 1}`,
  districtId: PILOT_DISTRICT_ID,
  name,
  outletTypeId,
  mahallaId,
  source: i % 5 === 4 ? 'field' : 'taxRegistry',
  status: 'confirmedInField',
  contactName: undefined,
  contactPhone: undefined,
}))

// Не опрошены (для честного coverage): o5 (стройбаза), o13 (магазин), o17 (хозмаг), o20 (сантехника)
const NOT_SURVEYED = new Set(['o5', 'o13', 'o17', 'o20'])

// ─── Реестр производителей ───────────────────────────────────────────────────

const D = PILOT_DISTRICT_ID
const pilotProducers: Producer[] = [
  { id: 'p1', districtId: D, name: 'YaTT «Bunyodkor» — trotuar plitkasi sexi', mahallaId: 'm1', industry: 'Qurilish materiallari', industryRu: 'Стройматериалы', source: 'taxRegistry', status: 'confirmedInField' },
  { id: 'p2', districtId: D, name: '«Ustoz» mebel sexi', mahallaId: 'm2', industry: 'Mebel', industryRu: 'Мебель', source: 'taxRegistry', status: 'confirmedInField' },
  { id: 'p3', districtId: D, name: '«Komron mebel» sexi', mahallaId: 'm4', industry: 'Mebel', industryRu: 'Мебель', source: 'taxRegistry', status: 'confirmedInField' },
  { id: 'p4', districtId: D, name: '«Oyna Plast» deraza sexi', mahallaId: 'm3', industry: 'PVX derazalar', industryRu: 'Окна ПВХ', source: 'taxRegistry', status: 'confirmedInField' },
  { id: 'p5', districtId: D, name: '«Baraka non» nonvoyxonasi', mahallaId: 'm5', industry: 'Oziq-ovqat ishlab chiqarish', industryRu: 'Пищевое производство', source: 'taxRegistry', status: 'confirmedInField' },
  { id: 'p6', districtId: D, name: "«Go'zal libos» tikuv sexi", mahallaId: 'm6', industry: 'Tikuvchilik', industryRu: 'Швейное производство', source: 'field', status: 'confirmedInField' },
  { id: 'p7', districtId: D, name: 'YaTT «Temir usta» — metall buyumlari', mahallaId: 'm7', industry: 'Metallga ishlov berish', industryRu: 'Металлообработка', source: 'taxRegistry', status: 'confirmedInField' },
]

// ═══ VILOYAT: boshqa tumanlar reyestri / реестр остальных районов ════════════
// Har bir tuman uchun ko'lam (scale) va so'rov qamrovi (coverage) belgilanadi.

interface DistrictSpec {
  id: string
  scale: number // hajm koeffitsienti
  coverage: number // so'rov qamrovi 0..1
  outletCount: number
  producerCount: number
  mahallaNames: [string, string][] // [uz, ru]
}

const EXTRA_DISTRICTS: DistrictSpec[] = [
  { id: 'd-qarshi-c', scale: 2.2, coverage: 0.7, outletCount: 20, producerCount: 6, mahallaNames: [['Mustaqillik', 'Мустакиллик'], ['Bunyodkor', 'Бунёдкор'], ["Do'stlik", 'Дустлик'], ['Yangiobod', 'Янгиобод'], ['Sanoat', 'Саноат']] },
  { id: 'd-shahrisabz', scale: 1.6, coverage: 0.65, outletCount: 16, producerCount: 5, mahallaNames: [['Registon', 'Регистон'], ['Oqsaroy', 'Оксарой'], ['Chorsu', 'Чорсу'], ['Guliston', 'Гулистон']] },
  { id: 'd-kitob', scale: 1.3, coverage: 0.55, outletCount: 14, producerCount: 4, mahallaNames: [['Markaz', 'Марказ'], ['Shirinbuloq', 'Ширинбулок'], ['Qishloq', 'Кишлок']] },
  { id: 'd-koson', scale: 1.2, coverage: 0.6, outletCount: 13, producerCount: 4, mahallaNames: [['Koson markaz', 'Косон марказ'], ['Navro’z', 'Навруз'], ['Obod', 'Обод']] },
  { id: 'd-guzor', scale: 1.1, coverage: 0.45, outletCount: 11, producerCount: 3, mahallaNames: [["G'uzor markaz", 'Гузар марказ'], ['Yangiyer', 'Янгиер'], ['Tinchlik', 'Тинчлик']] },
  { id: 'd-chiroqchi', scale: 1.4, coverage: 0.4, outletCount: 12, producerCount: 3, mahallaNames: [['Chiroqchi markaz', 'Чиракчи марказ'], ['Bahoriston', 'Бахористон'], ['Yangihayot', 'Янгихаёт']] },
  { id: 'd-yakkabog', scale: 1.0, coverage: 0.35, outletCount: 10, producerCount: 2, mahallaNames: [["Yakkabog' markaz", 'Яккабог марказ'], ['Sharq', 'Шарк']] },
]

const OUTLET_TYPE_MIX: string[] = ['t-base', 't-shop', 't-shop', 't-house', 't-san', 't-shop', 't-base']
const OUTLET_PREFIX: Record<string, [string, string]> = {
  't-base': ['Qurilish bazasi', 'Стройбаза'],
  't-shop': ["Qurilish mollari do'koni", 'Магазин стройматериалов'],
  't-house': ["Xo'jalik do'koni", 'Хозмаг'],
  't-san': ['Santexnika', 'Сантехника'],
}
const OUTLET_TITLES = ['Baraka', 'Obod', 'Nur', 'Zamin', 'Marvarid', 'Yangi uy', 'Imorat', 'Ustun', 'Oq uy', 'Diyor', 'Mehr', 'Bunyod', 'Sardor', 'Farovon', 'Salom', 'Chinor', 'Shodlik', 'Poytaxt', 'Katta bozor', 'Qulay']

const PRODUCER_TEMPLATES: { name: string; industry: string; industryRu: string; cats: string[] }[] = [
  { name: 'trotuar plitkasi sexi', industry: 'Qurilish materiallari', industryRu: 'Стройматериалы', cats: ['paving', 'curb'] },
  { name: 'mebel sexi', industry: 'Mebel', industryRu: 'Мебель', cats: ['furniture'] },
  { name: 'deraza sexi', industry: 'PVX derazalar', industryRu: 'Окна ПВХ', cats: ['windowpvc'] },
  { name: 'nonvoyxona', industry: 'Oziq-ovqat ishlab chiqarish', industryRu: 'Пищевое производство', cats: ['bread'] },
  { name: 'tikuv sexi', industry: 'Tikuvchilik', industryRu: 'Швейное производство', cats: ['unif'] },
  { name: 'metall buyumlari ustaxonasi', industry: 'Metallga ishlov berish', industryRu: 'Металлообработка', cats: ['metalware'] },
  { name: 'shlakblok sexi', industry: 'Qurilish materiallari', industryRu: 'Стройматериалы', cats: ['slag'] },
]
const PRODUCER_TITLES = ['Baraka', 'Nur', 'Sardor', 'Ustoz', 'Diyor', 'Zamin', 'Marvarid', 'Yangi asr']

const extraMahallas: Mahalla[] = []
const extraOutlets: Outlet[] = []
const extraProducers: Producer[] = []
/** tuman bo'yicha hajm koeffitsienti — anketalarni generatsiya qilishda ishlatiladi */
const DISTRICT_SCALE = new Map<string, number>([[PILOT_DISTRICT_ID, 1]])
const districtOfOutlet = new Map<string, string>()

for (const ds of EXTRA_DISTRICTS) {
  DISTRICT_SCALE.set(ds.id, ds.scale)
  const short = ds.id.replace('d-', '')
  ds.mahallaNames.forEach(([uz, ru], i) => {
    extraMahallas.push({ id: `${short}-m${i + 1}`, districtId: ds.id, name: uz, nameRu: ru })
  })
  for (let i = 0; i < ds.outletCount; i++) {
    const type = OUTLET_TYPE_MIX[i % OUTLET_TYPE_MIX.length]
    const mahallaId = `${short}-m${(i % ds.mahallaNames.length) + 1}`
    const title = OUTLET_TITLES[(i * 3 + short.length) % OUTLET_TITLES.length]
    const id = `${short}-o${i + 1}`
    extraOutlets.push({
      id,
      districtId: ds.id,
      name: `${OUTLET_PREFIX[type][0]} «${title}»`,
      outletTypeId: type,
      mahallaId,
      source: i % 4 === 3 ? 'field' : 'taxRegistry',
      status: 'confirmedInField',
    })
    districtOfOutlet.set(id, ds.id)
    // qamrovga ko'ra bir qism nuqta so'rovdan o'tkazilmaydi
    if (rng() > ds.coverage) NOT_SURVEYED.add(id)
  }
  for (let i = 0; i < ds.producerCount; i++) {
    const tpl = PRODUCER_TEMPLATES[i % PRODUCER_TEMPLATES.length]
    const title = PRODUCER_TITLES[(i * 2 + short.length) % PRODUCER_TITLES.length]
    extraProducers.push({
      id: `${short}-p${i + 1}`,
      districtId: ds.id,
      name: `«${title}» ${tpl.name}`,
      mahallaId: `${short}-m${(i % ds.mahallaNames.length) + 1}`,
      industry: tpl.industry,
      industryRu: tpl.industryRu,
      source: i % 5 === 4 ? 'field' : 'taxRegistry',
      status: 'confirmedInField',
    })
  }
}

// Barcha tumanlar bo'yicha yagona ro'yxatlar / единые списки по всем районам
export const mahallas: Mahalla[] = [...pilotMahallas, ...extraMahallas]
export const outlets: Outlet[] = [...pilotOutlets, ...extraOutlets]
export const producers: Producer[] = [...pilotProducers, ...extraProducers]

// ─── Спецификация товарных строк розницы ─────────────────────────────────────

interface CatSpec {
  categoryId: string
  types: string[] // какие типы точек продают
  meanVolume: number // средний объём на точку/мес
  price: number // средняя розничная цена
  localShare: number // доля местного товара 0..1
  origins: string[] // откуда завозится
  readiness: [number, number, number] // веса: yes / yesIfPrice+Quality / no
  seasonal?: boolean // пиковые месяцы апрель–август
  prob?: number // вероятность, что точка торгует категорией
}

const SPEC: CatSpec[] = [
  { categoryId: 'cement', types: ['t-base', 't-shop'], meanVolume: 320, price: 42_000, localShare: 0, origins: ['Qarshi', 'Buxoro'], readiness: [0.2, 0.3, 0.5], seasonal: true },
  { categoryId: 'brick', types: ['t-base'], meanVolume: 20_000, price: 950, localShare: 0.1, origins: ['Qarshi'], readiness: [0.3, 0.4, 0.3], seasonal: true },
  { categoryId: 'slag', types: ['t-base', 't-shop'], meanVolume: 4_000, price: 3_800, localShare: 0.85, origins: ['Qarshi'], readiness: [0.5, 0.3, 0.2], seasonal: true },
  { categoryId: 'gasblock', types: ['t-base'], meanVolume: 2_500, price: 6_500, localShare: 0.1, origins: ['Qarshi', 'Toshkent'], readiness: [0.4, 0.4, 0.2], seasonal: true },
  { categoryId: 'paving', types: ['t-base', 't-shop'], meanVolume: 240, price: 95_000, localShare: 0.15, origins: ['Qarshi', 'Toshkent'], readiness: [0.4, 0.4, 0.2], seasonal: true, prob: 0.85 },
  { categoryId: 'curb', types: ['t-base'], meanVolume: 150, price: 25_000, localShare: 0.2, origins: ['Qarshi'], readiness: [0.4, 0.4, 0.2], seasonal: true },
  { categoryId: 'drymix', types: ['t-base', 't-shop'], meanVolume: 120, price: 32_000, localShare: 0, origins: ['Toshkent'], readiness: [0.35, 0.4, 0.25] },
  { categoryId: 'putty', types: ['t-shop', 't-house'], meanVolume: 300, price: 9_000, localShare: 0, origins: ['Toshkent'], readiness: [0.3, 0.4, 0.3] },
  { categoryId: 'paint', types: ['t-shop', 't-house'], meanVolume: 220, price: 28_000, localShare: 0, origins: ['Toshkent', 'import (Eron)'], readiness: [0.35, 0.4, 0.25] },
  { categoryId: 'gips', types: ['t-base', 't-shop'], meanVolume: 180, price: 68_000, localShare: 0, origins: ['Toshkent', 'Buxoro'], readiness: [0.25, 0.35, 0.4] },
  { categoryId: 'profile', types: ['t-shop'], meanVolume: 400, price: 22_000, localShare: 0, origins: ['Toshkent'], readiness: [0.3, 0.4, 0.3] },
  { categoryId: 'foam', types: ['t-base', 't-shop'], meanVolume: 160, price: 25_000, localShare: 0, origins: ['Qarshi'], readiness: [0.45, 0.35, 0.2] },
  { categoryId: 'windowpvc', types: ['t-shop'], meanVolume: 6, price: 2_600_000, localShare: 0.5, origins: ['Qarshi'], readiness: [0.5, 0.3, 0.2], prob: 0.5 },
  { categoryId: 'doorint', types: ['t-base', 't-shop'], meanVolume: 12, price: 1_500_000, localShare: 0.05, origins: ['Toshkent'], readiness: [0.4, 0.35, 0.25], prob: 0.7 },
  { categoryId: 'doormet', types: ['t-base', 't-shop'], meanVolume: 8, price: 2_800_000, localShare: 0.1, origins: ['Toshkent', 'import (Xitoy)'], readiness: [0.4, 0.35, 0.25], prob: 0.6 },
  { categoryId: 'mesh', types: ['t-base', 't-house'], meanVolume: 25, price: 210_000, localShare: 0, origins: ['Qarshi'], readiness: [0.5, 0.3, 0.2] },
  { categoryId: 'nails', types: ['t-shop', 't-house'], meanVolume: 180, price: 25_000, localShare: 0, origins: ['import (Xitoy)', 'Toshkent'], readiness: [0.2, 0.3, 0.5] },
  { categoryId: 'cable', types: ['t-san', 't-shop'], meanVolume: 900, price: 8_500, localShare: 0, origins: ['Toshkent'], readiness: [0.2, 0.3, 0.5] },
  { categoryId: 'pipe', types: ['t-san', 't-base'], meanVolume: 600, price: 18_000, localShare: 0, origins: ['Toshkent'], readiness: [0.25, 0.35, 0.4] },
  { categoryId: 'laminate', types: ['t-shop'], meanVolume: 140, price: 120_000, localShare: 0, origins: ['import (Xitoy)', 'Toshkent'], readiness: [0.2, 0.3, 0.5], prob: 0.6 },
  { categoryId: 'tile', types: ['t-shop', 't-san'], meanVolume: 260, price: 105_000, localShare: 0, origins: ['Toshkent', 'import (Eron)'], readiness: [0.2, 0.35, 0.45] },
  { categoryId: 'mixer', types: ['t-san'], meanVolume: 45, price: 380_000, localShare: 0, origins: ['import (Xitoy)'], readiness: [0.15, 0.3, 0.55] },
  { categoryId: 'sand', types: ['t-base'], meanVolume: 90, price: 110_000, localShare: 0.9, origins: ['Qarshi'], readiness: [0.6, 0.25, 0.15], seasonal: true },
  { categoryId: 'gravel', types: ['t-base'], meanVolume: 110, price: 150_000, localShare: 0.85, origins: ['Qarshi'], readiness: [0.6, 0.25, 0.15], seasonal: true },
]

// ─── Генерация анкет точек ───────────────────────────────────────────────────

/** Nega mahalliy mahsulot olinmaydi — ishonch indeksi uchun sabablar.
 *  Причины отказа от местного — для индекса доверия. */
function pickRefuseReasons(readiness: Readiness): RefuseReason[] {
  const pool: RefuseReason[] =
    readiness === 'yesIfQuality'
      ? ['quality', 'noDocs', 'noPackaging', 'unstable']
      : readiness === 'yesIfPrice'
        ? ['price', 'noDeferred', 'unstable']
        : ['quality', 'noDocs', 'habit', 'unstable', 'noPackaging']
  const count = 1 + (rng() < 0.45 ? 1 : 0)
  const picked: RefuseReason[] = []
  for (let i = 0; i < count; i++) {
    const r = pool[Math.floor(rng() * pool.length)]
    if (!picked.includes(r)) picked.push(r)
  }
  return picked
}

function pickReadiness(weights: [number, number, number]): Readiness {
  const r = rng()
  if (r < weights[0]) return 'yes'
  if (r < weights[0] + weights[1]) return rng() < 0.5 ? 'yesIfPrice' : 'yesIfQuality'
  return 'no'
}

function makeSources(spec: CatSpec): SupplySource[] {
  const sources: SupplySource[] = []
  const local = spec.localShare
  if (local > 0) sources.push({ type: 'local', share: local })
  const rest = 1 - local
  if (spec.origins.length === 1) {
    sources.push({ type: spec.origins[0].startsWith('import') ? 'import' : 'otherDistrict', share: rest, origin: spec.origins[0] })
  } else {
    const first = rest * (0.55 + rng() * 0.2)
    sources.push({ type: spec.origins[0].startsWith('import') ? 'import' : 'otherDistrict', share: first, origin: spec.origins[0] })
    sources.push({ type: spec.origins[1].startsWith('import') ? 'import' : 'otherDistrict', share: rest - first, origin: spec.origins[1] })
  }
  return sources
}

const MODERATOR_FOR_OUTLETS = ['u-biz', 'u-yia'] // магазины опрашивают не-налоговые модераторы

function buildOutletSurveys(): OutletSurvey[] {
  const surveys: OutletSurvey[] = []
  let surveyN = 0
  for (const outlet of outlets) {
    if (NOT_SURVEYED.has(outlet.id)) continue
    surveyN += 1
    const lines: SurveyLine[] = []
    let lineN = 0
    for (const spec of SPEC) {
      if (!spec.types.includes(outlet.outletTypeId)) continue
      if (rng() > (spec.prob ?? 0.8)) continue
      lineN += 1
      const scale = DISTRICT_SCALE.get(outlet.districtId) ?? 1
      const volume = Math.max(1, Math.round(spec.meanVolume * scale * (0.7 + rng() * 0.6)))
      const readiness = pickReadiness(spec.readiness)
      const category = categories.find((c) => c.id === spec.categoryId)!
      const consent = readiness !== 'no' && rng() < 0.6
      lines.push({
        id: `sl-${surveyN}-${lineN}`,
        categoryId: spec.categoryId,
        monthlyVolume: volume,
        refuseReasons: readiness === 'yes' ? undefined : pickRefuseReasons(readiness),
        unit: category.unit,
        avgPrice: Math.round((spec.price * (0.92 + rng() * 0.16)) / 100) * 100,
        sources: makeSources(spec),
        salesHealth: rng() < 0.15 ? 'deficit' : rng() < 0.85 ? 'stable' : 'slow',
        peakMonths: spec.seasonal && rng() < 0.7 ? [4, 5, 6, 7, 8] : [],
        readyToBuyLocal: readiness,
        desiredLocalVolume: readiness === 'no' ? undefined : Math.round(volume * (0.6 + rng() * 0.3)),
        consentShareContact: consent,
      })
    }
    surveys.push({
      id: `os-${surveyN}`,
      outletId: outlet.id,
      moderatorId: MODERATOR_FOR_OUTLETS[surveyN % 2],
      period: PERIOD,
      status: 'verified',
      createdAt: `2026-07-${String(2 + (surveyN % 9)).padStart(2, '0')}`,
      lines,
      openAnswer:
        surveyN % 5 === 0
          ? "Tumanda trotuar plitkasi ishlab chiqaruvchi yo'q — Qarshidan olib kelamiz, yo'lda ko'p siniq bo'ladi."
          : undefined,
    })
  }

  // Пара непроверенных анкет для очереди верификации админа
  surveys.push({
    id: 'os-new-1',
    outletId: 'o13',
    moderatorId: 'u-yia',
    period: PERIOD,
    status: 'submitted',
    createdAt: '2026-07-14',
    lines: [
      {
        id: 'sl-new-1',
        categoryId: 'cement',
        monthlyVolume: 5000, // выброс: в 15 раз выше среднего — сработает автофлаг
        unit: 'qop',
        avgPrice: 41_000,
        sources: [{ type: 'otherDistrict', share: 1, origin: 'Qarshi' }],
        salesHealth: 'stable',
        peakMonths: [5, 6, 7],
        readyToBuyLocal: 'yesIfPrice',
        desiredLocalVolume: 3000,
        consentShareContact: true,
      },
      {
        id: 'sl-new-2',
        categoryId: 'paint',
        monthlyVolume: 240,
        unit: 'l',
        avgPrice: 27_500,
        sources: [{ type: 'otherDistrict', share: 1, origin: 'Toshkent' }],
        salesHealth: 'stable',
        peakMonths: [],
        readyToBuyLocal: 'yes',
        desiredLocalVolume: 200,
        consentShareContact: true,
      },
    ],
  })
  surveys.push({
    id: 'os-new-2',
    outletId: 'o17',
    moderatorId: 'u-biz',
    period: PERIOD,
    status: 'submitted',
    createdAt: '2026-07-15',
    lines: [
      {
        id: 'sl-new-3',
        categoryId: 'mesh',
        monthlyVolume: 30,
        unit: 'rulon',
        avgPrice: 205_000,
        sources: [{ type: 'otherDistrict', share: 1, origin: 'Qarshi' }],
        salesHealth: 'deficit',
        peakMonths: [4, 5, 6],
        readyToBuyLocal: 'yes',
        desiredLocalVolume: 25,
        consentShareContact: true,
      },
    ],
  })
  return surveys
}

export const outletSurveys: OutletSurvey[] = buildOutletSurveys()

// ─── Анкеты производителей (перепись: продукция + сырьё) ─────────────────────

const src = (origin: string, share = 1): SupplySource => ({
  type: origin === 'mahalliy' ? 'local' : origin.startsWith('import') ? 'import' : 'otherDistrict',
  share,
  origin: origin === 'mahalliy' ? undefined : origin,
})

// ─── Chiqindi va qo'shimcha mahsulotlar (Waste-to-Value) ─────────────────────
// Har bir ishlab chiqarish turi uchun tipik qoldiqlar.

const WASTE_BY_INDUSTRY: Record<string, Omit<WasteLine, 'id'>[]> = {
  Mebel: [
    { freeName: "Yog'och qirindilari va DSP qoldiqlari", monthlyVolume: 3.5, unit: 't', currentUse: 'payToRemove', currentPrice: -180_000, readyToSupply: 'yes', consentShareContact: true },
    { freeName: 'Kesilgan DSP boʻlaklari', monthlyVolume: 900, unit: 'kg', currentUse: 'sellCheap', currentPrice: 600, readyToSupply: 'yesIfPrice', consentShareContact: true },
  ],
  'Qurilish materiallari': [
    { freeName: 'Beton va plitka siniqlari', monthlyVolume: 12, unit: 'm3', currentUse: 'discard', readyToSupply: 'yes', consentShareContact: true },
    { freeName: 'Sement changi va shlam', monthlyVolume: 800, unit: 'kg', currentUse: 'discard', readyToSupply: 'yesIfQuality', consentShareContact: false },
  ],
  'PVX derazalar': [
    { freeName: 'PVX profil qirqindilari', monthlyVolume: 420, unit: 'kg', currentUse: 'sellCheap', currentPrice: 1_800, readyToSupply: 'yes', consentShareContact: true },
    { freeName: 'Oyna siniqlari', monthlyVolume: 260, unit: 'kg', currentUse: 'payToRemove', currentPrice: -90_000, readyToSupply: 'yes', consentShareContact: true },
  ],
  'Oziq-ovqat ishlab chiqarish': [
    { freeName: 'Non va xamir qoldiqlari', monthlyVolume: 1_400, unit: 'kg', currentUse: 'feed', currentPrice: 900, readyToSupply: 'yesIfPrice', consentShareContact: true },
    { freeName: 'Kepak va un changi', monthlyVolume: 700, unit: 'kg', currentUse: 'sellCheap', currentPrice: 1_200, readyToSupply: 'yes', consentShareContact: true },
  ],
  Tikuvchilik: [
    { freeName: 'Mato qoldiqlari va qirqindilar', monthlyVolume: 480, unit: 'kg', currentUse: 'discard', readyToSupply: 'yes', consentShareContact: true },
  ],
  'Metallga ishlov berish': [
    { freeName: 'Metall qirindilari va qirqimlar', monthlyVolume: 1_100, unit: 'kg', currentUse: 'sellCheap', currentPrice: 2_400, readyToSupply: 'yesIfPrice', consentShareContact: true },
  ],
}

function wastesFor(industry: string, prefix: string, scale = 1): WasteLine[] {
  const list = WASTE_BY_INDUSTRY[industry] ?? []
  return list.map((w, i) => ({
    ...w,
    id: `${prefix}-w${i + 1}`,
    monthlyVolume: Math.round(w.monthlyVolume * scale * (0.85 + rng() * 0.3) * 10) / 10,
  }))
}

const pilotProducerSurveys: ProducerSurvey[] = [
  {
    id: 'ps-1',
    producerId: 'p1',
    moderatorId: 'u-tax',
    period: PERIOD,
    status: 'verified',
    createdAt: '2026-07-03',
    lines: [
      { id: 'pl-1-1', categoryId: 'paving', actualOutput: 350, maxCapacity: 500, unit: 'm2', inDistrictShare: 1 },
      { id: 'pl-1-2', categoryId: 'curb', actualOutput: 180, maxCapacity: 280, unit: 'dona', inDistrictShare: 1 },
    ],
    inputs: [
      { id: 'pi-1-1', categoryId: 'cement', monthlyVolume: 400, unit: 'qop', approxPrice: 40_000, sources: [src('Qarshi')], supplyProblems: ['uzoqdan keltiriladi'], wantLocalSupplier: 'yesIfPrice', desiredLocalVolume: 400, consentShareContact: true },
      { id: 'pi-1-2', categoryId: 'pigment', monthlyVolume: 60, unit: 'kg', approxPrice: 85_000, sources: [src('Toshkent')], supplyProblems: ['qimmat'], wantLocalSupplier: 'yes', desiredLocalVolume: 60, consentShareContact: true },
      { id: 'pi-1-3', categoryId: 'sand', monthlyVolume: 30, unit: 'm3', approxPrice: 100_000, sources: [src('mahalliy')], supplyProblems: [], wantLocalSupplier: 'yes', consentShareContact: false },
    ],
    wastes: wastesFor('Qurilish materiallari', 'p1'),
    readyToExpand: true,
    problems: ['xom ashyo', 'kadrlar'],
  },
  {
    id: 'ps-2',
    producerId: 'p2',
    moderatorId: 'u-tax',
    period: PERIOD,
    status: 'verified',
    createdAt: '2026-07-04',
    lines: [
      { id: 'pl-2-1', categoryId: 'furniture', actualOutput: 45, maxCapacity: 80, unit: 'dona', inDistrictShare: 0.8, sellsTo: 'xususiy buyurtmalar, maktablar' },
    ],
    inputs: [
      { id: 'pi-2-1', categoryId: 'dsp', monthlyVolume: 180, unit: 'list', approxPrice: 260_000, sources: [src('Toshkent')], supplyProblems: ['uzoqdan keltiriladi', 'qimmat'], wantLocalSupplier: 'yes', desiredLocalVolume: 180, consentShareContact: true },
      { id: 'pi-2-2', categoryId: 'furn', monthlyVolume: 45, unit: 'komplekt', approxPrice: 180_000, sources: [src('Toshkent')], supplyProblems: [], wantLocalSupplier: 'yesIfPrice', desiredLocalVolume: 45, consentShareContact: true },
      { id: 'pi-2-3', categoryId: 'edge', monthlyVolume: 12, unit: 'rulon', approxPrice: 220_000, sources: [src('Toshkent')], supplyProblems: [], wantLocalSupplier: 'yesIfQuality', consentShareContact: false },
    ],
    wastes: wastesFor('Mebel', 'p2'),
    readyToExpand: true,
    problems: ['sotuv'],
  },
  {
    id: 'ps-3',
    producerId: 'p3',
    moderatorId: 'u-tax',
    period: PERIOD,
    status: 'verified',
    createdAt: '2026-07-05',
    lines: [
      { id: 'pl-3-1', categoryId: 'furniture', actualOutput: 60, maxCapacity: 90, unit: 'dona', inDistrictShare: 0.7, sellsTo: 'xususiy buyurtmalar, Qarshi' },
      { id: 'pl-3-2', categoryId: 'sofa', actualOutput: 20, maxCapacity: 40, unit: 'dona', inDistrictShare: 0.9 },
    ],
    inputs: [
      { id: 'pi-3-1', categoryId: 'dsp', monthlyVolume: 240, unit: 'list', approxPrice: 255_000, sources: [src('Toshkent', 0.7), src('Qarshi', 0.3)], supplyProblems: ['uzoqdan keltiriladi'], wantLocalSupplier: 'yes', desiredLocalVolume: 240, consentShareContact: true },
      { id: 'pi-3-2', categoryId: 'furn', monthlyVolume: 60, unit: 'komplekt', approxPrice: 175_000, sources: [src('Toshkent')], supplyProblems: ['uzilishlar bo’ladi'], wantLocalSupplier: 'yes', desiredLocalVolume: 60, consentShareContact: true },
      { id: 'pi-3-3', categoryId: 'foamrubber', monthlyVolume: 40, unit: 'list', approxPrice: 95_000, sources: [src('Qarshi')], supplyProblems: [], wantLocalSupplier: 'yesIfPrice', desiredLocalVolume: 35, consentShareContact: true },
      { id: 'pi-3-4', categoryId: 'fabric', monthlyVolume: 350, unit: 'm', approxPrice: 48_000, sources: [src('import (Xitoy)')], supplyProblems: ['qimmat'], wantLocalSupplier: 'yesIfQuality', consentShareContact: false },
    ],
    wastes: wastesFor('Mebel', 'p3'),
    readyToExpand: false,
    problems: ['kadrlar'],
  },
  {
    id: 'ps-4',
    producerId: 'p4',
    moderatorId: 'u-tax',
    period: PERIOD,
    status: 'verified',
    createdAt: '2026-07-08',
    lines: [
      { id: 'pl-4-1', categoryId: 'windowpvc', actualOutput: 55, maxCapacity: 120, unit: 'komplekt', inDistrictShare: 0.9 },
    ],
    inputs: [
      { id: 'pi-4-1', categoryId: 'pvcprof', monthlyVolume: 1900, unit: 'm', approxPrice: 38_000, sources: [src('Toshkent')], supplyProblems: ['uzoqdan keltiriladi', 'uzilishlar bo’ladi'], wantLocalSupplier: 'yes', desiredLocalVolume: 1900, consentShareContact: true },
      { id: 'pi-4-2', categoryId: 'glass', monthlyVolume: 320, unit: 'm2', approxPrice: 90_000, sources: [src('Qarshi')], supplyProblems: [], wantLocalSupplier: 'yesIfPrice', desiredLocalVolume: 300, consentShareContact: true },
      { id: 'pi-4-3', categoryId: 'winfurn', monthlyVolume: 55, unit: 'komplekt', approxPrice: 320_000, sources: [src('import (Turkiya)')], supplyProblems: ['qimmat'], wantLocalSupplier: 'no', consentShareContact: false },
    ],
    wastes: wastesFor('PVX derazalar', 'p4'),
    readyToExpand: true,
    problems: ['xom ashyo'],
  },
  {
    id: 'ps-5',
    producerId: 'p5',
    moderatorId: 'u-tax',
    period: PERIOD,
    status: 'verified',
    createdAt: '2026-07-09',
    lines: [
      { id: 'pl-5-1', categoryId: 'bread', actualOutput: 21_000, maxCapacity: 30_000, unit: 'dona', inDistrictShare: 1 },
    ],
    inputs: [
      { id: 'pi-5-1', categoryId: 'flour', monthlyVolume: 5400, unit: 'kg', approxPrice: 7_200, sources: [src('Qarshi')], supplyProblems: ['uzilishlar bo’ladi'], wantLocalSupplier: 'yes', desiredLocalVolume: 5400, consentShareContact: true },
      { id: 'pi-5-2', categoryId: 'yeast', monthlyVolume: 90, unit: 'kg', approxPrice: 42_000, sources: [src('Toshkent')], supplyProblems: [], wantLocalSupplier: 'no', consentShareContact: false },
    ],
    wastes: wastesFor('Oziq-ovqat ishlab chiqarish', 'p5'),
    readyToExpand: false,
    problems: [],
  },
  {
    id: 'ps-6',
    producerId: 'p6',
    moderatorId: 'u-tax',
    period: PERIOD,
    status: 'verified',
    createdAt: '2026-07-10',
    lines: [
      { id: 'pl-6-1', categoryId: 'unif', actualOutput: 400, maxCapacity: 700, unit: 'dona', inDistrictShare: 0.5, sellsTo: 'neft-gaz korxonalari' },
    ],
    inputs: [
      { id: 'pi-6-1', categoryId: 'fabric', monthlyVolume: 800, unit: 'm', approxPrice: 52_000, sources: [src('import (Xitoy)', 0.8), src('Toshkent', 0.2)], supplyProblems: ['qimmat', 'uzoqdan keltiriladi'], wantLocalSupplier: 'yesIfQuality', desiredLocalVolume: 600, consentShareContact: true },
    ],
    wastes: wastesFor('Tikuvchilik', 'p6'),
    readyToExpand: true,
    problems: ['xom ashyo', 'sotuv'],
  },
  // Анкета в очереди верификации
  {
    id: 'ps-7',
    producerId: 'p7',
    moderatorId: 'u-tax',
    period: PERIOD,
    status: 'submitted',
    createdAt: '2026-07-15',
    lines: [
      { id: 'pl-7-1', categoryId: 'metalware', actualOutput: 25, maxCapacity: 40, unit: 'komplekt', inDistrictShare: 0.9 },
    ],
    inputs: [
      { id: 'pi-7-1', categoryId: 'metalprokat', monthlyVolume: 8, unit: 't', approxPrice: 8_400_000, sources: [src('Qarshi')], supplyProblems: ['qimmat'], wantLocalSupplier: 'yesIfPrice', desiredLocalVolume: 8, consentShareContact: true },
    ],
    wastes: wastesFor('Metallga ishlov berish', 'p7'),
    readyToExpand: true,
    problems: ['mablag’'],
  },
]

// ─── Заявки молодёжи ─────────────────────────────────────────────────────────

// ═══ Boshqa tumanlar uchun ishlab chiqaruvchi anketalari ════════════════════
// Продукция + сырьё + отходы для производителей остальных районов.

const RAW_BY_PRODUCT: Record<string, { categoryId: string; perUnit: number; price: number; origin: string }[]> = {
  paving: [
    { categoryId: 'cement', perUnit: 1.1, price: 40_000, origin: 'Qarshi' },
    { categoryId: 'pigment', perUnit: 0.17, price: 85_000, origin: 'Toshkent' },
  ],
  curb: [{ categoryId: 'cement', perUnit: 0.9, price: 40_000, origin: 'Qarshi' }],
  furniture: [
    { categoryId: 'dsp', perUnit: 4, price: 258_000, origin: 'Toshkent' },
    { categoryId: 'furn', perUnit: 1, price: 178_000, origin: 'Toshkent' },
  ],
  windowpvc: [
    { categoryId: 'pvcprof', perUnit: 34, price: 38_000, origin: 'Toshkent' },
    { categoryId: 'glass', perUnit: 5.5, price: 90_000, origin: 'Qarshi' },
  ],
  bread: [{ categoryId: 'flour', perUnit: 0.26, price: 7_200, origin: 'Qarshi' }],
  unif: [{ categoryId: 'fabric', perUnit: 2, price: 52_000, origin: 'import (Xitoy)' }],
  metalware: [{ categoryId: 'metalprokat', perUnit: 0.3, price: 8_400_000, origin: 'Qarshi' }],
  slag: [{ categoryId: 'cement', perUnit: 0.02, price: 40_000, origin: 'Qarshi' }],
}

const PRODUCT_BASE: Record<string, { output: number; capacity: number; unit: Unit }> = {
  paving: { output: 300, capacity: 480, unit: 'm2' },
  curb: { output: 150, capacity: 250, unit: 'dona' },
  furniture: { output: 45, capacity: 80, unit: 'dona' },
  windowpvc: { output: 48, capacity: 110, unit: 'komplekt' },
  bread: { output: 18_000, capacity: 27_000, unit: 'dona' },
  unif: { output: 380, capacity: 650, unit: 'dona' },
  metalware: { output: 22, capacity: 38, unit: 'komplekt' },
  slag: { output: 3_200, capacity: 5_000, unit: 'dona' },
}

function buildExtraProducerSurveys(): ProducerSurvey[] {
  const out: ProducerSurvey[] = []
  for (const producer of extraProducers) {
    const tplIndex = PRODUCER_TEMPLATES.findIndex((t) => producer.name.includes(t.name))
    const tpl = PRODUCER_TEMPLATES[tplIndex === -1 ? 0 : tplIndex]
    const scale = DISTRICT_SCALE.get(producer.districtId) ?? 1
    const lines: ProducerSurvey['lines'] = []
    const inputs: ProducerSurvey['inputs'] = []

    tpl.cats.forEach((catId, ci) => {
      const base = PRODUCT_BASE[catId]
      if (!base) return
      const output = Math.round(base.output * scale * (0.8 + rng() * 0.4))
      lines.push({
        id: `${producer.id}-pl${ci + 1}`,
        categoryId: catId,
        actualOutput: output,
        maxCapacity: Math.round(base.capacity * scale * (0.85 + rng() * 0.3)),
        unit: base.unit,
        inDistrictShare: 0.6 + rng() * 0.4,
        sellsTo: rng() < 0.5 ? 'mahalliy do’konlar' : 'buyurtma asosida',
      })
      ;(RAW_BY_PRODUCT[catId] ?? []).forEach((raw, ri) => {
        const cat = categories.find((c) => c.id === raw.categoryId)
        inputs.push({
          id: `${producer.id}-pi${ci}${ri}`,
          categoryId: raw.categoryId,
          monthlyVolume: Math.max(1, Math.round(output * raw.perUnit * (0.9 + rng() * 0.2))),
          unit: cat?.unit ?? 'kg',
          approxPrice: raw.price,
          sources: [
            {
              type: raw.origin.startsWith('import') ? 'import' : 'otherDistrict',
              share: 1,
              origin: raw.origin,
            },
          ],
          supplyProblems: rng() < 0.5 ? ['uzoqdan keltiriladi'] : rng() < 0.5 ? ['qimmat'] : [],
          wantLocalSupplier: rng() < 0.55 ? 'yes' : rng() < 0.6 ? 'yesIfPrice' : 'yesIfQuality',
          desiredLocalVolume: Math.max(1, Math.round(output * raw.perUnit * 0.8)),
          consentShareContact: rng() < 0.7,
        })
      })
    })

    out.push({
      id: `${producer.id}-ps`,
      producerId: producer.id,
      moderatorId: 'u-tax',
      period: PERIOD,
      status: 'verified',
      createdAt: '2026-07-09',
      lines,
      inputs,
      wastes: wastesFor(producer.industry, producer.id, scale),
      readyToExpand: rng() < 0.6,
      problems: rng() < 0.5 ? ['xom ashyo'] : ['kadrlar'],
    })
  }
  return out
}

export const producerSurveys: ProducerSurvey[] = [
  ...pilotProducerSurveys,
  ...buildExtraProducerSurveys(),
]

export const applications: Application[] = [
  {
    id: 'app-1',
    districtId: PILOT_DISTRICT_ID,
    categoryId: 'paving',
    nicheType: 'b2c',
    name: 'Dilshod Normatov',
    age: 24,
    phone: '+998 90 123-45-67',
    mahallaId: 'm3',
    experience: 'Qurilishda 3 yil ishlagan, sex uchun garaji bor',
    plannedVolume: 800,
    status: 'consulting',
    createdAt: '2026-07-12',
  },
  {
    id: 'app-2',
    districtId: PILOT_DISTRICT_ID,
    categoryId: 'dsp',
    nicheType: 'b2b',
    name: 'Sanjar Rahimov',
    age: 27,
    phone: '+998 91 765-43-21',
    mahallaId: 'm2',
    experience: "Oilaviy biznes — yog'och savdo bazasi",
    status: 'new',
    createdAt: '2026-07-15',
  },
  // Boshqa tumanlardagi arizalar — viloyat paneli samarani ko'rsatishi uchun
  {
    id: 'app-3',
    districtId: 'd-qarshi-c',
    categoryId: 'paving',
    nicheType: 'b2c',
    name: 'Nodira Qodirova',
    age: 26,
    phone: '+998 90 555-11-22',
    mahallaId: 'qarshi-c-m2',
    experience: 'Qurilish kompaniyasida menejer bo‘lib ishlagan',
    plannedVolume: 1200,
    status: 'working',
    createdAt: '2026-06-18',
  },
  {
    id: 'app-4',
    districtId: 'd-shahrisabz',
    categoryId: 'slag',
    nicheType: 'b2c',
    name: 'Bekzod Ismoilov',
    age: 29,
    phone: '+998 93 400-77-88',
    mahallaId: 'shahrisabz-m1',
    experience: 'Otasining beton sexida ishlagan',
    plannedVolume: 4000,
    status: 'launching',
    createdAt: '2026-07-01',
  },
  {
    id: 'app-5',
    districtId: 'd-koson',
    categoryId: 'unif',
    nicheType: 'b2c',
    name: 'Zulfiya Ergasheva',
    age: 23,
    phone: '+998 94 222-33-44',
    mahallaId: 'koson-m2',
    experience: 'Tikuvchilik kursini tugatgan, 2 ta mashina bor',
    plannedVolume: 300,
    status: 'consulting',
    createdAt: '2026-07-11',
  },
  {
    id: 'app-6',
    districtId: 'd-kitob',
    categoryId: 'foam',
    nicheType: 'b2c',
    name: 'Sherzod Turayev',
    age: 25,
    phone: '+998 91 808-90-10',
    mahallaId: 'kitob-m1',
    status: 'new',
    createdAt: '2026-07-16',
  },
]

// ─── Настройки расчёта ───────────────────────────────────────────────────────

export const defaultSettings: CalcSettings = {
  nicheMoneyThreshold: 30_000_000,
  purchaseCoef: 0.82,
  weights: { M: 0.35, W: 0.2, C: 0.15, T: 0.15, E: 0.15 },
  minCoverage: 0.3,
  period: PERIOD,
}

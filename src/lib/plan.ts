// Biznes-reja generatori / Генератор бизнес-плана.
//
// MUHIM TAMOYIL: barcha raqamlar platformaning hisob-kitobidan olinadi.
// ВАЖНЫЙ ПРИНЦИП: все числа берутся из расчёта платформы, генератор их не выдумывает.
// Matn bloklari shu raqamlar asosida shakllantiriladi.

import type {
  BusinessPlan,
  Category,
  District,
  NicheRow,
  PlanFinance,
  PlanProfile,
  RegionNicheRow,
} from '../types'
import { fmtMoney, fmtNum } from './calc'

const genId = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

/** Toifa bo'yicha standart moliyaviy parametrlar (ma'lumotnomada bo'lmasa).
 *  Параметры по умолчанию, если в справочнике категории они не заданы. */
const DEFAULT_CAPEX: Record<Category['capexLevel'], number> = {
  low: 60_000_000,
  mid: 220_000_000,
  high: 700_000_000,
}
const DEFAULT_VARIABLE_SHARE = 0.55
const DEFAULT_OUTPUT_PER_WORKER = 1500

/** Imtiyozli kredit shartlari — «Yoshlar biznesi» dasturi bo'yicha taxminiy.
 *  Условия льготного кредита — ориентировочные по программе «Молодёжный бизнес». */
const LOAN_RATE_YEAR = 0.14
const LOAN_MONTHS = 36

function annuity(amount: number, rateYear: number, months: number): number {
  if (amount <= 0) return 0
  const r = rateYear / 12
  return Math.round((amount * r) / (1 - Math.pow(1 + r, -months)))
}

export interface PlanContext {
  profile: PlanProfile
  category: Category
  /** tuman rejasi uchun / для районного плана */
  row?: NicheRow
  /** viloyat rejasi uchun / для областного плана */
  regionRow?: RegionNicheRow
  purchaseCoef: number
  district: District
  /** viloyat rejasida qamrab olinadigan tumanlar nomlari */
  districtNames?: string[]
}

/** Moliyaviy model — kod hisoblaydi, matn generatori emas. */
export function calcFinance(ctx: PlanContext): PlanFinance {
  const { profile, category, row, regionRow } = ctx
  const available = regionRow ? regionRow.available : (row?.available ?? 0)
  const price = regionRow
    ? regionRow.availableMoney / Math.max(1, regionRow.available)
    : (row?.medianPrice ?? 0) * (row?.nicheType === 'b2c' ? ctx.purchaseCoef : 1)

  const targetVolume = Math.round(available * profile.targetShare)
  const revenue = Math.round(targetVolume * price)

  // Kapital xarajatlar: uskuna narxi ma'lumotnomadan yoki darajaga qarab
  const baseCapex = category.capexEstimate ?? DEFAULT_CAPEX[category.capexLevel]
  // Viloyat miqyosidagi loyiha kattaroq quvvat talab qiladi
  const scaleFactor = profile.scope === 'region' ? 2.5 : 1
  let capex = Math.round(baseCapex * scaleFactor)
  if (profile.hasEquipment) capex = Math.round(capex * 0.55)
  if (profile.hasPremises) capex = Math.round(capex * 0.85)

  const variableShare = category.variableCostShare ?? DEFAULT_VARIABLE_SHARE
  const variableCosts = Math.round(revenue * variableShare)

  const outputPerWorker = category.outputPerWorker ?? DEFAULT_OUTPUT_PER_WORKER
  const workersNeeded = Math.max(1, Math.ceil(targetVolume / Math.max(1, outputPerWorker)))
  const salary = 3_500_000
  const rent = profile.hasPremises ? 0 : profile.scope === 'region' ? 8_000_000 : 3_000_000
  const utilities = Math.round(revenue * 0.04)
  const fixedCosts = workersNeeded * salary + rent + utilities

  const grossProfit = revenue - variableCosts
  const netProfitBeforeLoan = grossProfit - fixedCosts

  const loanAmount = Math.max(0, capex - profile.capital)
  const monthlyLoanPayment = annuity(loanAmount, LOAN_RATE_YEAR, LOAN_MONTHS)
  const netProfit = netProfitBeforeLoan - monthlyLoanPayment

  const marginPerUnit = targetVolume > 0 ? grossProfit / targetVolume : 0
  const breakEvenVolume = marginPerUnit > 0 ? Math.ceil(fixedCosts / marginPerUnit) : 0
  const paybackMonths = netProfit > 0 ? Math.ceil(capex / netProfit) : 0

  return {
    capex,
    targetVolume,
    unit: category.unit,
    pricePerUnit: Math.round(price),
    revenue,
    variableCosts,
    fixedCosts,
    grossProfit,
    netProfit,
    breakEvenVolume,
    paybackMonths,
    workersNeeded,
    loanAmount,
    monthlyLoanPayment,
  }
}

/** Nishalarni tanlash: byudjet, ishonchlilik va tayyorlik bo'yicha filtr.
 *  Подбор ниш: фильтр по бюджету, достоверности и готовности покупателей. */
export function pickNiches(
  rows: NicheRow[],
  categories: Category[],
  profile: PlanProfile,
  limit = 3,
): NicheRow[] {
  const budget = profile.capital + profile.capital * 2 // kredit bilan taxminiy imkoniyat
  return rows
    .filter((r) => r.isNiche && r.status !== 'closed' && r.availableMoney > 0)
    .filter((r) => {
      const c = categories.find((x) => x.id === r.categoryId)
      if (!c) return false
      const capex = c.capexEstimate ?? DEFAULT_CAPEX[c.capexLevel]
      return capex <= budget
    })
    .sort((a, b) => {
      // tez daromad — tayyorlik va kirish osonligi; masshtab — bozor hajmi
      if (profile.priority === 'fastIncome') {
        return b.factors.W + b.factors.E - (a.factors.W + a.factors.E) || b.score - a.score
      }
      return b.availableMoney - a.availableMoney || b.score - a.score
    })
    .slice(0, limit)
}

export function pickRegionNiches(
  rows: RegionNicheRow[],
  categories: Category[],
  profile: PlanProfile,
  limit = 3,
): RegionNicheRow[] {
  const budget = profile.capital + profile.capital * 2
  return rows
    .filter((r) => r.availableMoney > 0 && r.districtIds.length > 0)
    .filter((r) => {
      const c = categories.find((x) => x.id === r.categoryId)
      if (!c) return false
      const capex = (c.capexEstimate ?? DEFAULT_CAPEX[c.capexLevel]) * 2.5
      return capex <= budget * 3 // viloyat loyihasi ko'proq moliyalashtirish nazarda tutadi
    })
    .sort((a, b) => {
      if (profile.priority === 'fastIncome') return b.score - a.score
      return b.availableMoney - a.availableMoney
    })
    .slice(0, limit)
}

// ─── Matn bloklari / Текстовые блоки ─────────────────────────────────────────

const SUPPORT_MEASURES = [
  "«Yoshlar daftari» jamg'armasi — uskunalar uchun 40 BHM gacha subsidiya",
  'Ijara kompensatsiyasi — yiliga 25 BHM gacha (12 oygacha)',
  "Tadbirkorlikka o'qitish xarajatlarining 75% gacha qoplanishi",
  "«Yoshlar biznesi» dasturi (2025–2027) — AloqaBank orqali imtiyozli kredit",
  "Tuman hokimligi yoshlar ishlari bo'limi — loyihani hamrohlik qilish",
]

export function buildPlan(ctx: PlanContext): BusinessPlan {
  const { profile, category, row, regionRow, district, districtNames } = ctx
  const finance = calcFinance(ctx)
  const isRegion = profile.scope === 'region'
  const unitUz = category.unit
  const catName = category.name
  const catNameRu = category.nameRu ?? category.name

  const market = {
    demand: regionRow?.demand ?? row?.demand ?? 0,
    gap: regionRow?.gap ?? row?.gap ?? 0,
    available: regionRow?.available ?? row?.available ?? 0,
    availableMoney: regionRow?.availableMoney ?? row?.availableMoney ?? 0,
    buyersCount: regionRow?.buyersCount ?? row?.buyersCount ?? 0,
    preordersCount: regionRow?.preordersCount ?? row?.preordersCount ?? 0,
    confidence: regionRow?.confidence ?? row?.confidence ?? ('low' as const),
    originTop: row?.originTop ?? [],
    districtIds: regionRow?.districtIds,
  }

  const scopeUz = isRegion
    ? `Qashqadaryo viloyati (${districtNames?.length ?? 0} ta tuman)`
    : district.name
  const scopeRu = isRegion
    ? `Кашкадарьинская область (${districtNames?.length ?? 0} р-нов)`
    : (district.nameRu ?? district.name)

  const sections: BusinessPlan['sections'] = [
    {
      titleUz: 'Loyiha mohiyati',
      titleRu: 'Суть проекта',
      bodyUz: `Loyiha ${scopeUz} hududida «${catName}» ishlab chiqarishni tashkil etishni nazarda tutadi. Hozirda bu mahsulotga bo'lgan talabning katta qismi chetdan keltirish hisobiga qoplanmoqda: oyiga ${fmtNum(market.gap)} ${unitUz} hududga tashqaridan olib kelinadi. Loyihaning maqsadi — shu talabning ${Math.round(profile.targetShare * 100)} foizini mahalliy ishlab chiqarish bilan qoplash.`,
      bodyRu: `Проект предусматривает организацию производства «${catNameRu}» на территории ${scopeRu}. Сейчас значительная часть спроса закрывается завозом: ежемесячно ${fmtNum(market.gap)} ед. ввозится извне. Цель проекта — закрыть ${Math.round(profile.targetShare * 100)}% этого спроса местным производством.`,
    },
    {
      titleUz: 'Bozor tahlili',
      titleRu: 'Анализ рынка',
      bodyUz: `Platformaning so'rov ma'lumotlariga ko'ra hududdagi umumiy talab oyiga ${fmtNum(market.demand)} ${unitUz}ni tashkil etadi. Mahalliy ishlab chiqaruvchilar bu talabning bir qismini qoplaydi, qolgan ${fmtNum(market.gap)} ${unitUz} esa boshqa hududlardan keltiriladi${market.originTop.length ? ` (asosan: ${market.originTop.join(', ')})` : ''}. Xaridorlarning mahalliy mahsulotga o'tishga tayyorligini hisobga olgan holda yosh tadbirkor uchun real bozor hajmi — oyiga ${fmtNum(market.available)} ${unitUz} yoki ${fmtMoney(market.availableMoney)}. Ma'lumot ishonchliligi: ${market.confidence === 'high' ? 'yuqori' : market.confidence === 'medium' ? "o'rtacha" : 'past'}.`,
      bodyRu: `По данным опроса платформы общий спрос составляет ${fmtNum(market.demand)} ед./мес. Местные производители закрывают лишь часть, остальные ${fmtNum(market.gap)} ед. завозятся${market.originTop.length ? ` (в основном: ${market.originTop.join(', ')})` : ''}. С учётом готовности покупателей перейти на местное, реальный рынок для молодого предпринимателя — ${fmtNum(market.available)} ед./мес, или ${fmtMoney(market.availableMoney)}. Достоверность данных: ${market.confidence === 'high' ? 'высокая' : market.confidence === 'medium' ? 'средняя' : 'низкая'}.`,
    },
    {
      titleUz: 'Xaridorlar va sotuv rejasi',
      titleRu: 'Покупатели и план сбыта',
      bodyUz: `So'rovda qatnashgan ${fmtNum(market.buyersCount)} ta xaridor ushbu toifani muntazam sotib oladi. Ulardan ${fmtNum(market.preordersCount)} tasi mahalliy ishlab chiqaruvchidan sotib olishga tayyorligini bildirgan va kontaktini berishga rozilik bergan — ariza ma'qullangach, ushbu ro'yxat sizga ochiladi. Birinchi bosqichda aynan shu xaridorlar bilan ishlash tavsiya etiladi: ular bilan oldindan shartnoma tuzish ishlab chiqarishni to'liq yuklashga imkon beradi.`,
      bodyRu: `${fmtNum(market.buyersCount)} покупателей регулярно закупают эту категорию. Из них ${fmtNum(market.preordersCount)} готовы покупать у местного производителя и дали согласие на контакт — после одобрения заявки этот список открывается вам. На первом этапе рекомендуется работать именно с ними: предварительные договорённости позволяют сразу загрузить производство.`,
    },
    {
      titleUz: 'Ishlab chiqarish rejasi',
      titleRu: 'Производственный план',
      bodyUz: `Rejalashtirilgan ishlab chiqarish hajmi — oyiga ${fmtNum(finance.targetVolume)} ${unitUz}. Bu hajm uchun taxminan ${finance.workersNeeded} ta xodim talab etiladi. Uskunalar va ishga tushirish uchun zarur kapital xarajatlar — ${fmtMoney(finance.capex)}${profile.hasEquipment ? ' (mavjud uskunalar hisobga olingan)' : ''}${profile.hasPremises ? ", bino mavjud bo'lgani uchun ijara xarajati hisobga olinmagan" : ''}.`,
      bodyRu: `Планируемый объём — ${fmtNum(finance.targetVolume)} ед./мес. Для него потребуется примерно ${finance.workersNeeded} работников. Капитальные затраты на оборудование и запуск — ${fmtMoney(finance.capex)}${profile.hasEquipment ? ' (с учётом имеющегося оборудования)' : ''}${profile.hasPremises ? ', аренда не учитывается — помещение есть' : ''}.`,
    },
    {
      titleUz: 'Moliyaviy model',
      titleRu: 'Финансовая модель',
      bodyUz: `Oylik tushum: ${fmtMoney(finance.revenue)}. O'zgaruvchan xarajatlar (xom ashyo, energiya): ${fmtMoney(finance.variableCosts)}. Doimiy xarajatlar (ish haqi, ijara, kommunal): ${fmtMoney(finance.fixedCosts)}. ${finance.loanAmount > 0 ? `Kredit ehtiyoji: ${fmtMoney(finance.loanAmount)}, oylik to'lov: ${fmtMoney(finance.monthlyLoanPayment)}. ` : "Boshlang'ich sarmoya kapital xarajatlarni to'liq qoplaydi, kredit talab etilmaydi. "}Sof foyda: ${fmtMoney(finance.netProfit)}/oy. Zararsizlik nuqtasi: oyiga ${fmtNum(finance.breakEvenVolume)} ${unitUz}. ${finance.paybackMonths > 0 ? `Loyihaning qoplanish muddati: ${finance.paybackMonths} oy.` : "Joriy parametrlarda qoplanish muddati hisoblanmadi — hajmni yoki narxni qayta ko'rib chiqing."}`,
      bodyRu: `Месячная выручка: ${fmtMoney(finance.revenue)}. Переменные затраты: ${fmtMoney(finance.variableCosts)}. Постоянные затраты: ${fmtMoney(finance.fixedCosts)}. ${finance.loanAmount > 0 ? `Потребность в кредите: ${fmtMoney(finance.loanAmount)}, платёж: ${fmtMoney(finance.monthlyLoanPayment)}/мес. ` : 'Стартовый капитал покрывает капзатраты, кредит не требуется. '}Чистая прибыль: ${fmtMoney(finance.netProfit)}/мес. Точка безубыточности: ${fmtNum(finance.breakEvenVolume)} ед./мес. ${finance.paybackMonths > 0 ? `Срок окупаемости: ${finance.paybackMonths} мес.` : 'При текущих параметрах окупаемость не рассчитана — пересмотрите объём или цену.'}`,
    },
    {
      titleUz: '12 oylik yo’l xaritasi',
      titleRu: 'Дорожная карта на 12 месяцев',
      bodyUz: `1–2-oy: tadbirkorlik sub'ekti sifatida ro'yxatdan o'tish, bino va uskunani tanlash, qo'llab-quvvatlash choralariga ariza topshirish. 3–4-oy: uskunani o'rnatish, xom ashyo yetkazib beruvchilar bilan shartnoma, sinov partiyasi. 5–6-oy: oldindan buyurtma bergan xaridorlar bilan shartnoma, ishlab chiqarishni boshlash. 7–9-oy: hajmni rejadagi darajaga chiqarish, sifat va qadoqni yaxshilash. 10–12-oy: xaridorlar sonini kengaytirish, quvvatni oshirish masalasini ko'rib chiqish.`,
      bodyRu: `1–2 мес: регистрация, выбор помещения и оборудования, подача заявки на меры поддержки. 3–4 мес: монтаж оборудования, договоры с поставщиками сырья, пробная партия. 5–6 мес: договоры с покупателями из банка предзаказов, старт производства. 7–9 мес: выход на плановый объём, работа над качеством и упаковкой. 10–12 мес: расширение числа покупателей, оценка увеличения мощности.`,
    },
  ]

  if (isRegion && districtNames && districtNames.length > 0) {
    sections.splice(2, 0, {
      titleUz: 'Qamrab olinadigan hududlar',
      titleRu: 'Охватываемые территории',
      bodyUz: `Loyiha viloyat miqyosida rejalashtirilgan. Nisha quyidagi tumanlarda bo'sh: ${districtNames.join(', ')}. Bitta yirik ishlab chiqarish bir vaqtning o'zida bir nechta tuman talabini qoplashi mumkin — bu logistika xarajatlarini taqsimlash va quvvatni to'liq yuklash imkonini beradi.`,
      bodyRu: `Проект рассчитан на областной масштаб. Ниша свободна в районах: ${districtNames.join(', ')}. Одно крупное производство может закрывать спрос сразу нескольких районов — это распределяет логистику и полностью загружает мощности.`,
    })
  }

  const risks: BusinessPlan['risks'] = [
    {
      uz: "Xaridorlarning bir joyda jamlanishi: agar hajmning katta qismi bitta xaridorga to'g'ri kelsa, u bilan shartnoma uzilganda ishlab chiqarish to'xtaydi. Kamida 3–5 ta doimiy xaridor bilan ishlash tavsiya etiladi.",
      ru: 'Концентрация покупателей: если основной объём приходится на одного клиента, разрыв договора останавливает производство. Рекомендуется 3–5 постоянных покупателей.',
    },
    {
      uz: "Mavsumiylik: talab yil davomida bir tekis bo'lmasligi mumkin. Past mavsumda ombor zaxirasini shakllantirish yoki qo'shimcha mahsulot turini kiritish rejalashtiriladi.",
      ru: 'Сезонность: спрос может быть неравномерным. В низкий сезон — формирование складского запаса или дополнительный продукт.',
    },
    {
      uz: "Xom ashyo narxining o'zgarishi: yetkazib beruvchilar bilan uzoq muddatli narx kelishuvi va bir nechta muqobil manba zarur.",
      ru: 'Изменение цен на сырьё: нужны долгосрочные ценовые договорённости и альтернативные поставщики.',
    },
    {
      uz: "Sifat va hujjatlar: xaridorlarning bir qismi mahalliy mahsulotni sertifikat va qadoq bo'lmagani uchun olmaydi. Ishlab chiqarishni boshlashdan oldin sifat hujjatlarini rasmiylashtirish zarur.",
      ru: 'Качество и документы: часть покупателей не берёт местное из-за отсутствия сертификата и упаковки. Оформить документы до старта.',
    },
  ]

  return {
    id: genId('plan'),
    createdAt: new Date().toISOString().slice(0, 10),
    scope: profile.scope,
    districtId: profile.districtId,
    categoryId: category.id,
    nicheType: regionRow?.nicheType ?? row?.nicheType ?? 'b2c',
    profile,
    finance,
    market,
    sections,
    supportMeasures: SUPPORT_MEASURES,
    risks,
  }
}

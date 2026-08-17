// Движок расчёта ниш Rizq.
// Формулы — см. docs/04_МОДЕЛЬ_ДАННЫХ_И_ФОРМУЛЫ.md.

import type {
  Application,
  CalcSettings,
  Category,
  ConfidenceLevel,
  InputLine,
  NicheRow,
  NicheType,
  Outlet,
  OutletSurvey,
  Producer,
  ProducerSurvey,
  Readiness,
  RefuseReason,
  RegionNicheRow,
} from '../types'

const READINESS_WEIGHT: Record<Readiness, number> = {
  yes: 1,
  yesIfPrice: 0.6,
  yesIfQuality: 0.6,
  no: 0,
}

const CAPEX_FACTOR = { low: 1, mid: 0.6, high: 0.3 } as const

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

function localShare(sources: { type: string; share: number }[]): number {
  return sources.filter((s) => s.type === 'local').reduce((sum, s) => sum + s.share, 0)
}

function topOrigins(origins: Map<string, number>, limit = 3): string[] {
  return [...origins.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name]) => name)
}

export interface CalcInput {
  categories: Category[]
  outlets: Outlet[]
  producers: Producer[]
  outletSurveys: OutletSurvey[]
  producerSurveys: ProducerSurvey[]
  applications: Application[]
  settings: CalcSettings
  /** faqat shu tuman bo'yicha hisoblash / считать только по этому району */
  districtId?: string
}

/** Bitta tuman bo'yicha nishalarni hisoblash (B2C + B2B + R2V).
 *  Пересчёт ниш одного района по проверенным анкетам. */
export function calcNiches(input: CalcInput): NicheRow[] {
  const { categories, settings, districtId } = input

  // ── Tuman bo'yicha filtr / фильтрация по району ───────────────────────────
  const outlets = districtId ? input.outlets.filter((o) => o.districtId === districtId) : input.outlets
  const producers = districtId
    ? input.producers.filter((p) => p.districtId === districtId)
    : input.producers
  const outletIdSet = new Set(outlets.map((o) => o.id))
  const producerIdSet = new Set(producers.map((p) => p.id))
  const outletSurveys = districtId
    ? input.outletSurveys.filter((s) => outletIdSet.has(s.outletId))
    : input.outletSurveys
  const producerSurveys = districtId
    ? input.producerSurveys.filter((s) => producerIdSet.has(s.producerId))
    : input.producerSurveys
  const applications = districtId
    ? input.applications.filter((a) => a.districtId === districtId)
    : input.applications

  const verifiedOutletSurveys = outletSurveys.filter((s) => s.status === 'verified')
  const verifiedProducerSurveys = producerSurveys.filter((s) => s.status === 'verified')

  const outletById = new Map(outlets.map((o) => [o.id, o]))
  const activeOutlets = outlets.filter(
    (o) => o.status === 'active' || o.status === 'confirmedInField',
  )
  const activeProducers = producers.filter(
    (p) => p.status === 'active' || p.status === 'confirmedInField',
  )

  // ── Покрытие по типам точек ──────────────────────────────────────────────
  const totalByType = new Map<string, number>()
  for (const o of activeOutlets) {
    totalByType.set(o.outletTypeId, (totalByType.get(o.outletTypeId) ?? 0) + 1)
  }
  const surveyedOutletIds = new Set(verifiedOutletSurveys.map((s) => s.outletId))
  const surveyedByType = new Map<string, number>()
  for (const id of surveyedOutletIds) {
    const o = outletById.get(id)
    if (!o) continue
    surveyedByType.set(o.outletTypeId, (surveyedByType.get(o.outletTypeId) ?? 0) + 1)
  }
  const coverageOfType = (typeId: string): number => {
    const total = totalByType.get(typeId) ?? 0
    if (total === 0) return 0
    return (surveyedByType.get(typeId) ?? 0) / total
  }

  // Перепись производителей (для B2B-достоверности)
  const surveyedProducerIds = new Set(verifiedProducerSurveys.map((s) => s.producerId))
  const producerCensus =
    activeProducers.length === 0 ? 0 : surveyedProducerIds.size / activeProducers.length

  // ── Число местных производителей и резерв мощностей по категориям ────────
  const localProducersByCat = new Map<string, number>()
  const reserveByCat = new Map<string, number>()
  const producerOutputInDistrictByCat = new Map<string, number>()
  for (const ps of verifiedProducerSurveys) {
    for (const line of ps.lines) {
      localProducersByCat.set(line.categoryId, (localProducersByCat.get(line.categoryId) ?? 0) + 1)
      reserveByCat.set(
        line.categoryId,
        (reserveByCat.get(line.categoryId) ?? 0) + Math.max(0, line.maxCapacity - line.actualOutput),
      )
      producerOutputInDistrictByCat.set(
        line.categoryId,
        (producerOutputInDistrictByCat.get(line.categoryId) ?? 0) +
          line.actualOutput * line.inDistrictShare,
      )
    }
  }

  // ── Заявки молодёжи: статус ниши и заявленный объём ───────────────────────
  const claimedVolumeByCat = new Map<string, number>()
  const inProgressCats = new Set<string>()
  for (const app of applications) {
    if (app.status === 'launching' || app.status === 'working') {
      inProgressCats.add(app.categoryId)
      claimedVolumeByCat.set(
        app.categoryId,
        (claimedVolumeByCat.get(app.categoryId) ?? 0) + (app.plannedVolume ?? 0),
      )
    }
  }

  const rows: NicheRow[] = []

  // ══ B2C: спрос из анкет точек ══════════════════════════════════════════════
  interface B2CAgg {
    volumeByType: Map<string, number>
    prices: number[]
    localVolume: number
    origins: Map<string, number>
    buyers: Set<string>
    preorders: Set<string>
    preorderVolume: number
    readinessVolume: number
    totalVolume: number
    peakVolume: number
    surveyedOutlets: Set<string>
    typeIds: Set<string>
    /** ishonch indeksi: sifat/hujjat sababli yopiq hajm */
    trustBlockedVolume: number
    refuseCounts: Map<string, number>
  }
  const b2c = new Map<string, B2CAgg>()

  for (const survey of verifiedOutletSurveys) {
    const outlet = outletById.get(survey.outletId)
    if (!outlet) continue
    for (const line of survey.lines) {
      if (line.monthlyVolume <= 0) continue
      let agg = b2c.get(line.categoryId)
      if (!agg) {
        agg = {
          volumeByType: new Map(),
          prices: [],
          localVolume: 0,
          origins: new Map(),
          buyers: new Set(),
          preorders: new Set(),
          preorderVolume: 0,
          readinessVolume: 0,
          totalVolume: 0,
          peakVolume: 0,
          surveyedOutlets: new Set(),
          typeIds: new Set(),
          trustBlockedVolume: 0,
          refuseCounts: new Map(),
        }
        b2c.set(line.categoryId, agg)
      }
      agg.volumeByType.set(
        outlet.outletTypeId,
        (agg.volumeByType.get(outlet.outletTypeId) ?? 0) + line.monthlyVolume,
      )
      agg.typeIds.add(outlet.outletTypeId)
      agg.prices.push(line.avgPrice)
      agg.localVolume += line.monthlyVolume * localShare(line.sources)
      for (const src of line.sources) {
        if (src.type !== 'local' && src.origin) {
          agg.origins.set(src.origin, (agg.origins.get(src.origin) ?? 0) + line.monthlyVolume * src.share)
        }
      }
      agg.buyers.add(survey.outletId)
      agg.surveyedOutlets.add(survey.outletId)
      if (line.consentShareContact && line.readyToBuyLocal !== 'no') {
        agg.preorders.add(survey.outletId)
        agg.preorderVolume += line.desiredLocalVolume ?? line.monthlyVolume
      }
      agg.readinessVolume += line.monthlyVolume * READINESS_WEIGHT[line.readyToBuyLocal]
      // Ishonch indeksi: narx emas, sifat/hujjat/barqarorlik sababli yopiq hajm
      // Индекс доверия: объём, закрытый не ценой, а качеством/документами/стабильностью
      for (const reason of line.refuseReasons ?? []) {
        agg.refuseCounts.set(reason, (agg.refuseCounts.get(reason) ?? 0) + 1)
        if (reason !== 'price') agg.trustBlockedVolume += line.monthlyVolume
      }
      agg.totalVolume += line.monthlyVolume
      if (line.peakMonths.length > 0) agg.peakVolume += line.monthlyVolume
    }
  }

  for (const [categoryId, agg] of b2c) {
    const category = categories.find((c) => c.id === categoryId)
    if (!category) continue

    // Экстраполяция внутри типа точки
    let demand = 0
    let coverageWeighted = 0
    for (const [typeId, volume] of agg.volumeByType) {
      const cov = coverageOfType(typeId)
      const effectiveCov = Math.max(cov, settings.minCoverage)
      demand += volume / (effectiveCov || 1)
      coverageWeighted += cov * volume
    }
    const coverage = agg.totalVolume > 0 ? coverageWeighted / agg.totalVolume : 0

    // Местное предложение: S1 (взгляд точек) и S2 (взгляд производителей)
    const s1 = agg.localVolume
    const s2 = producerOutputInDistrictByCat.get(categoryId) ?? 0
    const supply = s1 > 0 && s2 > 0 ? (s1 + s2) / 2 : Math.max(s1, s2)

    const gap = Math.max(0, demand - supply)
    const reserve = reserveByCat.get(categoryId) ?? 0
    const medianPrice = median(agg.prices)
    const purchasePrice = medianPrice * settings.purchaseCoef
    const gapMoney = gap * purchasePrice
    const w = agg.totalVolume > 0 ? agg.readinessVolume / agg.totalVolume : 0
    const available = gap * w
    const availableMoney = available * purchasePrice

    const surveyedCount = agg.surveyedOutlets.size
    const confidence: ConfidenceLevel =
      coverage >= 0.6 && surveyedCount >= 10 ? 'high' : coverage >= 0.3 && surveyedCount >= 5 ? 'medium' : 'low'

    const localProducersCount = localProducersByCat.get(categoryId) ?? 0
    const seasonalShare = agg.totalVolume > 0 ? agg.peakVolume / agg.totalVolume : 0

    const factors = {
      M: 0, // нормируется после сбора всех строк
      W: w,
      C: 1 / (1 + localProducersCount),
      T: 1 - 0.5 * seasonalShare,
      E: CAPEX_FACTOR[category.capexLevel],
    }

    const isNiche = gapMoney >= settings.nicheMoneyThreshold && gap > reserve
    const claimed = claimedVolumeByCat.get(categoryId) ?? 0

    rows.push({
      categoryId,
      nicheType: 'b2c',
      demand,
      supply,
      gap,
      reserve,
      available,
      medianPrice,
      gapMoney,
      availableMoney,
      score: 0,
      factors,
      confidence,
      isNiche,
      buyersCount: agg.buyers.size,
      preordersCount: agg.preorders.size,
      preorderVolume: agg.preorderVolume,
      coverage,
      surveyedCount,
      localProducersCount,
      originTop: topOrigins(agg.origins),
      status: supply >= demand * 0.9 ? 'closed' : inProgressCats.has(categoryId) ? 'inProgress' : 'free',
      availableRemaining: Math.max(0, available - claimed),
      trustBarrier: agg.totalVolume > 0 ? agg.trustBlockedVolume / agg.totalVolume : 0,
      refuseTop: [...agg.refuseCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([r]) => r as RefuseReason),
    })
  }

  // ══ B2B: спрос на сырьё из переписи производителей ═════════════════════════
  interface B2BAgg {
    volume: number
    localVolume: number
    prices: number[]
    origins: Map<string, number>
    buyers: Map<string, number> // producerId → объём (для концентрации)
    preorders: Set<string>
    preorderVolume: number
    readinessVolume: number
  }
  const b2b = new Map<string, B2BAgg>()

  const addInput = (producerId: string, line: InputLine) => {
    if (!line.categoryId || line.monthlyVolume <= 0) return
    let agg = b2b.get(line.categoryId)
    if (!agg) {
      agg = {
        volume: 0,
        localVolume: 0,
        prices: [],
        origins: new Map(),
        buyers: new Map(),
        preorders: new Set(),
        preorderVolume: 0,
        readinessVolume: 0,
      }
      b2b.set(line.categoryId, agg)
    }
    agg.volume += line.monthlyVolume
    agg.localVolume += line.monthlyVolume * localShare(line.sources)
    if (line.approxPrice) agg.prices.push(line.approxPrice)
    for (const src of line.sources) {
      if (src.type !== 'local' && src.origin) {
        agg.origins.set(src.origin, (agg.origins.get(src.origin) ?? 0) + line.monthlyVolume * src.share)
      }
    }
    agg.buyers.set(producerId, (agg.buyers.get(producerId) ?? 0) + line.monthlyVolume)
    if (line.consentShareContact && line.wantLocalSupplier !== 'no') {
      agg.preorders.add(producerId)
      agg.preorderVolume += line.desiredLocalVolume ?? line.monthlyVolume
    }
    agg.readinessVolume += line.monthlyVolume * READINESS_WEIGHT[line.wantLocalSupplier]
  }

  for (const ps of verifiedProducerSurveys) {
    for (const line of ps.inputs) addInput(ps.producerId, line)
  }

  for (const [categoryId, agg] of b2b) {
    const category = categories.find((c) => c.id === categoryId)
    if (!category) continue

    const demand = agg.volume // перепись — без экстраполяции
    const supplyFromInputs = agg.localVolume
    const supplyFromProducers = producerOutputInDistrictByCat.get(categoryId) ?? 0
    const supply = Math.max(supplyFromInputs, supplyFromProducers)
    const gap = Math.max(0, demand - supply)
    const reserve = reserveByCat.get(categoryId) ?? 0
    const medianPrice = median(agg.prices)
    const gapMoney = gap * medianPrice // цены сырья уже закупочные
    const w = agg.volume > 0 ? agg.readinessVolume / agg.volume : 0
    const available = gap * w
    const availableMoney = available * medianPrice

    // Концентрация покупателей (доля крупнейшего) и HHI
    const buyerVolumes = [...agg.buyers.values()]
    const concentration = demand > 0 ? Math.max(...buyerVolumes) / demand : 0
    const hhi = demand > 0 ? buyerVolumes.reduce((sum, v) => sum + (v / demand) ** 2, 0) : 0

    const localProducersCount = localProducersByCat.get(categoryId) ?? 0
    const factors = {
      M: 0,
      W: w,
      C: 1 / (1 + localProducersCount),
      T: (hhi > 0.5 ? 0.5 : 1) * 1,
      E: CAPEX_FACTOR[category.capexLevel],
    }

    const confidence: ConfidenceLevel =
      producerCensus >= 0.9 ? 'high' : producerCensus >= 0.7 ? 'medium' : 'low'

    const isNiche = gapMoney >= settings.nicheMoneyThreshold && gap > reserve
    const claimed = claimedVolumeByCat.get(categoryId) ?? 0

    rows.push({
      categoryId,
      nicheType: 'b2b',
      demand,
      supply,
      gap,
      reserve,
      available,
      medianPrice,
      gapMoney,
      availableMoney,
      score: 0,
      factors,
      confidence,
      isNiche,
      buyersCount: agg.buyers.size,
      preordersCount: agg.preorders.size,
      preorderVolume: agg.preorderVolume,
      coverage: producerCensus,
      surveyedCount: agg.buyers.size,
      localProducersCount,
      originTop: topOrigins(agg.origins),
      concentration,
      status:
        supply >= demand * 0.9 ? 'closed' : inProgressCats.has(categoryId) ? 'inProgress' : 'free',
      availableRemaining: Math.max(0, available - claimed),
    })
  }

  // ══ R2V: chiqindidan daromad — ishlab chiqarish qoldiqlari ════════════════
  // Waste-to-Value: вторсырьё из отходов производств района.
  interface R2VAgg {
    volume: number
    unit: string
    prices: number[]
    suppliers: Set<string>
    consents: Set<string>
    readinessVolume: number
    /** hozir tashlab yuboriladigan yoki pul to'lab chiqariladigan hajm */
    wastedVolume: number
    freeName?: string
  }
  const r2v = new Map<string, R2VAgg>()

  for (const ps of verifiedProducerSurveys) {
    for (const w of ps.wastes ?? []) {
      if (w.monthlyVolume <= 0) continue
      const key = w.categoryId ?? `free:${(w.freeName ?? '').toLowerCase().trim()}`
      if (key === 'free:') continue
      let agg = r2v.get(key)
      if (!agg) {
        agg = {
          volume: 0,
          unit: w.unit,
          prices: [],
          suppliers: new Set(),
          consents: new Set(),
          readinessVolume: 0,
          wastedVolume: 0,
          freeName: w.freeName,
        }
        r2v.set(key, agg)
      }
      agg.volume += w.monthlyVolume
      if (w.currentPrice && w.currentPrice > 0) agg.prices.push(w.currentPrice)
      agg.suppliers.add(ps.producerId)
      if (w.consentShareContact && w.readyToSupply !== 'no') agg.consents.add(ps.producerId)
      agg.readinessVolume += w.monthlyVolume * READINESS_WEIGHT[w.readyToSupply]
      if (w.currentUse === 'discard' || w.currentUse === 'burn' || w.currentUse === 'payToRemove') {
        agg.wastedVolume += w.monthlyVolume
      }
    }
  }

  for (const [key, agg] of r2v) {
    const categoryId = key.startsWith('free:') ? key : key
    const category = categories.find((c) => c.id === categoryId)
    // Xom ashyo sifatida bozor narxi: agar sotilayotgan bo'lsa — o'sha narx,
    // aks holda shu toifadagi xom ashyo narxi (B2B qatoridan) yoki 0.
    const b2bRow = rows.find((r) => r.nicheType === 'b2b' && r.categoryId === categoryId)
    const medianPrice = agg.prices.length > 0 ? median(agg.prices) : (b2bRow?.medianPrice ?? 0)
    const w = agg.volume > 0 ? agg.readinessVolume / agg.volume : 0
    const available = agg.volume * w
    const gapMoney = agg.volume * medianPrice
    const availableMoney = available * medianPrice

    const factors = {
      M: 0,
      W: w,
      // Chiqindi hozir isrof bo'layotgan bo'lsa — imkoniyat kattaroq
      C: agg.volume > 0 ? 0.5 + 0.5 * (agg.wastedVolume / agg.volume) : 0.5,
      T: 1,
      E: category ? CAPEX_FACTOR[category.capexLevel] : 0.6,
    }

    rows.push({
      categoryId,
      nicheType: 'r2v',
      demand: agg.volume,
      supply: 0,
      gap: agg.volume,
      reserve: 0,
      available,
      medianPrice,
      gapMoney,
      availableMoney,
      score: 0,
      factors,
      confidence: producerCensus >= 0.9 ? 'high' : producerCensus >= 0.7 ? 'medium' : 'low',
      isNiche: agg.volume > 0 && agg.suppliers.size >= 1,
      buyersCount: agg.suppliers.size,
      preordersCount: agg.consents.size,
      preorderVolume: available,
      coverage: producerCensus,
      surveyedCount: agg.suppliers.size,
      localProducersCount: 0,
      originTop: [],
      status: 'free',
      availableRemaining: available,
    })
  }

  // ── Нормировка фактора M (лог-шкала по доступному рынку в деньгах) ────────
  const moneys = rows.map((r) => r.availableMoney).filter((m) => m > 0)
  const maxLog = moneys.length > 0 ? Math.log10(Math.max(...moneys)) : 1
  const minLog = moneys.length > 0 ? Math.log10(Math.max(1, Math.min(...moneys))) : 0
  const span = Math.max(0.0001, maxLog - minLog)

  const { weights } = input.settings
  for (const row of rows) {
    row.factors.M =
      row.availableMoney > 0 ? (Math.log10(row.availableMoney) - minLog) / span : 0
    row.factors.M = Math.min(1, Math.max(0, row.factors.M))
    const { M, W, C, T, E } = row.factors
    row.score = Math.round(
      100 * (weights.M * M + weights.W * W + weights.C * C + weights.T * T + weights.E * E),
    )
  }

  rows.sort((a, b) => b.score - a.score)
  return rows
}

// ═══ VILOYAT DARAJASI / УРОВЕНЬ ОБЛАСТИ ══════════════════════════════════════

/** Har bir tuman bo'yicha alohida hisob-kitob.
 *  Расчёт по каждому району отдельно. */
export function calcAllDistricts(
  input: Omit<CalcInput, 'districtId'>,
  districtIds: string[],
): Record<string, NicheRow[]> {
  const result: Record<string, NicheRow[]> = {}
  for (const districtId of districtIds) {
    result[districtId] = calcNiches({ ...input, districtId })
  }
  return result
}

/**
 * Viloyat jamlanmasi: tumanlar bo'yicha qatorlarni bitta toifaga yig'adi.
 * Агрегат по области: суммирует строки районов по каждой категории.
 *
 * «Viloyat imkoniyati» — bir nechta tumanda bir xil nisha bo'sh bo'lsa,
 * uni bitta yirik ishlab chiqarish bilan yopish mumkin.
 */
export function aggregateRegion(
  byDistrict: Record<string, NicheRow[]>,
  settings: CalcSettings,
  /** viloyat miqyosidagi imkoniyat uchun minimal tumanlar soni */
  minDistricts = 3,
): RegionNicheRow[] {
  interface Acc {
    nicheType: NicheType
    demand: number
    supply: number
    gap: number
    available: number
    gapMoney: number
    availableMoney: number
    buyersCount: number
    preordersCount: number
    localProducersCount: number
    districtIds: Set<string>
    perDistrict: { districtId: string; gapMoney: number; available: number }[]
    confidences: ConfidenceLevel[]
    factorSum: { M: number; W: number; C: number; T: number; E: number }
    factorWeight: number
  }

  const acc = new Map<string, Acc>()

  for (const [districtId, rows] of Object.entries(byDistrict)) {
    for (const row of rows) {
      const key = `${row.nicheType}:${row.categoryId}`
      let a = acc.get(key)
      if (!a) {
        a = {
          nicheType: row.nicheType,
          demand: 0,
          supply: 0,
          gap: 0,
          available: 0,
          gapMoney: 0,
          availableMoney: 0,
          buyersCount: 0,
          preordersCount: 0,
          localProducersCount: 0,
          districtIds: new Set(),
          perDistrict: [],
          confidences: [],
          factorSum: { M: 0, W: 0, C: 0, T: 0, E: 0 },
          factorWeight: 0,
        }
        acc.set(key, a)
      }
      a.demand += row.demand
      a.supply += row.supply
      a.gap += row.gap
      a.available += row.available
      a.gapMoney += row.gapMoney
      a.availableMoney += row.availableMoney
      a.buyersCount += row.buyersCount
      a.preordersCount += row.preordersCount
      a.localProducersCount += row.localProducersCount
      a.confidences.push(row.confidence)
      // faqat nisha bo'sh bo'lgan tumanlar hisobga olinadi
      if (row.isNiche && row.status !== 'closed') {
        a.districtIds.add(districtId)
        a.perDistrict.push({ districtId, gapMoney: row.gapMoney, available: row.available })
      }
      const wgt = Math.max(1, row.gapMoney)
      a.factorSum.M += row.factors.M * wgt
      a.factorSum.W += row.factors.W * wgt
      a.factorSum.C += row.factors.C * wgt
      a.factorSum.T += row.factors.T * wgt
      a.factorSum.E += row.factors.E * wgt
      a.factorWeight += wgt
    }
  }

  const out: RegionNicheRow[] = []
  for (const [key, a] of acc) {
    const categoryId = key.slice(key.indexOf(':') + 1)
    if (a.gapMoney <= 0) continue

    // ishonchlilik: tumanlar bo'yicha eng ko'p uchraydigan daraja
    const counts = { high: 0, medium: 0, low: 0 }
    a.confidences.forEach((c) => (counts[c] += 1))
    const confidence: ConfidenceLevel =
      counts.high >= counts.medium && counts.high >= counts.low
        ? 'high'
        : counts.medium >= counts.low
          ? 'medium'
          : 'low'

    const fw = Math.max(1, a.factorWeight)
    const factors = {
      M: a.factorSum.M / fw,
      W: a.factorSum.W / fw,
      C: a.factorSum.C / fw,
      T: a.factorSum.T / fw,
      E: a.factorSum.E / fw,
    }
    const { weights } = settings
    const score = Math.round(
      100 *
        (weights.M * factors.M +
          weights.W * factors.W +
          weights.C * factors.C +
          weights.T * factors.T +
          weights.E * factors.E),
    )

    out.push({
      categoryId,
      nicheType: a.nicheType,
      demand: a.demand,
      supply: a.supply,
      gap: a.gap,
      available: a.available,
      gapMoney: a.gapMoney,
      availableMoney: a.availableMoney,
      districtIds: [...a.districtIds],
      topDistricts: a.perDistrict.sort((x, y) => y.gapMoney - x.gapMoney).slice(0, 5),
      score,
      confidence,
      buyersCount: a.buyersCount,
      preordersCount: a.preordersCount,
      localProducersCount: a.localProducersCount,
      isRegionalOpportunity:
        a.districtIds.size >= minDistricts && a.gapMoney >= settings.nicheMoneyThreshold * 3,
    })
  }

  // M omilini viloyat miqyosida qayta normallashtirish
  const moneys = out.map((r) => r.availableMoney).filter((m) => m > 0)
  if (moneys.length > 0) {
    const maxLog = Math.log10(Math.max(...moneys))
    const minLog = Math.log10(Math.max(1, Math.min(...moneys)))
    const span = Math.max(0.0001, maxLog - minLog)
    for (const row of out) {
      if (row.availableMoney <= 0) continue
      const M = Math.min(1, Math.max(0, (Math.log10(row.availableMoney) - minLog) / span))
      row.score = Math.min(100, Math.round(row.score * 0.65 + 100 * settings.weights.M * M))
    }
  }

  out.sort((a, b) => b.score - a.score)
  return out
}

/** Tumanlar reytingi uchun umumiy ko'rsatkichlar / сводные показатели района. */
export interface DistrictSummary {
  districtId: string
  /** aniqlangan chetdan keltirish, so'm/oy */
  gapMoney: number
  /** yoshlar uchun mavjud bozor, so'm/oy */
  availableMoney: number
  nicheCount: number
  b2bCount: number
  r2vCount: number
  preorders: number
  /** so'rov qamrovi 0..1 (o'rtacha) */
  coverage: number
  surveyedOutlets: number
  /** aholi jon boshiga chetdan keltirish, so'm */
  gapPerCapita: number
}

export function summarizeDistricts(
  byDistrict: Record<string, NicheRow[]>,
  populations: Record<string, number>,
): DistrictSummary[] {
  return Object.entries(byDistrict).map(([districtId, rows]) => {
    const active = rows.filter((r) => r.isNiche && r.status !== 'closed')
    const gapMoney = rows.reduce((s, r) => s + r.gapMoney, 0)
    const covRows = rows.filter((r) => r.nicheType === 'b2c' && r.surveyedCount > 0)
    const coverage =
      covRows.length > 0 ? covRows.reduce((s, r) => s + r.coverage, 0) / covRows.length : 0
    const population = populations[districtId] ?? 0
    return {
      districtId,
      gapMoney,
      availableMoney: active.reduce((s, r) => s + r.availableMoney, 0),
      nicheCount: active.length,
      b2bCount: active.filter((r) => r.nicheType === 'b2b').length,
      r2vCount: active.filter((r) => r.nicheType === 'r2v').length,
      preorders: rows.reduce((s, r) => s + r.preordersCount, 0),
      coverage,
      surveyedOutlets: Math.max(0, ...rows.map((r) => r.surveyedCount)),
      gapPerCapita: population > 0 ? gapMoney / population : 0,
    }
  })
}

// ─── Форматирование ──────────────────────────────────────────────────────────

/** 216 000 000 → «216 млн», 2 400 000 000 → «2,4 млрд» */
// Pul birligi joriy tilda / Валюта на текущем языке.
// Til store'dan setFormatLang() orqali beriladi — bu yerda import yo'q (aylanma bog'lanishsiz).
// Язык прокидывается из стора через setFormatLang() — без импорта (никаких circular import).
let FMT_LANG: 'uz' | 'ru' = 'uz'

export function setFormatLang(lang: 'uz' | 'ru'): void {
  FMT_LANG = lang
}

const MONEY_SUFFIX = {
  uz: { mlrd: "mlrd so'm", mln: "mln so'm", ming: "ming so'm", one: "so'm" },
  ru: { mlrd: 'млрд сум', mln: 'млн сум', ming: 'тыс сум', one: 'сум' },
}

export function fmtMoney(sum: number): string {
  const s = MONEY_SUFFIX[FMT_LANG]
  if (!isFinite(sum) || sum === 0) return `0 ${s.one}`
  const abs = Math.abs(sum)
  if (abs >= 1e9) return `${(sum / 1e9).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} ${s.mlrd}`
  if (abs >= 1e6) return `${(sum / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 0 })} ${s.mln}`
  if (abs >= 1e3) return `${(sum / 1e3).toLocaleString('ru-RU', { maximumFractionDigits: 0 })} ${s.ming}`
  return `${Math.round(sum).toLocaleString('ru-RU')} ${s.one}`
}

export function fmtNum(n: number, digits = 0): string {
  if (!isFinite(n)) return '—'
  return n.toLocaleString('ru-RU', { maximumFractionDigits: digits })
}

export function fmtPct(x: number): string {
  return `${Math.round(x * 100)}%`
}

// Ma'muriy tekshiruv navbati uchun avtomatik bayroqlar.
// Автофлаги качества данных для очереди верификации админа.
// Matnlar joriy tilda qaytariladi / Тексты возвращаются на текущем языке.

import type { Outlet, OutletSurvey, ProducerSurvey } from '../types'
import { pick } from './i18n'
import { currentLang } from '../store/useStore'

const T = (uz: string, ru: string) => pick(currentLang(), uz, ru)

function p95(values: number[]): number {
  if (values.length === 0) return Infinity
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.floor(0.95 * sorted.length))
  return sorted[idx]
}

/** Nuqta so'rovnomasi bayroqlari / Флаги анкеты точки. */
export function outletSurveyFlags(
  survey: OutletSurvey,
  allSurveys: OutletSurvey[],
  outlets: Outlet[],
): string[] {
  const flags: string[] = []
  const outlet = outlets.find((o) => o.id === survey.outletId)

  // выбросы: объём строки > p95 по той же категории среди проверенных анкет точек того же типа
  const verified = allSurveys.filter((s) => s.status === 'verified' && s.id !== survey.id)
  const sameTypeOutletIds = new Set(
    outlets.filter((o) => o.outletTypeId === outlet?.outletTypeId).map((o) => o.id),
  )
  for (const line of survey.lines) {
    const peers = verified
      .filter((s) => sameTypeOutletIds.has(s.outletId))
      .flatMap((s) => s.lines.filter((l) => l.categoryId === line.categoryId))
      .map((l) => l.monthlyVolume)
    if (peers.length >= 3 && line.monthlyVolume > p95(peers) * 1.5) {
      flags.push(
        T(
          "Chetlanish: toifa bo'yicha hajm shunga o'xshash nuqtalarning 95-protsentilidan 1,5 baravardan ko'proq oshib ketgan",
          'Выброс: объём по категории превышает 95-й перцентиль аналогичных точек более чем в 1,5 раза',
        ),
      )
      break
    }
  }

  // дубликат: уже есть проверенная анкета этой точки за период
  const dup = allSurveys.some(
    (s) =>
      s.id !== survey.id &&
      s.outletId === survey.outletId &&
      s.period === survey.period &&
      s.status === 'verified',
  )
  if (dup)
    flags.push(
      T(
        "Takror: bu davr uchun ushbu nuqtaning tekshirilgan so'rovnomasi allaqachon mavjud",
        'Дубликат: за этот период уже есть проверенная анкета этой точки',
      ),
    )

  if (survey.lines.length === 0)
    flags.push(T("So'rovnomada tovar qatorlari yo'q", 'Анкета без товарных строк'))
  return flags
}

/** Ishlab chiqaruvchi so'rovnomasi bayroqlari — «nima VA nimadan» to'liqligi.
 *  Флаги анкеты производителя — полнота «что производит И из чего». */
export function producerSurveyFlags(survey: ProducerSurvey): string[] {
  const flags: string[] = []
  if (survey.lines.length > 0 && survey.inputs.length === 0) {
    flags.push(
      T(
        "Mahsulot kiritilgan, lekin xom ashyo bloki to'ldirilmagan («nimadan ishlab chiqariladi»)",
        'Есть продукция, но не заполнен блок сырья («из чего производят»)',
      ),
    )
  }
  if (survey.inputs.length > 0 && survey.lines.length === 0) {
    flags.push(
      T(
        "Xom ashyo kiritilgan, lekin mahsulot ko'rsatilmagan",
        'Есть сырьё, но не указана продукция',
      ),
    )
  }
  for (const line of survey.lines) {
    if (line.actualOutput > line.maxCapacity) {
      flags.push(
        T(
          "Ishlab chiqarish hajmi e'lon qilingan quvvatdan oshib ketgan — raqamlarni tekshiring",
          'Выпуск превышает заявленную мощность — проверьте цифры',
        ),
      )
      break
    }
  }
  return flags
}

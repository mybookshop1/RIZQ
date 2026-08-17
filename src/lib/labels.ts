// Barcha ro'yxatlar uchun ikki tilli yozuvlar — sahifalar uchun yagona manba.
// Двуязычные подписи для всех перечислений — единый источник для всех страниц.
//
// Sahifada: const { tl } = useI18n(); tl(READINESS_LABELS[r])
// На странице: const { tl } = useI18n(); tl(READINESS_LABELS[r])

import type {
  ApplicationStatus,
  CapexLevel,
  ConfidenceLevel,
  NicheStatus,
  Readiness,
  RegistrySource,
  RegistryStatus,
  SalesHealth,
  SourceType,
  SurveyStatus,
  Unit,
} from '../types'
import { pickText, UNIT_LABELS, type LocalizedText } from './i18n'
import { currentLang } from '../store/useStore'

export { UNIT_LABELS }

/** O'lchov birligini joriy tilda qaytaradi / Возвращает единицу в текущем языке. */
export function unitLabel(unit: Unit): string {
  return pickText(currentLang(), UNIT_LABELS[unit] ?? { uz: unit, ru: unit })
}

export const READINESS_LABELS: Record<Readiness, LocalizedText> = {
  yes: { uz: 'Ha, tayyormiz', ru: 'Да, готовы' },
  yesIfPrice: { uz: "Ha, agar narx qimmat bo'lmasa", ru: 'Да, если цена не выше' },
  yesIfQuality: { uz: 'Ha, agar sifat tasdiqlansa', ru: 'Да, если качество подтвердится' },
  no: { uz: "Yo'q", ru: 'Нет' },
}

export const SALES_HEALTH_LABELS: Record<SalesHealth, LocalizedText> = {
  deficit: { uz: 'Tanqis — yetishmaydi', ru: 'Дефицит — не хватает' },
  stable: { uz: 'Barqaror sotiladi', ru: 'Продаётся стабильно' },
  slow: { uz: 'Sekin sotiladi', ru: 'Залёживается' },
}

export const SURVEY_STATUS_LABELS: Record<SurveyStatus, LocalizedText> = {
  draft: { uz: 'Qoralama', ru: 'Черновик' },
  submitted: { uz: 'Tekshiruvda', ru: 'На проверке' },
  returned: { uz: 'Qaytarilgan', ru: 'Возвращена' },
  verified: { uz: 'Tekshirilgan', ru: 'Проверена' },
}

export const APP_STATUS_LABELS: Record<ApplicationStatus, LocalizedText> = {
  new: { uz: 'Yangi', ru: 'Новая' },
  consulting: { uz: 'Maslahat bosqichida', ru: 'Консультация' },
  launching: { uz: 'Ishga tushirilmoqda', ru: 'Запуск' },
  working: { uz: 'Ishlamoqda', ru: 'Работает' },
  rejected: { uz: 'Rad etilgan', ru: 'Отклонена' },
}

export const CONFIDENCE_LABELS: Record<ConfidenceLevel, LocalizedText> = {
  high: { uz: 'Yuqori ishonchlilik', ru: 'Высокая достоверность' },
  medium: { uz: "O'rtacha ishonchlilik", ru: 'Средняя достоверность' },
  low: { uz: 'Past ishonchlilik', ru: 'Низкая достоверность' },
}

export const CONFIDENCE_SHORT: Record<ConfidenceLevel, LocalizedText> = {
  high: { uz: 'yuqori', ru: 'высокая' },
  medium: { uz: "o'rtacha", ru: 'средняя' },
  low: { uz: 'past', ru: 'низкая' },
}

export const NICHE_STATUS_LABELS: Record<NicheStatus, LocalizedText> = {
  free: { uz: "Bo'sh", ru: 'Свободна' },
  inProgress: { uz: "O'zlashtirilmoqda", ru: 'Осваивается' },
  closed: { uz: 'Mahalliy ishlab chiqarish qoplagan', ru: 'Закрыта местным производством' },
}

export const SOURCE_TYPE_LABELS: Record<SourceType, LocalizedText> = {
  local: { uz: 'Mahalliy ishlab chiqaruvchi', ru: 'Местный производитель' },
  otherDistrict: { uz: 'Boshqa tuman / viloyat', ru: 'Другой район / область' },
  import: { uz: 'Import', ru: 'Импорт' },
}

export const CAPEX_LABELS: Record<CapexLevel, LocalizedText> = {
  low: { uz: 'Kam sarmoya', ru: 'Низкие вложения' },
  mid: { uz: "O'rtacha sarmoya", ru: 'Средние вложения' },
  high: { uz: 'Katta sarmoya', ru: 'Высокие вложения' },
}

export const REGISTRY_SOURCE_LABELS: Record<RegistrySource, LocalizedText> = {
  taxRegistry: { uz: 'Soliq inspeksiyasi ro’yxatidan', ru: 'Выгрузка налоговой' },
  field: { uz: "Dala ishida qo'shilgan", ru: 'Добавлена в поле' },
}

export const REGISTRY_STATUS_LABELS: Record<RegistryStatus, LocalizedText> = {
  active: { uz: 'Faol (solishtirilmagan)', ru: 'Активна (не сверена)' },
  confirmedInField: { uz: 'Dalada tasdiqlangan', ru: 'Подтверждена в поле' },
  notFound: { uz: 'Topilmadi', ru: 'Не найдена' },
  closed: { uz: 'Yopilgan', ru: 'Закрыта' },
  refused: { uz: 'So’rovdan bosh tortdi', ru: 'Отказ от опроса' },
}

/** Ta'minot muammolari / Проблемы с поставкой */
export const SUPPLY_PROBLEM_OPTIONS: LocalizedText[] = [
  { uz: 'uzoqdan keltiriladi', ru: 'долго везти' },
  { uz: 'qimmat', ru: 'дорого' },
  { uz: 'uzilishlar bo’ladi', ru: 'перебои' },
  { uz: 'sifat past', ru: 'качество' },
]

/** Ishlab chiqaruvchi muammolari / Проблемы производителя */
export const PRODUCER_PROBLEM_OPTIONS: LocalizedText[] = [
  { uz: 'xom ashyo', ru: 'сырьё' },
  { uz: 'sotuv', ru: 'сбыт' },
  { uz: 'kadrlar', ru: 'кадры' },
  { uz: 'mablag’', ru: 'деньги' },
]

/** Ro'yxatdagi variantni joriy tilda topish (saqlangan qiymat — uz kaliti).
 *  Поиск варианта в текущем языке (сохранённое значение — узбекский ключ). */
export function problemLabel(list: LocalizedText[], stored: string): string {
  const found = list.find((x) => x.uz === stored || x.ru === stored)
  return found ? pickText(currentLang(), found) : stored
}

export const MONTH_SHORT: LocalizedText[] = [
  { uz: 'yan', ru: 'янв' },
  { uz: 'fev', ru: 'фев' },
  { uz: 'mar', ru: 'мар' },
  { uz: 'apr', ru: 'апр' },
  { uz: 'may', ru: 'май' },
  { uz: 'iyn', ru: 'июн' },
  { uz: 'iyl', ru: 'июл' },
  { uz: 'avg', ru: 'авг' },
  { uz: 'sen', ru: 'сен' },
  { uz: 'okt', ru: 'окт' },
  { uz: 'noy', ru: 'ноя' },
  { uz: 'dek', ru: 'дек' },
]

export const FACTOR_LABELS: Record<'M' | 'W' | 'C' | 'T' | 'E', LocalizedText> = {
  M: { uz: 'Bozor hajmi', ru: 'Размер рынка' },
  W: { uz: 'Xaridorlar tayyorligi', ru: 'Готовность покупателей' },
  C: { uz: 'Raqobatdan xoliligi', ru: 'Свобода от конкуренции' },
  T: { uz: 'Talab barqarorligi', ru: 'Стабильность спроса' },
  E: { uz: 'Kirish osonligi', ru: 'Лёгкость входа' },
}

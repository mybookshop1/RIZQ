// Qashqadaryo viloyati tumanlari / Районы Кашкадарьинской области.
// Aholi soni — taxminiy, ko'rsatkichlarni normallashtirish uchun.
// Население — ориентировочное, для нормировки показателей.

import type { District } from '../types'

export const REGION_NAME = { uz: 'Qashqadaryo viloyati', ru: 'Кашкадарьинская область' }

export const districts: District[] = [
  { id: 'd-muborak', name: 'Muborak tumani', nameRu: 'Мубарекский район', population: 78000, isPilot: true },
  { id: 'd-qarshi-c', name: 'Qarshi shahri', nameRu: 'город Карши', population: 278000 },
  { id: 'd-qarshi-t', name: 'Qarshi tumani', nameRu: 'Каршинский район', population: 176000 },
  { id: 'd-shahrisabz', name: 'Shahrisabz tumani', nameRu: 'Шахрисабзский район', population: 236000 },
  { id: 'd-kitob', name: 'Kitob tumani', nameRu: 'Китабский район', population: 194000 },
  { id: 'd-koson', name: 'Koson tumani', nameRu: 'Касанский район', population: 188000 },
  { id: 'd-guzor', name: "G'uzor tumani", nameRu: 'Гузарский район', population: 156000 },
  { id: 'd-chiroqchi', name: 'Chiroqchi tumani', nameRu: 'Чиракчинский район', population: 217000 },
  { id: 'd-yakkabog', name: "Yakkabog' tumani", nameRu: 'Яккабагский район', population: 168000 },
  { id: 'd-qamashi', name: 'Qamashi tumani', nameRu: 'Камашинский район', population: 146000 },
  { id: 'd-dehqonobod', name: 'Dehqonobod tumani', nameRu: 'Дехканабадский район', population: 112000 },
  { id: 'd-kasbi', name: 'Kasbi tumani', nameRu: 'Касбинский район', population: 132000 },
  { id: 'd-mirishkor', name: 'Mirishkor tumani', nameRu: 'Миришкорский район', population: 98000 },
  { id: 'd-nishon', name: 'Nishon tumani', nameRu: 'Нишанский район', population: 104000 },
]

export const PILOT_DISTRICT_ID = 'd-muborak'

export const districtById = (id: string): District | undefined => districts.find((d) => d.id === id)

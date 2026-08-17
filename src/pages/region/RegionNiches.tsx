// Viloyat nishalari (/region/niches) — tumanlararo imkoniyatlar.
// Ниши области: межрайонные возможности.

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Handshake, Layers, MapPin, Rocket, Users } from 'lucide-react'
import { categoryName, categoryUnit, districtName, sectorName, useI18n, useStore } from '../../store/useStore'
import { fmtMoney, fmtNum } from '../../lib/calc'
import {
  Badge,
  Button,
  Card,
  ConfidenceBadge,
  EmptyState,
  NicheTypeBadge,
  PageHeader,
  ScoreRing,
  Segmented,
  Select,
} from '../../components/ui'
import type { NicheType } from '../../types'

type TypeFilter = 'all' | NicheType
type MinDistricts = '2' | '3' | '5'

export default function RegionNiches() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const calc = useStore((s) => s.calc)
  const districts = useStore((s) => s.districts)
  const categories = useStore((s) => s.categories)
  const sectors = useStore((s) => s.sectors)

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [minDistricts, setMinDistricts] = useState<MinDistricts>('2')
  const [sectorFilter, setSectorFilter] = useState('all')

  const rows = useMemo(() => {
    const min = Number(minDistricts)
    return (calc?.region ?? [])
      .filter((r) => r.districtIds.length >= min && r.availableMoney > 0)
      .filter((r) => typeFilter === 'all' || r.nicheType === typeFilter)
      .filter((r) => {
        if (sectorFilter === 'all') return true
        return categories.find((c) => c.id === r.categoryId)?.sectorId === sectorFilter
      })
  }, [calc, typeFilter, minDistricts, sectorFilter, categories])

  return (
    <div>
      <PageHeader
        title={t('Viloyat miqyosidagi nishalar', 'Ниши областного масштаба')}
        subtitle={t(
          'Bir xil nisha bir nechta tumanda bo‘sh bo‘lsa, uni bitta yirik ishlab chiqarish bilan qoplash mumkin',
          'Если одна ниша свободна в нескольких районах, её можно закрыть одним крупным производством',
        )}
      />

      <Card className="mb-5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="rounded-lg bg-brand-50 p-2.5 text-brand-600" aria-hidden>
            <Layers className="h-5 w-5" />
          </span>
          <div className="text-sm text-slate-600">
            {t(
              "Hisob-kitob har bir tuman bo'yicha alohida yuritiladi, so'ngra bir xil toifalar jamlanadi. Tumanlar soni qancha ko'p bo'lsa, yirik loyiha uchun bozor shuncha barqaror: bitta xaridorga bog'liqlik kamayadi va logistika bir nechta yo'nalishga taqsimlanadi.",
              'Расчёт ведётся по каждому району отдельно, затем одинаковые категории суммируются. Чем больше районов, тем устойчивее рынок для крупного проекта: снижается зависимость от одного покупателя, а логистика распределяется по нескольким направлениям.',
            )}
          </div>
        </div>
      </Card>

      <Card className="mb-5 p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <div className="mb-1.5 text-sm font-medium text-slate-700">
              {t('Nisha turi', 'Тип ниши')}
            </div>
            <Segmented<TypeFilter>
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: 'all', label: t('Barchasi', 'Все') },
                { value: 'b2c', label: t('B2C chakana', 'B2C розница') },
                { value: 'b2b', label: t('B2B xom ashyo', 'B2B сырьё') },
                { value: 'r2v', label: t('R2V chiqindi', 'R2V отходы') },
              ]}
            />
          </div>
          <div>
            <div className="mb-1.5 text-sm font-medium text-slate-700">
              {t('Kamida shuncha tumanda', 'Минимум районов')}
            </div>
            <Segmented<MinDistricts>
              value={minDistricts}
              onChange={setMinDistricts}
              options={[
                { value: '2', label: '2+' },
                { value: '3', label: '3+' },
                { value: '5', label: '5+' },
              ]}
            />
          </div>
          <div>
            <div className="mb-1.5 text-sm font-medium text-slate-700">{t('Soha', 'Сектор')}</div>
            <Select value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
              <option value="all">{t('Barcha sohalar', 'Все секторы')}</option>
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {sectorName({ sectors }, s.id)}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <div className="mb-3 text-sm text-slate-500">
        {t(`Topilgan nishalar: ${rows.length}`, `Найдено ниш: ${rows.length}`)}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={t('Bunday nisha topilmadi', 'Ниши не найдены')}
          description={t(
            'Filtrlarni yumshatib ko‘ring — masalan, tumanlar sonini kamaytiring.',
            'Смягчите фильтры — например, уменьшите требуемое число районов.',
          )}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => (
            <Card key={`${row.nicheType}-${row.categoryId}`} className="flex flex-col p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <ScoreRing score={row.score} />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">
                    {categoryName({ categories }, row.categoryId)}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <NicheTypeBadge type={row.nicheType} />
                    <ConfidenceBadge level={row.confidence} />
                    {row.isRegionalOpportunity && (
                      <Badge tone="violet">{t('viloyat miqyosi', 'масштаб области')}</Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-slate-500">{t('Mavjud bozor', 'Доступный рынок')}</span>
                  <span className="font-semibold tnum">{fmtMoney(row.availableMoney)}</span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-slate-500">{t('Chetdan keltirish', 'Завоз')}</span>
                  <span className="tnum">
                    {fmtNum(row.gap)} {categoryUnit({ categories }, row.categoryId)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-slate-500">{t('Tumanlar', 'Районов')}</span>
                  <span className="font-semibold tnum">{row.districtIds.length}</span>
                </div>
              </div>

              <div className="mt-3 border-t border-slate-100 pt-3">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <MapPin className="h-3.5 w-3.5" aria-hidden />
                  {t('Eng katta talab', 'Наибольший спрос')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {row.topDistricts.slice(0, 3).map((d) => (
                    <Badge key={d.districtId} tone="slate">
                      {districtName({ districts }, d.districtId)} · {fmtMoney(d.gapMoney)}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" aria-hidden />
                  {fmtNum(row.buyersCount)} {t('xaridor', 'покупателей')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Handshake className="h-3.5 w-3.5" aria-hidden />
                  {fmtNum(row.preordersCount)} {t('oldindan buyurtma', 'предзаказов')}
                </span>
              </div>

              <Button
                className="mt-4 w-full"
                onClick={() =>
                  navigate(`/plan?scope=region&category=${row.categoryId}&type=${row.nicheType}`)
                }
              >
                <Rocket className="h-4 w-4" aria-hidden />
                {t('Viloyat biznes-rejasi', 'Бизнес-план области')}
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

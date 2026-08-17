// Tumanlarni taqqoslash (/region/districts) — viloyat kesimida reyting.
// Сравнение районов области.

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpDown, Crown, MapPinned, Users } from 'lucide-react'
import { districtName, useI18n, useStore } from '../../store/useStore'
import { fmtMoney, fmtNum, fmtPct, summarizeDistricts, type DistrictSummary } from '../../lib/calc'
import { Badge, Button, Card, EmptyState, PageHeader, ProgressBar, StatCard } from '../../components/ui'

type SortKey = 'gapMoney' | 'availableMoney' | 'coverage' | 'nicheCount' | 'gapPerCapita' | 'population'

export default function RegionDistricts() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const calc = useStore((s) => s.calc)
  const districts = useStore((s) => s.districts)
  const applications = useStore((s) => s.applications)
  const setActiveDistrict = useStore((s) => s.setActiveDistrict)
  const [sortKey, setSortKey] = useState<SortKey>('gapMoney')

  const populations = useMemo(
    () => Object.fromEntries(districts.map((d) => [d.id, d.population])),
    [districts],
  )

  const rows = useMemo(() => {
    const base = summarizeDistricts(calc?.byDistrict ?? {}, populations)
    const withApps = base.map((s) => ({
      ...s,
      population: populations[s.districtId] ?? 0,
      apps: applications.filter((a) => a.districtId === s.districtId).length,
    }))
    return withApps.sort((a, b) => {
      if (sortKey === 'population') return b.population - a.population
      return (b[sortKey] as number) - (a[sortKey] as number)
    })
  }, [calc, populations, applications, sortKey])

  const leaders = useMemo(() => {
    const withData = rows.filter((r) => r.gapMoney > 0)
    return {
      byGap: withData[0],
      byCoverage: [...withData].sort((a, b) => b.coverage - a.coverage)[0],
      covered: withData.length,
    }
  }, [rows])

  const open = (districtId: string) => {
    setActiveDistrict(districtId)
    navigate('/')
  }

  const SortHead = ({ k, children }: { k: SortKey; children: React.ReactNode }) => (
    <th className="py-2 pr-3 text-right">
      <button
        onClick={() => setSortKey(k)}
        className={`inline-flex cursor-pointer items-center gap-1 ${sortKey === k ? 'text-brand-700' : ''}`}
      >
        {children}
        <ArrowUpDown className="h-3 w-3" aria-hidden />
      </button>
    </th>
  )

  if (!calc) {
    return (
      <div>
        <PageHeader title={t('Tumanlarni taqqoslash', 'Сравнение районов')} />
        <EmptyState title={t("Hisob-kitob yo'q", 'Расчёта нет')} />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={t('Tumanlarni taqqoslash', 'Сравнение районов')}
        subtitle={t(
          'Qaysi tumanda qancha mablag‘ chetga chiqmoqda va so‘rov qanchalik qamrab olingan',
          'Сколько средств уходит из каждого района и насколько он охвачен опросом',
        )}
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          tone="red"
          icon={<Crown className="h-5 w-5" />}
          label={t('Eng katta chetdan keltirish', 'Наибольший завоз')}
          value={leaders.byGap ? districtName({ districts }, leaders.byGap.districtId) : '—'}
          sub={leaders.byGap ? fmtMoney(leaders.byGap.gapMoney) : undefined}
        />
        <StatCard
          tone="green"
          icon={<MapPinned className="h-5 w-5" />}
          label={t('Eng yuqori qamrov', 'Наибольшее покрытие')}
          value={leaders.byCoverage ? districtName({ districts }, leaders.byCoverage.districtId) : '—'}
          sub={leaders.byCoverage ? fmtPct(leaders.byCoverage.coverage) : undefined}
        />
        <StatCard
          tone="blue"
          icon={<Users className="h-5 w-5" />}
          label={t('So‘rov qamrab olgan tumanlar', 'Районов охвачено опросом')}
          value={`${leaders.covered} / ${districts.length}`}
        />
      </div>

      <Card className="p-4 sm:p-5">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">{t('Tuman', 'Район')}</th>
                <SortHead k="population">{t('Aholi', 'Население')}</SortHead>
                <SortHead k="coverage">{t('Qamrov', 'Покрытие')}</SortHead>
                <SortHead k="gapMoney">{t('Chetdan keltirish', 'Завоз')}</SortHead>
                <SortHead k="gapPerCapita">{t('Jon boshiga', 'На душу')}</SortHead>
                <SortHead k="nicheCount">{t('Nishalar', 'Ниши')}</SortHead>
                <th className="py-2 pr-3 text-right">B2B</th>
                <th className="py-2 pr-3 text-right">R2V</th>
                <th className="py-2 pr-3 text-right">{t('Buyurtma', 'Предзаказы')}</th>
                <th className="py-2 pr-3 text-right">{t('Arizalar', 'Заявки')}</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const hasData = r.gapMoney > 0
                return (
                  <tr
                    key={r.districtId}
                    className={`border-b border-slate-100 ${hasData ? '' : 'text-slate-400'}`}
                  >
                    <td className="py-2.5 pr-3 font-medium">
                      {districtName({ districts }, r.districtId)}
                      {!hasData && (
                        <Badge tone="slate" className="ml-2">
                          {t("so'rov yo'q", 'нет опроса')}
                        </Badge>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right tnum">{fmtNum(r.population)}</td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center justify-end gap-2">
                        <span className="tnum">{fmtPct(r.coverage)}</span>
                        <div className="w-16">
                          <ProgressBar
                            value={r.coverage}
                            tone={r.coverage >= 0.6 ? 'green' : r.coverage >= 0.3 ? 'amber' : 'red'}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-semibold tnum">
                      {hasData ? fmtMoney(r.gapMoney) : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-right tnum">
                      {hasData ? fmtMoney(r.gapPerCapita) : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-right tnum">{fmtNum(r.nicheCount)}</td>
                    <td className="py-2.5 pr-3 text-right tnum">{fmtNum(r.b2bCount)}</td>
                    <td className="py-2.5 pr-3 text-right tnum">{fmtNum(r.r2vCount)}</td>
                    <td className="py-2.5 pr-3 text-right tnum">{fmtNum(r.preorders)}</td>
                    <td className="py-2.5 pr-3 text-right tnum">{fmtNum(r.apps)}</td>
                    <td className="py-2.5 text-right">
                      {hasData && (
                        <Button size="sm" variant="secondary" onClick={() => open(r.districtId)}>
                          {t('Ochish', 'Открыть')}
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {t(
            "«Jon boshiga» — tumandan chiqib ketayotgan mablag'ning aholi soniga nisbati: kichik tumanlarni ham adolatli taqqoslash imkonini beradi.",
            '«На душу» — отношение оттока к населению: позволяет честно сравнивать и небольшие районы.',
          )}
        </p>
      </Card>
    </div>
  )
}

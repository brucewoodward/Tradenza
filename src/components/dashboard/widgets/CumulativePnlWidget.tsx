'use client'

import { memo, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
  ReferenceLine,
} from 'recharts'
import { TrendingUp } from 'lucide-react'
import { formatUnit, axisUnit, formatDate } from '@/lib/utils'
import { t } from '@/i18n'
import { useDashboardData } from '../DashboardDataContext'
import { WidgetShell, WidgetEmpty, useChartColors, makeTooltipStyle, useMounted, ChartSkeleton } from './shared'

function priorDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

function CumulativePnlWidget() {
  const { data, currency, unit, editing } = useDashboardData()
  const CHART = useChartColors()
  const mounted = useMounted()
  const series = data.daily
  const latest = series[series.length - 1]
  const last = latest?.cumulative ?? 0
  const color = last >= 0 ? CHART.profit : CHART.loss
  // Several trading days can fit in a single pixel. Give the visible marker
  // priority over the nearest tick when rounding would pick an earlier day.
  const [onLatest, setOnLatest] = useState(false)
  const chartData = useMemo(
    () =>
      series.length
        ? [
            { date: priorDay(series[0].date), cumulative: 0 },
            ...series.map((d) => ({ date: d.date, cumulative: d.cumulative })),
          ]
        : [],
    [series],
  )

  return (
    <WidgetShell
      title={t('dashboard.widgets.cumulative-pnl.label')}
      icon={<TrendingUp className="w-3.5 h-3.5 text-muted-foreground" />}
      action={
        latest && (
          <div className="shrink-0 text-right tabular">
            <time dateTime={latest.date} className="block text-[11px] text-muted-foreground">
              {formatDate(latest.date, 'd MMM yyyy')}
            </time>
            <span className="block text-sm font-semibold" style={{ color }}>
              {formatUnit(last, unit, currency)}
            </span>
          </div>
        )
      }
      className="h-full min-h-[20rem]"
      bodyClassName="flex flex-col px-2 pb-2"
    >
      {series.length === 0 ? (
        <WidgetEmpty label={t('dashboard.noData')} />
      ) : (
        <div className="flex-1 min-h-0">
          {!mounted ? (
            <ChartSkeleton />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="cumGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.2} />
                    <stop offset="100%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
                {/* Axis padding keeps the space after the last point inside the tooltip hit area. */}
                <XAxis
                  padding={{ right: 26 }}
                  dataKey="date"
                  tick={{ fontSize: 10, fill: CHART.axis }}
                  tickFormatter={(v) => v.slice(5)}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: CHART.axis }}
                  tickFormatter={(v) => axisUnit(v, unit)}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <ReferenceLine y={0} stroke={CHART.axis} strokeOpacity={0.3} />
                <Tooltip
                  contentStyle={makeTooltipStyle(CHART)}
                  itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
                  labelStyle={{ color: 'hsl(var(--popover-foreground))' }}
                  formatter={(v: number) => [
                    formatUnit(onLatest ? last : v, unit, currency),
                    t('dashboard.seriesCumulative'),
                  ]}
                  labelFormatter={(l) => formatDate(onLatest ? latest.date : l)}
                />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke={color}
                  strokeWidth={1.75}
                  fill="url(#cumGrad)"
                  dot={false}
                  activeDot={{ pointerEvents: 'none' }}
                  isAnimationActive={!editing}
                  animationDuration={700}
                />
                <ReferenceDot
                  x={latest.date}
                  y={last}
                  r={5}
                  fill={color}
                  stroke={CHART.card}
                  strokeWidth={2}
                  isFront
                  onMouseEnter={() => setOnLatest(true)}
                  onMouseLeave={() => setOnLatest(false)}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </WidgetShell>
  )
}

export default memo(CumulativePnlWidget)

import { selectedCurrency } from '@/lib/report-currency'
import MixedCurrencies from '@/components/accounts/MixedCurrencies'
import { getDashboardWidgetData, getDashboardTemplates, getCalendarData } from '@/lib/actions/dashboard'
import { getOnboardingStatus } from '@/lib/onboarding'
import { dayKeyInTz } from '@/lib/date-tz'
import { readGlobalSettings } from '@/lib/global-settings'
import { readGlobalFilters } from '@/lib/global-filters'
import DashboardClient from '@/components/dashboard/DashboardClient'
import DemoNotice from '@/components/onboarding/DemoNotice'
import GettingStarted, { type OnboardingStep } from '@/components/onboarding/GettingStarted'
import OnboardingCompleteTracker from '@/components/onboarding/OnboardingCompleteTracker'
import { t } from '@/i18n'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: t('meta.dashboard') }

export default async function DashboardPage() {
  const currency = await selectedCurrency()
  if (!currency) return <MixedCurrencies />
  const [data, dashboards, filters, onboarding, settings] = await Promise.all([
    getDashboardWidgetData(),
    getDashboardTemplates(),
    readGlobalFilters(),
    getOnboardingStatus(),
    readGlobalSettings(),
  ])
  const [year, month] = dayKeyInTz(new Date(), settings.timezone).split('-').map(Number)
  const calendarInitial = await getCalendarData(year, month)

  const steps: OnboardingStep[] = [
    { key: 'trade', done: onboarding.hasTrades },
    { key: 'strategy', done: onboarding.hasStrategy },
    { key: 'tags', done: onboarding.hasTag },
    { key: 'discipline', done: onboarding.hasRule },
  ]
  const allDone = steps.every((s) => s.done)
  const showChecklist = !onboarding.dismissed && !allDone

  return (
    <div className="p-5 w-full animate-in">
      <OnboardingCompleteTracker allDone={allDone} />
      {showChecklist ? (
        <GettingStarted steps={steps} isDemo={!onboarding.hasTrades} />
      ) : (
        !onboarding.hasTrades && <DemoNotice context="dashboard" />
      )}
      <DashboardClient
        data={data}
        calendarInitial={calendarInitial}
        currency={currency}
        unit={filters.unit}
        layout={dashboards.layout}
        activeTemplate={dashboards.active}
        templates={dashboards.templates}
      />
    </div>
  )
}

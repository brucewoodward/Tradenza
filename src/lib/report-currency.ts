import { cache } from 'react'
import { getAccounts } from './actions/accounts'
import { readGlobalFilters } from './global-filters'
import { reportCurrency } from './account-currency'

// React caches only within the current server request.
export const activeAccounts = cache(async () => getAccounts())

export const selectedCurrency = cache(async () => {
  const [accounts, filters] = await Promise.all([activeAccounts(), readGlobalFilters()])
  return reportCurrency(accounts, filters.accountIds)
})
